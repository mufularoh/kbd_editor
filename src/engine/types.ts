export type Button = {
    id: string,
    row: number,
    column: number,
    x: number,
    y: number
};

export type Layer = {
    name: string,
    mapById: Record<string, string>
};

export type Mode = "layout" | "layout-add" | "layers" | "layout-remove";

export type Layout = {
    layout: Button[],
    layers: Layer[],
    maxId: number,
    selectedLayer: string,
    mode: Mode
};
