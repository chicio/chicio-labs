import { WindowColor, WindowColorName } from "@/types/simulation/simulation";

export const defaultWindowColorName: WindowColorName = "mako";

/** The six presets of the library's own Window Color setting, with the values of its tokens.css. */
export const windowColors: WindowColor[] = [
    {
        name: "classic-blue",
        label: "Classic Blue",
        corners: { topLeft: "#0000b0", topRight: "#000080", bottomLeft: "#000050", bottomRight: "#000020" },
    },
    {
        name: "mako",
        label: "Mako",
        corners: { topLeft: "#007458", topRight: "#005442", bottomLeft: "#003428", bottomRight: "#001812" },
    },
    {
        name: "crimson",
        label: "Crimson",
        corners: { topLeft: "#941628", topRight: "#6e1020", bottomLeft: "#440814", bottomRight: "#20040a" },
    },
    {
        name: "amethyst",
        label: "Amethyst",
        corners: { topLeft: "#5c1c94", topRight: "#421270", bottomLeft: "#280a48", bottomRight: "#120424" },
    },
    {
        name: "midnight",
        label: "Midnight",
        corners: { topLeft: "#242636", topRight: "#181a26", bottomLeft: "#10121c", bottomRight: "#06070c" },
    },
    {
        name: "gold",
        label: "Gold",
        corners: { topLeft: "#8a6410", topRight: "#684a0c", bottomLeft: "#402c06", bottomRight: "#1e1402" },
    },
];

export const isWindowColorName = (value: unknown): value is WindowColorName =>
    windowColors.some((color) => color.name === value);

/** The preset a stored value names; anything unrecognised is the default, Mako. */
export const windowColorOf = (name: unknown): WindowColor =>
    windowColors.find((color) => color.name === name) ??
    windowColors.find((color) => color.name === defaultWindowColorName)!;

/** The library's four corner variables, set on the Simulation root rather than on the page. */
export const windowColorVariables = (name: unknown): Record<string, string> => {
    const { corners } = windowColorOf(name);

    return {
        "--mako-win-tl": corners.topLeft,
        "--mako-win-tr": corners.topRight,
        "--mako-win-bl": corners.bottomLeft,
        "--mako-win-br": corners.bottomRight,
    };
};
