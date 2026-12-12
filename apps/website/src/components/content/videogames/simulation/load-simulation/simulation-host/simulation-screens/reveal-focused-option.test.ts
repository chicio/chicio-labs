import { afterEach, describe, expect, it, vi } from "vitest";
import { revealFocusedOption } from "./reveal-focused-option";

interface Layout {
    top: number;
    height: number;
}

const rectOf = ({ top, height }: Layout) => ({
    top,
    bottom: top + height,
    height,
    left: 0,
    right: 0,
    width: 0,
    x: 0,
    y: top,
    toJSON: () => ({}),
});

const define = (el: Element, properties: Record<string, number>) =>
    Object.entries(properties).forEach(([name, value]) =>
        Object.defineProperty(el, name, { value, configurable: true }),
    );

const writes = new WeakMap<Element, number[]>();

const defineScrollTop = (el: Element, initial: number) => {
    let scrollTop = initial;
    const written: number[] = [];

    writes.set(el, written);
    Object.defineProperty(el, "scrollTop", {
        configurable: true,
        get: () => scrollTop,
        set: (value: number) => {
            written.push(value);
            scrollTop = value;
        },
    });
};

interface Fixture {
    dialog: HTMLElement;
    scroller: HTMLElement;
    options: HTMLElement[];
}

const build = ({
    overflowY = "auto",
    scrollHeight = 400,
    clientHeight = 100,
    offsetHeight = clientHeight,
    scrollTop = 0,
    boxTop = 200,
    clientTop = 0,
    scale = 1,
    scrollPaddingTop = "",
    scrollPaddingBottom = "",
}: {
    overflowY?: string;
    scrollHeight?: number;
    clientHeight?: number;
    offsetHeight?: number;
    scrollTop?: number;
    boxTop?: number;
    clientTop?: number;
    scale?: number;
    scrollPaddingTop?: string;
    scrollPaddingBottom?: string;
} = {}): Fixture => {
    const dialog = document.createElement("div");
    const scroller = document.createElement("div");
    const list = document.createElement("div");

    dialog.setAttribute("role", "dialog");
    list.setAttribute("role", "listbox");
    scroller.style.overflowY = overflowY;
    scroller.style.setProperty("scroll-padding-top", scrollPaddingTop);
    scroller.style.setProperty("scroll-padding-bottom", scrollPaddingBottom);
    const options = Array.from({ length: 10 }, () => {
        const option = document.createElement("div");

        option.setAttribute("role", "option");
        list.append(option);

        return option;
    });

    scroller.append(list);
    dialog.append(scroller);
    document.body.append(dialog);
    define(scroller, { scrollHeight, clientHeight, offsetHeight, clientTop });
    defineScrollTop(scroller, scrollTop);
    scroller.getBoundingClientRect = () => rectOf({ top: boxTop, height: offsetHeight * scale });
    options.forEach((option, index) => {
        option.getBoundingClientRect = () =>
            rectOf({ top: boxTop + (clientTop + index * 40 - scroller.scrollTop) * scale, height: 30 * scale });
    });

    return { dialog, scroller, options };
};

describe("revealFocusedOption", () => {
    afterEach(() => {
        document.body.replaceChildren();
        vi.restoreAllMocks();
    });

    it("scrolls the window down to an option below its visible box, by just what sticks out", () => {
        const { scroller, options } = build();

        revealFocusedOption(options[3]);

        expect(scroller.scrollTop).toBe(50);
    });

    it("says it scrolled when it did, and that it did not when it had nothing to do", () => {
        const { options } = build();

        expect(revealFocusedOption(options[3])).toBe(true);
        expect(revealFocusedOption(options[3])).toBe(false);
        expect(revealFocusedOption(null)).toBe(false);
    });

    it("scrolls the window up to an option above its visible box", () => {
        const { scroller, options } = build({ scrollTop: 200 });

        revealFocusedOption(options[4]);

        expect(scroller.scrollTop).toBe(160);
    });

    it("leaves a wholly visible option alone", () => {
        const { scroller, options } = build({ scrollTop: 30 });

        revealFocusedOption(options[2]);

        expect(scroller.scrollTop).toBe(30);
    });

    it("reveals the option an element inside it belongs to", () => {
        const { scroller, options } = build();
        const inner = document.createElement("span");

        options[3]?.append(inner);
        revealFocusedOption(inner);

        expect(scroller.scrollTop).toBe(50);
    });

    it("does nothing for an element that is in no option, or for no target", () => {
        const { scroller } = build();

        revealFocusedOption(scroller);
        revealFocusedOption(null);
        revealFocusedOption(window);

        expect(scroller.scrollTop).toBe(0);
    });

    it("measures from the inside of the scroller's border", () => {
        const { scroller, options } = build({ clientTop: 4, clientHeight: 92, offsetHeight: 100 });

        revealFocusedOption(options[3]);

        expect(scroller.scrollTop).toBe(58);
    });

    it("scrolls by css pixels when the Simulation is scaled, as while it opens", () => {
        const { scroller, options } = build({ scale: 0.5 });

        revealFocusedOption(options[3]);

        expect(scroller.scrollTop).toBe(50);
    });

    it("writes nothing while the scroller has no height at all", () => {
        const { scroller, options } = build({ offsetHeight: 0, clientHeight: 0 });

        expect(revealFocusedOption(options[3])).toBe(false);
        expect(writes.get(scroller)).toEqual([]);
    });

    it("writes nothing while the scroller is scaled down to nothing", () => {
        const { scroller, options } = build({ scale: 0 });

        expect(revealFocusedOption(options[3])).toBe(false);
        expect(writes.get(scroller)).toEqual([]);
    });

    it("writes nothing for an element that is in no option", () => {
        const { scroller } = build();

        expect(revealFocusedOption(scroller)).toBe(false);
        expect(writes.get(scroller)).toEqual([]);
    });

    it("honours the scroll padding of the scroller", () => {
        const { scroller, options } = build({ scrollPaddingBottom: "20px", scrollPaddingTop: "10px" });

        revealFocusedOption(options[3]);

        expect(scroller.scrollTop).toBe(70);

        revealFocusedOption(options[1]);

        expect(scroller.scrollTop).toBe(30);
    });

    it("ignores a scroll padding that is not in pixels", () => {
        const { scroller, options } = build({ scrollPaddingBottom: "50%" });

        revealFocusedOption(options[3]);

        expect(scroller.scrollTop).toBe(50);
    });

    it("skips a window that does not overflow, and takes the nearest one that does", () => {
        const { dialog, scroller, options } = build({ scrollHeight: 100, clientHeight: 100 });
        const outer = document.createElement("div");

        outer.style.overflowY = "scroll";
        dialog.append(outer);
        outer.append(scroller);
        define(outer, { scrollHeight: 900, clientHeight: 100, offsetHeight: 100, clientTop: 0 });
        defineScrollTop(outer, 0);
        outer.getBoundingClientRect = () => rectOf({ top: 200, height: 100 });

        revealFocusedOption(options[3]);

        expect(outer.scrollTop).toBe(50);
        expect(scroller.scrollTop).toBe(0);
    });

    it("never scrolls an element that is not scrollable by its overflow", () => {
        const { scroller, options } = build({ overflowY: "hidden" });

        revealFocusedOption(options[3]);

        expect(scroller.scrollTop).toBe(0);
    });

    it("never scrolls the dialog itself, nor anything above it", () => {
        const { dialog, scroller, options } = build({ overflowY: "visible" });

        dialog.style.overflowY = "auto";
        define(dialog, { scrollHeight: 900, clientHeight: 100, offsetHeight: 100 });
        defineScrollTop(dialog, 0);
        dialog.getBoundingClientRect = () => rectOf({ top: 200, height: 100 });

        revealFocusedOption(options[3]);

        expect(dialog.scrollTop).toBe(0);
        expect(scroller.scrollTop).toBe(0);
    });

    it("never scrolls the document", () => {
        const { options } = build({ overflowY: "visible" });
        const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);

        revealFocusedOption(options[3]);

        expect(scrollTo).not.toHaveBeenCalled();
        expect(document.documentElement.scrollTop).toBe(0);
    });
});
