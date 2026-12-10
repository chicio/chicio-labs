import { renderHook } from "@testing-library/react";
import type { KeyboardEvent, MouseEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import type { CollectionStats } from "@/lib/content/videogames/collection-stats";
import { useSimulationMenuStore } from "./use-simulation-menu-store";

const stats: CollectionStats = { consoles: 3, games: 6, generations: 4, years: 34 };

const option = (selected: boolean) => {
    const element = document.createElement("div");

    element.setAttribute("role", "option");
    element.setAttribute("aria-selected", String(selected));
    element.appendChild(document.createElement("span"));

    return element;
};

const keyEvent = (key: string, target: EventTarget, modifiers: Partial<KeyboardEvent> = {}) =>
    ({
        key,
        target,
        preventDefault: vi.fn(),
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        ...modifiers,
    }) as unknown as KeyboardEvent<HTMLDivElement>;

const clickEvent = (target: EventTarget) => ({ target }) as unknown as MouseEvent<HTMLDivElement>;

const renderStore = () => {
    const onCommand = vi.fn();
    const onEnterContent = vi.fn();
    const { result } = renderHook(() => useSimulationMenuStore({ section: "items", stats, onCommand, onEnterContent }));

    return { onCommand, onEnterContent, effects: result.current.effects, state: result.current.state };
};

describe("useSimulationMenuStore", () => {
    describe("counter", () => {
        it("counts the collection's four numbers, in order", () => {
            expect(renderStore().state.counterItems).toEqual([
                { label: "Consoles", value: 3 },
                { label: "Games", value: 6 },
                { label: "Generations", value: 4 },
                { label: "Years", value: 34 },
            ]);
        });
    });

    describe("a value change from the list", () => {
        it("reports the command it names", () => {
            const { effects, onCommand } = renderStore();

            effects.handleValueChange("materia");

            expect(onCommand).toHaveBeenCalledExactlyOnceWith("materia");
        });

        it("reports nothing for no value, or a value that is not a command", () => {
            const { effects, onCommand } = renderStore();

            effects.handleValueChange(null);
            effects.handleValueChange("/g/ff7");

            expect(onCommand).not.toHaveBeenCalled();
        });
    });

    describe("a click", () => {
        it("reports the current section once, after a click that began on its option", () => {
            const { effects, onCommand } = renderStore();

            effects.handleClickCapture(clickEvent(option(true).firstElementChild as Element));
            effects.handleClick();
            effects.handleClick();

            expect(onCommand).toHaveBeenCalledExactlyOnceWith("items");
        });

        it("reports nothing for a click that began on another option, or in none", () => {
            const { effects, onCommand } = renderStore();

            effects.handleClickCapture(clickEvent(option(false)));
            effects.handleClick();
            effects.handleClickCapture(clickEvent(document.createElement("div")));
            effects.handleClick();
            effects.handleClickCapture(clickEvent(window));
            effects.handleClick();

            expect(onCommand).not.toHaveBeenCalled();
        });

        it("reports nothing for a click that was never noted on the way down", () => {
            const { effects, onCommand } = renderStore();

            effects.handleClick();

            expect(onCommand).not.toHaveBeenCalled();
        });

        it("forgets a click that began on another option once a later one began on the current one", () => {
            const { effects, onCommand } = renderStore();

            effects.handleClickCapture(clickEvent(option(true)));
            effects.handleClickCapture(clickEvent(option(false)));
            effects.handleClick();

            expect(onCommand).not.toHaveBeenCalled();
        });
    });

    describe("a key", () => {
        it("moves the cursor into the content on the left arrow, taking the key", () => {
            const { effects, onEnterContent, onCommand } = renderStore();
            const event = keyEvent("ArrowLeft", option(false));

            effects.handleKeyDownCapture(event);

            expect(onEnterContent).toHaveBeenCalledOnce();
            expect(event.preventDefault).toHaveBeenCalledOnce();
            expect(onCommand).not.toHaveBeenCalled();
        });

        it.each(["altKey", "ctrlKey", "metaKey", "shiftKey"] as const)(
            "ignores the left arrow with %s held",
            (modifier) => {
                const { effects, onEnterContent } = renderStore();
                const event = keyEvent("ArrowLeft", option(false), { [modifier]: true });

                effects.handleKeyDownCapture(event);

                expect(onEnterContent).not.toHaveBeenCalled();
                expect(event.preventDefault).not.toHaveBeenCalled();
            },
        );

        it.each(["altKey", "ctrlKey", "metaKey", "shiftKey"] as const)(
            "ignores Enter on the current option with %s held",
            (modifier) => {
                const { effects, onCommand } = renderStore();

                effects.handleKeyDownCapture(keyEvent("Enter", option(true), { [modifier]: true }));

                expect(onCommand).not.toHaveBeenCalled();
            },
        );

        it.each(["Enter", " "])("reports the current section on %j pressed on its option", (key) => {
            const { effects, onCommand, onEnterContent } = renderStore();

            effects.handleKeyDownCapture(keyEvent(key, option(true)));

            expect(onCommand).toHaveBeenCalledExactlyOnceWith("items");
            expect(onEnterContent).not.toHaveBeenCalled();
        });

        it.each(["Enter", " "])("leaves %j pressed on another option to the list", (key) => {
            const { effects, onCommand } = renderStore();

            effects.handleKeyDownCapture(keyEvent(key, option(false)));

            expect(onCommand).not.toHaveBeenCalled();
        });

        it.each(["ArrowDown", "ArrowUp", "a", "Tab", "Escape"])("ignores %j on the current option", (key) => {
            const { effects, onCommand, onEnterContent } = renderStore();
            const event = keyEvent(key, option(true));

            effects.handleKeyDownCapture(event);

            expect(onCommand).not.toHaveBeenCalled();
            expect(onEnterContent).not.toHaveBeenCalled();
            expect(event.preventDefault).not.toHaveBeenCalled();
        });
    });
});
