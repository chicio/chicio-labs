import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readSound, writeMotion, writeSound } from "matrix-design-system";
import { aCollection, aConsole, aGame } from "@/lib/simulation/simulation-fixtures";
import { readWindowColor } from "@/lib/simulation/window-color-preference";
import type { SimulationData, SimulationEntry } from "@/types/simulation/simulation";
import { SimulationScreens, type SimulationScreensProps } from "./simulation-screens";

const soundProviderEnabled = vi.hoisted(() => vi.fn<(enabled: boolean | undefined) => void>());

vi.mock("@bruceblay/materia-ui", async (importOriginal) => {
    const original = await importOriginal<typeof import("@bruceblay/materia-ui")>();

    return {
        ...original,
        SoundProvider: (props: ComponentProps<typeof original.SoundProvider>) => {
            soundProviderEnabled(props.enabled);

            return <original.SoundProvider {...props} />;
        },
    };
});

const collection = (): SimulationData => {
    const data = aCollection();

    return {
        ...data,
        games: [
            aGame({
                title: "Tetris",
                path: "/g/tetris",
                console: "Game Boy",
                releaseYear: "1989",
                description: "Falling blocks",
            }),
            aGame({
                title: "Final Fantasy IX",
                path: "/g/ff9",
                console: "PlayStation 1",
                releaseYear: "2000",
                description: "Zidane and Garnet",
            }),
            aGame({
                title: "Final Fantasy VII",
                path: "/g/ff7",
                console: "PlayStation 1",
                releaseYear: "1997",
                description: "Cloud and Sephiroth",
                developer: "SquareSoft",
                publisher: "Sony",
                region: "PAL",
                formats: ["Physical", "Digital"],
            }),
            aGame({
                title: "Mario Odyssey",
                path: "/g/mario",
                console: "Switch",
                releaseYear: "2017",
                description: "Cappy",
            }),
        ],
    };
};

const partyCollection = (): SimulationData => ({
    consoles: [
        aConsole({
            name: "Game Boy",
            path: "/c/gb",
            image: "/media/gb.jpg",
            generation: "4th",
            bits: "8 bit",
            acquiredYear: "1992",
        }),
        aConsole({
            name: "PlayStation 1",
            path: "/c/ps1",
            image: "/media/ps1.jpg",
            generation: "5th",
            bits: "32 bit",
            acquiredYear: "2009",
        }),
    ],
    games: [
        aGame({ title: "Tetris", path: "/g/tetris", console: "Game Boy" }),
        aGame({ title: "Final Fantasy VII", path: "/g/ff7", console: "PlayStation 1" }),
        aGame({ title: "Final Fantasy IX", path: "/g/ff9", console: "PlayStation 1" }),
        aGame({ title: "Gran Turismo", path: "/g/gt", console: "PlayStation 1" }),
        aGame({ title: "Crash Bandicoot", path: "/g/crash", console: "PlayStation 1" }),
    ],
});

const partyMemberCard = (card: HTMLElement) => ({
    level: within(card).getByText("LV").nextElementSibling?.textContent,
    hp: within(card).getByRole("meter", { name: "HP" }).textContent,
    mp: within(card).getByRole("meter", { name: "MP" }).textContent,
    expPercent: within(card).getByRole("meter", { name: "next level" }).getAttribute("aria-valuenow"),
    limitPercent: within(card)
        .getByRole("meter", { name: /^Limit level/ })
        .getAttribute("aria-valuenow"),
    portrait: within(card).getByRole("img").getAttribute("src"),
});

const renderScreens = (overrides: Partial<SimulationScreensProps> = {}) => {
    const props: SimulationScreensProps = {
        name: "Final Fantasy VII",
        data: collection(),
        entry: { kind: "main" } as SimulationEntry,
        closing: false,
        onLeave: vi.fn(),
        ...overrides,
    };
    const user = userEvent.setup();

    return { props, user, ...render(<SimulationScreens {...props} />) };
};

const optionNames = (listName: string) =>
    within(screen.getByRole("listbox", { name: listName }))
        .getAllByRole("option")
        .map((option) => option.textContent);

describe("SimulationScreens", () => {
    beforeEach(() => {
        localStorage.clear();
        Element.prototype.getAnimations = () => [];
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    describe("Main menu", () => {
        it("is a labelled dialog whose command column holds the five commands, with the cursor on the first", () => {
            renderScreens();

            expect(screen.getByRole("dialog", { name: "Final Fantasy VII" })).toBeInTheDocument();
            expect(optionNames("Main menu")).toEqual(["Consoles", "Items", "Materia", "Config", "Quit"]);
            expect(screen.getByRole("option", { name: "Consoles" })).toHaveFocus();
        });

        it("shows no other screen than the Main menu", () => {
            renderScreens();

            expect(screen.getAllByRole("listbox")).toHaveLength(1);
            expect(screen.queryByText("This game is not in the collection.")).toBeNull();
            expect(screen.queryByRole("radiogroup")).toBeNull();
        });

        it("shows every Console as a party member and the number of Games as Gil", () => {
            renderScreens();
            const party = screen.getByLabelText("Party");

            expect(within(party).getByText("Game Boy")).toBeInTheDocument();
            expect(within(party).getByText("PlayStation 1")).toBeInTheDocument();
            expect(within(party).getByText("Switch")).toBeInTheDocument();
            expect(within(screen.getByLabelText("Gil")).getByText("4")).toBeInTheDocument();
            expect(within(screen.getByLabelText("Location")).getByText("Videogames")).toBeInTheDocument();
        });

        it("shows each Console as a party member with its generation, Games, bits, ownership and portrait", () => {
            vi.useFakeTimers({ toFake: ["Date"] });
            vi.setSystemTime(new Date("2026-06-01"));
            renderScreens({ data: partyCollection() });
            const party = screen.getByLabelText("Party");

            expect(
                partyMemberCard(within(party).getByText("Game Boy").closest(".mako-character") as HTMLElement),
            ).toEqual({
                level: "4",
                hp: "HP1/1",
                mp: "MP8/8",
                expPercent: "100",
                limitPercent: "25",
                portrait: "/media/gb.jpg",
            });
            expect(
                partyMemberCard(within(party).getByText("PlayStation 1").closest(".mako-character") as HTMLElement),
            ).toEqual({
                level: "5",
                hp: "HP4/4",
                mp: "MP32/32",
                expPercent: "50",
                limitPercent: "100",
                portrait: "/media/ps1.jpg",
            });
        });

        it("shows the Time window", () => {
            renderScreens();

            expect(screen.getByLabelText("Time")).toHaveTextContent(/^Time\s?\d{6,}:\d{2}:\d{2}$/);
        });

        it("leaves when Quit is chosen", async () => {
            const { props, user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Quit" }));

            expect(props.onLeave).toHaveBeenCalledExactlyOnceWith(undefined);
        });

        it("leaves on Escape from the Main menu", async () => {
            const { props, user } = renderScreens();

            await user.keyboard("{Escape}");

            expect(props.onLeave).toHaveBeenCalledExactlyOnceWith(undefined);
        });
    });

    describe("Consoles, Items and Status", () => {
        it("lists the Games of the chosen Console by release year and describes the highlighted one", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Consoles" }));
            await user.click(screen.getByRole("option", { name: /PlayStation 1/ }));

            expect(optionNames("PlayStation 1 items")).toEqual(["Final Fantasy VII1997", "Final Fantasy IX2000"]);
            expect(screen.getByLabelText("Description")).toHaveTextContent("Cloud and Sephiroth");

            await user.keyboard("{ArrowDown}");

            expect(screen.getByLabelText("Description")).toHaveTextContent("Zidane and Garnet");
        });

        it("shows the selected Console as a party member while choosing", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Consoles" }));

            expect(within(screen.getByLabelText("Selected console")).getByText("Game Boy")).toBeInTheDocument();

            await user.keyboard("{ArrowDown}");

            expect(within(screen.getByLabelText("Selected console")).getByText("PlayStation 1")).toBeInTheDocument();
        });

        it("shows the selected Console's own generation, Games, bits, ownership and portrait", async () => {
            vi.useFakeTimers({ toFake: ["Date"] });
            vi.setSystemTime(new Date("2026-06-01"));
            const { user } = renderScreens({ data: partyCollection() });

            await user.click(screen.getByRole("option", { name: "Consoles" }));

            expect(partyMemberCard(screen.getByLabelText("Selected console"))).toEqual({
                level: "4",
                hp: "HP1/1",
                mp: "MP8/8",
                expPercent: "100",
                limitPercent: "25",
                portrait: "/media/gb.jpg",
            });

            await user.keyboard("{ArrowDown}");

            expect(partyMemberCard(screen.getByLabelText("Selected console"))).toEqual({
                level: "5",
                hp: "HP4/4",
                mp: "MP32/32",
                expPercent: "50",
                limitPercent: "100",
                portrait: "/media/ps1.jpg",
            });
        });

        it("lists every Game by release year from the Items command", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Items" }));

            expect(optionNames("Items")).toEqual([
                "Tetris1989",
                "Final Fantasy VII1997",
                "Final Fantasy IX2000",
                "Mario Odyssey2017",
            ]);
        });

        it("explains an empty Console instead of listing nothing silently", async () => {
            const data = collection();
            data.games = data.games.filter((game) => game.console !== "Switch");
            const { user } = renderScreens({ data });

            await user.click(screen.getByRole("option", { name: "Consoles" }));
            await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");

            expect(screen.getByLabelText("Description")).toHaveTextContent("No games here yet.");
        });

        it("shows the Status of the chosen Game and opens its page through the Threshold", async () => {
            const { props, user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Items" }));
            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));
            const status = screen.getByLabelText("Final Fantasy VII status");

            expect(within(status).getByText("Developer")).toBeInTheDocument();
            expect(within(status).getByText("SquareSoft")).toBeInTheDocument();
            expect(within(status).getByText("Physical, Digital")).toBeInTheDocument();
            expect(screen.getByRole("img", { name: "Final Fantasy VII cover" }).style.backgroundImage).toBe(
                'url("/media/ff7.jpg")',
            );

            await user.click(screen.getByRole("option", { name: "Open page" }));

            expect(props.onLeave).toHaveBeenCalledExactlyOnceWith("/g/ff7");
        });

        it("says so when the Game of a Status screen is not in the Collection", () => {
            renderScreens({ entry: { kind: "game", gamePath: "/g/missing" } });

            expect(screen.getByText("This game is not in the collection.")).toBeInTheDocument();
        });
    });

    describe("Opening on a Game", () => {
        it("opens on its Status screen, with the Main menu as its parent", async () => {
            const { props, user } = renderScreens({ entry: { kind: "game", gamePath: "/g/ff7" } });

            expect(screen.getByLabelText("Final Fantasy VII status")).toBeInTheDocument();
            expect(screen.getByRole("option", { name: "Open page" })).toHaveFocus();

            await user.keyboard("{Escape}");

            expect(screen.getByRole("listbox", { name: "Main menu" })).toBeInTheDocument();
            expect(props.onLeave).not.toHaveBeenCalled();
        });
    });

    describe("Cancel", () => {
        it("returns to the screen a choice was made from, on Escape", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Materia" }));
            expect(screen.getByRole("listbox", { name: "Materia" })).toBeInTheDocument();

            await user.keyboard("{Escape}");

            expect(screen.getByRole("listbox", { name: "Main menu" })).toBeInTheDocument();
            expect(screen.getByRole("option", { name: "Consoles" })).toHaveFocus();
        });

        it("takes over the Escape key, so the browser does not act on it too", () => {
            renderScreens();
            const event = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });

            act(() => {
                window.dispatchEvent(event);
            });

            expect(event.defaultPrevented).toBe(true);
        });

        it("leaves other keys alone", () => {
            const { props } = renderScreens();
            const event = new KeyboardEvent("keydown", { key: "a", cancelable: true });

            act(() => {
                window.dispatchEvent(event);
            });

            expect(event.defaultPrevented).toBe(false);
            expect(props.onLeave).not.toHaveBeenCalled();
        });

        it("stops listening for Escape once the Simulation is closing, and when it is gone", () => {
            const removeEventListener = vi.spyOn(window, "removeEventListener");
            const { props, rerender, unmount } = renderScreens();

            rerender(<SimulationScreens {...props} closing />);
            act(() => {
                window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
            });

            expect(props.onLeave).not.toHaveBeenCalled();
            expect(removeEventListener).toHaveBeenCalledWith("keydown", expect.any(Function));

            removeEventListener.mockClear();
            rerender(<SimulationScreens {...props} closing={false} />);
            unmount();

            expect(removeEventListener).toHaveBeenCalledWith("keydown", expect.any(Function));
        });

        it("is also a visible button, for touch", async () => {
            const { props, user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Config" }));
            await user.click(screen.getByRole("button", { name: "Cancel" }));
            expect(screen.getByRole("listbox", { name: "Main menu" })).toBeInTheDocument();

            await user.click(screen.getByRole("button", { name: "Cancel" }));
            expect(props.onLeave).toHaveBeenCalledExactlyOnceWith(undefined);
        });

        it("ignores Escape and every control while the Simulation is closing", async () => {
            const { props, user, container } = renderScreens({ closing: true });

            await user.keyboard("{Escape}");

            expect(props.onLeave).not.toHaveBeenCalled();
            expect(container.ownerDocument.querySelector(".simulation-stage")).toHaveAttribute("inert");
            expect(container.ownerDocument.querySelector(".simulation-stage")).toHaveAttribute("data-closing", "true");
        });
    });

    describe("Materia", () => {
        it("lists the Final Fantasy Games as materia and opens their Status", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Materia" }));

            expect(optionNames("Materia")).toEqual(["Final Fantasy VII", "Final Fantasy IX"]);

            await user.click(screen.getByRole("option", { name: "Final Fantasy IX" }));

            expect(screen.getByLabelText("Final Fantasy IX status")).toBeInTheDocument();
        });
    });

    describe("Config", () => {
        it("defaults the Window Color to Mako and applies a new one to the Simulation root only", async () => {
            const { user } = renderScreens();
            const dialog = screen.getByRole("dialog", { name: "Final Fantasy VII" });

            expect(dialog.style.getPropertyValue("--mako-win-tl")).toBe("#007458");

            await user.click(screen.getByRole("option", { name: "Config" }));
            expect(screen.getByRole("radio", { name: "Mako" })).toBeChecked();
            await user.click(screen.getByRole("radio", { name: "Crimson" }));

            expect(dialog.style.getPropertyValue("--mako-win-tl")).toBe("#941628");
            expect(readWindowColor()).toBe("crimson");
            expect(document.documentElement).not.toHaveAttribute("data-mako-theme");
        });

        it("stops following the saved Window Color once it is gone", () => {
            const removeEventListener = vi.spyOn(window, "removeEventListener");
            const { unmount } = renderScreens();

            unmount();

            expect(removeEventListener).toHaveBeenCalledWith("simulation-window-color-change", expect.any(Function));
        });

        it("starts from the saved Window Color", () => {
            localStorage.setItem("fabrizioduroni_simulation-window-color", "gold");
            renderScreens();

            expect(
                screen.getByRole("dialog", { name: "Final Fantasy VII" }).style.getPropertyValue("--mako-win-tl"),
            ).toBe("#8a6410");
        });

        it("writes the Sound Preference from the Sound and Music switches", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Config" }));
            const sound = screen.getByRole("switch", { name: "Sound" });
            const music = screen.getByRole("switch", { name: "Music" });

            expect(sound).not.toBeChecked();
            expect(music).not.toBeChecked();

            await user.click(sound);
            expect(readSound()).toBe("effects");
            expect(sound).toBeChecked();

            await user.click(music);
            expect(readSound()).toBe("effects-and-music");
            expect(music).toBeChecked();

            await user.click(music);
            expect(readSound()).toBe("effects");

            await user.click(sound);
            expect(readSound()).toBe("off");
            expect(localStorage.getItem("fabrizioduroni_sound")).toBe("off");
        });
    });

    describe("Speaker control", () => {
        it("cycles the Sound Preference off, effects, music and back", async () => {
            const { user } = renderScreens();
            const speaker = () => screen.getByRole("button", { name: /^Sound: .* Change sound$/ });

            expect(speaker()).toHaveTextContent("Sound: off");
            await user.click(speaker());
            expect(speaker()).toHaveTextContent("Sound: effects");
            expect(readSound()).toBe("effects");
            await user.click(speaker());
            expect(speaker()).toHaveTextContent("Sound: music");
            await user.click(speaker());
            expect(speaker()).toHaveTextContent("Sound: off");
        });

        it("follows a Sound Preference changed elsewhere", () => {
            renderScreens();

            act(() => writeSound("effects-and-music"));

            expect(screen.getByRole("button", { name: /Change sound/ })).toHaveTextContent("Sound: music");
        });
    });

    describe("Sound provider", () => {
        const lastEnabled = () => soundProviderEnabled.mock.lastCall?.[0];

        beforeEach(() => {
            soundProviderEnabled.mockClear();
        });

        it("keeps the library's own sounds off at the Sound Preference off", () => {
            renderScreens();

            expect(lastEnabled()).toBe(false);
        });

        it.each(["effects", "effects-and-music"] as const)("turns them on at %s", (level) => {
            writeSound(level);
            renderScreens();

            expect(lastEnabled()).toBe(true);
        });

        it("follows a Sound Preference changed while it is open", () => {
            renderScreens();

            act(() => writeSound("effects"));
            expect(lastEnabled()).toBe(true);

            act(() => writeSound("off"));
            expect(lastEnabled()).toBe(false);
        });
    });

    describe("Motion Preference", () => {
        it("turns the library's own animations off through a class on the root", () => {
            writeMotion("off");
            renderScreens();

            expect(screen.getByRole("dialog", { name: "Final Fantasy VII" })).toHaveClass("simulation-motion-off");
        });

        it("leaves them on by default", () => {
            renderScreens();

            expect(screen.getByRole("dialog", { name: "Final Fantasy VII" }).className).toBe(
                "mako-root simulation-root",
            );
        });
    });
});
