import { Component, createSignal, For, onMount, Show } from "solid-js";
import { createStore, unwrap } from "solid-js/store";
import { Button, Layout } from "./engine/types";
import { LayoutEditor } from "./engine/layout";
import styles from "./editor.module.sass";

type SelectingEvent = {
    startX: number, startY: number, duration: number,
    offsetX: number, offsetY: number, x: number, y: number,
    inclusive: boolean
};
type MovingEvent = {
    startX: number, startY: number, duration: number,
    x: number, y: number,
    startPosX: number, startPosY: number,
    element: HTMLDivElement, id: string,
    inclusive: boolean
};

export const Editor: Component<{}> = () => {
    let layoutOuter!: HTMLDivElement;
    const [store, setStore] = createStore<Layout>({
        layers: [{
            name: "default",
            mapById: {}
        }],
        layout: [],
        maxId: 0,
        selectedLayer: "default",
        mode: "layout"
    });
    const [selecting, setSelecting] = createSignal<SelectingEvent | undefined>(undefined);
    const [moving, setMoving] = createSignal<MovingEvent | undefined>(undefined);
    const [selected, setSelected] = createSignal<string[]>([]);
    const [newRow, setNewRow] = createSignal<string>("");
    const [newColumn, setNewColumn] = createSignal<string>("");
    const [newLayer, setNewLayer] = createSignal<string>("");


    const save = () => {
        localStorage.setItem("layout", JSON.stringify(unwrap(store)));
    }
    const editor = new LayoutEditor(
        () => store,
        setStore,
        save,
    );


    const onLayoutClick = (e: MouseEvent) => {
        if (store.mode == "layout-add") {
            editor.addButton(e.pageX, e.pageY, layoutOuter);
            setStore("mode", "layout");
        }
    };

    const buttonStyle = (btn: Button) => {
        const box = layoutOuter.getBoundingClientRect();
        const coords = absoluteCoords(btn, box);
        return {
            top: (coords.y - box.y).toFixed(2) + "px",
            left: (coords.x - box.x).toFixed(2) + "px",
            width: (coords.width).toFixed(2) + "px",
            height: (coords.height).toFixed(2) + "px",
        };
    };

    const absoluteCoords: (btn: Button, box: DOMRect) => { x: number, y: number, width: number, height: number } = (btn, box) => {
        return {
            y: box.y + btn.y * box.height,
            x: (btn.id.startsWith("left_") ? (.5 - btn.x) : (.5 + btn.x)) * box.width + box.x,
            width: 40,
            height: 40
        };
    };
    const selectByEvent = (e: SelectingEvent | MovingEvent, isMoving: boolean) => {
        const toSelect: string[] = [];
        const alreadySelected = selected();
        const box = layoutOuter.getBoundingClientRect();
        const rectMode = !isMoving;
        const selectedRows: string[] = [];
        const selectedColumns: string[] = [];
        store.layout.forEach((button) => {
            const coords = absoluteCoords(button, box);
            const fit = rectMode ? (
                coords.x + 20 > e.startX &&
                coords.x + coords.width - 20 < e.x &&
                coords.y + 20 > e.startY &&
                coords.y + coords.height - 20 < e.y
            ) : (
                e.startX > coords.x - 20 && e.startX < coords.x - 20 + coords.width &&
                e.startY > coords.y - 20 && e.startY < coords.y - 20 + coords.height
            );
            const isSelected = alreadySelected.includes(button.id);
            if ((e.inclusive && (fit !== isSelected)) || (!e.inclusive && fit)) {
                toSelect.push(button.id);
                const r = button.row.toString();
                const c = button.column.toString();
                if (!selectedRows.includes(r)) {
                    selectedRows.push(r);
                }
                if (!selectedColumns.includes(c)) {
                    selectedColumns.push(c);
                }
            }
        });
        setSelected(toSelect);
        setNewRow(selectedRows.length == 1 ? selectedRows[0] : "");
        setNewColumn(selectedColumns.length == 1 ? selectedColumns[0] : "");
    };

    onMount(() => {
        const stored = localStorage.getItem("layout");
        if (stored) {
            try {
                const value: Layout = JSON.parse(stored);
                setStore({ ...store, ...value, mode: value?.mode == "layers" ? "layers" : "layout" });
            } catch { }
        }
        document.addEventListener("mousedown", (e) => {
            const t: HTMLElement = e.target as HTMLElement;
            if (store.mode == "layout") {
                const button = t.closest(`.${styles.button}`) as HTMLDivElement;
                if (button) {
                    const editor = t.closest(`.${styles.layoutOuter}`)!;
                    const editorBox = editor.getBoundingClientRect();
                    const buttonBox = button.getBoundingClientRect();
                    setMoving({
                        startX: e.pageX,
                        startY: e.pageY,
                        x: e.pageX,
                        y: e.pageY,
                        duration: 0,
                        startPosX: buttonBox.left - editorBox.left + 20,
                        startPosY: buttonBox.top - editorBox.top + 20,
                        element: button,
                        id: button.getAttribute("data-id")!,
                        inclusive: e.shiftKey
                    });
                } else {
                    const editor = t.closest(`.${styles.layoutOuter}`);
                    if (editor) {
                        const box = editor.getBoundingClientRect();
                        setSelecting({
                            startX: e.pageX,
                            startY: e.pageY,
                            x: e.pageX,
                            y: e.pageY,
                            offsetX: box.left,
                            offsetY: box.top,
                            duration: 0,
                            inclusive: e.shiftKey
                        });
                    }
                }
            } else if (store.mode == "layers") {
                const button = t.closest(`.${styles.button}`) as HTMLDivElement;
                if (button) {
                    selectByEvent({
                        startX: e.pageX,
                        startY: e.pageY,
                        x: e.pageX,
                        y: e.pageY,
                        offsetX: 0,
                        offsetY: 0,
                        duration: 0,
                        inclusive: false
                    }, true);
                    return;
                }
                const editor = t.closest(`.${styles.layoutOuter}`);
                if (editor) {
                    setSelected([]);
                }
            }
        });
        document.addEventListener("mousemove", (e) => {
            if (store.mode == "layout") {
                const s = selecting();
                const m = moving();
                if (s) {
                    setSelecting((prev) => ({
                        ...prev!, x: e.pageX, y: e.pageY, duration: prev!.duration + 1
                    }));
                } else if (m) {
                    setMoving((prev) => ({
                        ...prev!, x: e.pageX, y: e.pageY, duration: prev!.duration + 1
                    }));
                    const dX = e.pageX - m.startX;
                    const dY = e.pageY - m.startY;
                    m.element.style.left = (m.startPosX + dX).toFixed(2) + "px";
                    m.element.style.top = (m.startPosY + dY).toFixed(2) + "px";
                }
            }
        });
        document.addEventListener("mouseup", () => {
            const s = selecting();
            if (s) {
                selectByEvent(s, false);
                setSelecting(undefined);
                return;
            }
            const m = moving();
            if (m) {
                if (m.duration < 3) {
                    selectByEvent(m, true);
                } else {
                    editor.moveButton(m.id, m.x, m.y, layoutOuter);
                }
                setMoving(undefined);
                return;
            }
        });

        document.addEventListener("keydown", (e) => {
            if (store.mode.split("-")[0] == "layout") {
                if (e.key == "c") {
                    setStore("mode", "layout-add");
                } else if (e.key == "x") {
                    setStore("mode", "layout-remove");
                } else if (e.key == "Escape") {
                    setStore("mode", "layout");
                } else if (e.key == "e") {
                    setStore("mode", "layers");
                }
                save();
            } else if (store.mode == "layers") {
                if (e.key == "Escape") {
                    setStore("mode", "layout");
                    save();
                }
            }
        });
    });

    const selectorStyle = (e: SelectingEvent) => ({
        left: (e.startX - e.offsetX).toFixed(2) + "px",
        top: (e.startY - e.offsetY).toFixed(2) + "px",
        width: (e.x - e.startX).toFixed(2) + "px",
        height: (e.y - e.startY).toFixed(2) + "px"
    });

    const buttonValue = (btn: Button) => {
        const layer = store.layers.find((x) => x.name == store.selectedLayer);
        if (!layer) {
            return "";
        }
        return layer.mapById[btn.id] ?? "-";
    };

    return <div>
        <div class={styles.layoutOuter} onClick={onLayoutClick} ref={layoutOuter}>
            <For each={store.layout}>
                {(button) => (
                    <div data-id={button.id} class={styles.button + " " + (selected().includes(button.id) ? styles.selected : "")} style={buttonStyle(button)}>
                        <Show when={store.mode.split("-")[0] == "layout"}>
                            <span>{button.row}:{button.column}</span>
                        </Show>
                        <Show when={store.mode == "layers"}>
                            <span>{buttonValue(button)}</span>
                        </Show>
                    </div>
                )}
            </For>
            <Show when={selecting()}>
                <div class={styles.selector} style={selectorStyle(selecting()!)} />
            </Show>

        </div>
        <Show when={store.mode.split("-")[0] == "layout"}>
            <div class={styles.formOuter}>
                <div class={styles.description}>
                    <p>
                        {store.mode}
                    </p>
                    <p>[c] to add button</p>
                    <p>[x] to remove button</p>
                    <p>[e] to go to edit mode</p>
                </div>
                <div class={styles.form}>
                    <div class={styles.field}>
                        <label>Row:</label>
                        <input type="text" value={newRow()} onInput={(e) => setNewRow(e.target.value)} />
                        <button
                            onClick={() => {
                                const v = parseInt(newRow());
                                if (!isNaN(v)) {
                                    editor.setRow(selected(), v);
                                }
                            }}
                            disabled={!selected().length}
                        >set</button>
                    </div>
                    <div class={styles.field}>
                        <label>Column:</label>
                        <input type="text" value={newColumn()} onInput={(e) => setNewColumn(e.target.value)} />
                        <button
                            onClick={() => {
                                const v = parseInt(newColumn());
                                if (!isNaN(v)) {
                                    editor.setColumn(selected(), v);
                                }
                            }}
                            disabled={!selected().length}
                        >set</button>
                    </div>
                </div>
            </div>
        </Show>
        <Show when={store.mode == "layers"}>
            <div class={styles.formOuter}>
                <div class={styles.layersList}>
                    <For each={store.layers}>
                        {(layer) => (
                            <div
                                class={styles.layerName + " " + (layer.name == store.selectedLayer ? styles.selected : "")}
                                onClick={() => {
                                    setStore("selectedLayer", layer.name);
                                    save();
                                }}
                            >
                                {layer.name}
                            </div>
                        )}
                    </For>
                </div>
                <div class={styles.description}>
                    <p>
                        Layers Editing
                    </p>
                    <p>
                        [esc] to go back to layout editor
                    </p>
                </div>
                <div class={styles.form}>
                    <Show when={selected().length == 1}
                        fallback={(
                            <div class={styles.field}>
                                <label>Add Layer:</label>
                                <input
                                    type="text"
                                    value={newLayer()}
                                    onInput={(e) => setNewLayer(e.target.value)} />
                                <button
                                    disabled={!newLayer().trim().length}
                                    onClick={() => {
                                        editor.addLayer(newLayer().trim());
                                        setStore("selectedLayer", newLayer());
                                        save();
                                        setNewLayer("");
                                    }}
                                >add</button>
                            </div>
                        )}
                    >
                        <div>SELECT BUTTON VALUE</div>
                    </Show>
                </div>
            </div>


        </Show>
    </div>;
};
