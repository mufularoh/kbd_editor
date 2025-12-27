import { Accessor, Setter } from "solid-js";
import { Button, Layout } from "./types";

export type Side = "left" | "right";

export class LayoutEditor {
    constructor(
        protected retriever: Accessor<Layout>,
        protected setter: Setter<Layout>,
        protected save: () => void,
    ) { }
    public addButton(xPx: number, yPx: number, outer: HTMLElement) {
        const box = outer.getBoundingClientRect();
        const side: Side = xPx - box.left > box.width / 2 ? "right" : "left";
        const [top, left] = this.getTopLeft(xPx, yPx, side, box);

        const newId = this.retriever().maxId + 1;
        const btn: Button = {
            id: this.newId(side, newId),
            row: 0,
            column: 0,
            x: left,
            y: top
        };
        const mirror: Button = {
            id: this.mirroredId(btn.id),
            row: 0,
            column: 0,
            x: left,
            y: top
        }
        this.setter((prev) => ({
            ...prev,
            maxId: newId,
            layout: [...prev.layout, btn, mirror]
        }));
        this.save();
    }
    public removeButton(id: string) {
        const toRemove: string[] = [id, this.mirroredId(id)];
        this.setter((prev) => ({
            ...prev,
            layout: prev.layout.filter((x) => !toRemove.includes(x.id)),
            layers: prev.layers.map((layer) => ({
                ...layer,
                mapById: Object.fromEntries(
                    Array.from(Object.entries(layer.mapById)).filter(([k, _]) => !toRemove.includes(k))
                )
            }))
        }));
        this.save();
    }
    public moveButton(id: string, xPx: number, yPx: number, outer: HTMLElement) {
        const box = outer.getBoundingClientRect();
        const side: Side = id.startsWith("left_") ? "left" : "right";
        const [top, left] = this.getTopLeft(xPx, yPx, side, box);
        const toUpdate = [id, this.mirroredId(id)];
        this.setter((prev) => ({
            ...prev,
            layout: prev.layout.map((b) => toUpdate.includes(b.id) ? {
                ...b, x: left, y: top
            } : b
            )
        }));
        this.save();
    }
    public addLayer(name: string) {
        this.setter((prev) => ({
            ...prev, layers: [...prev.layers, {
                name: name, mapById: {}
            }]
        }));
        this.save();
    }
    public removeLayer(index: number) {
        if (index == 0) {
            return;
        }
        this.setter((prev) => ({
            ...prev,
            layers: prev.layers.filter((_, i) => i !== index),
            selectedLayer: prev.selectedLayer == prev.layers[index].name ? "default" : prev.selectedLayer
        }));
        this.save();
    }
    public setRow(ids: string[], row: number) {
        const toUpdate = ids.map((x) => [x, this.mirroredId(x)]).flat();
        this.setter((prev) => ({
            ...prev,
            layout: prev.layout.map((btn) => toUpdate.includes(btn.id) ?
                {
                    ...btn,
                    row: row
                } : btn
            )
        }));
        this.save();
    }
    public setColumn(ids: string[], column: number) {
        const toUpdate = ids.map((x) => [x, this.mirroredId(x)]).flat();
        this.setter((prev) => ({
            ...prev,
            layout: prev.layout.map((btn) => toUpdate.includes(btn.id) ?
                {
                    ...btn,
                    column: column
                } : btn
            )
        }));
        this.save();
    }

    public setMap(id: string, layerName: string, value: string) {
        this.setter((prev) => ({
            ...prev,
            layers: prev.layers.map((layer) => layer.name == layerName ? {
                ...layer,
                mapById: {
                    ...layer.mapById,
                    ...Object.fromEntries([[id, value]])
                }
            } : layer)
        }));
        this.save();
    }
    protected getTopLeft(xPx: number, yPx: number, side: Side, box: DOMRect): [number, number] {
        const top = (yPx - box.top) / box.height;
        const left = (side == "right" ? (xPx - box.left - box.width / 2) : (box.left + box.width / 2 - xPx)) / box.width;
        return [top, left];
    }
    protected newId(side: Side, id: number): string {
        return (side == "left" ? "left_" : "") + id.toString();
    }
    protected mirroredId(buttonId: string): string {
        return buttonId.startsWith("left_") ? buttonId.substring("left_".length,) : "left_" + buttonId;
    }

}
