import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readSound, writeMotion, writeSound } from "matrix-design-system";
import { aCollection, aConsole, aGame } from "@/lib/simulation/simulation-fixtures";
import { readWindowColor } from "@/lib/simulation/window-color-preference";
import { GameFormat } from "@/types/content/videogames";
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
                image: "/media/tetris.jpg",
                console: "Game Boy",
                releaseYear: "1989",
                developer: "Elorg",
                genre: "Puzzle",
            }),
            aGame({
                title: "Final Fantasy IX",
                path: "/g/ff9",
                image: "/media/ff9.jpg",
                console: "PlayStation 1",
                releaseYear: "2000",
                developer: "Square",
                genre: "JRPG",
            }),
            aGame({
                title: "Final Fantasy VII",
                path: "/g/ff7",
                image: "/media/ff7.jpg",
                console: "PlayStation 1",
                releaseYear: "1997",
                developer: "SquareSoft",
                publisher: "Sony",
                region: "PAL",
                formats: [GameFormat.Physical, GameFormat.Digital],
            }),
            aGame({
                title: "Mario Odyssey",
                path: "/g/mario",
                image: "/media/mario.jpg",
                console: "Switch",
                releaseYear: "2017",
                developer: "Nintendo",
                genre: "Platform",
            }),
        ],
    };
};

const cardsCollection = (): SimulationData => ({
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
        aConsole({ name: "Wii", path: "/c/wii", image: "/media/wii.jpg", generation: "7th", bits: "64 bit" }),
    ],
    games: [
        aGame({ title: "Tetris", path: "/g/tetris", console: "Game Boy" }),
        aGame({ title: "Final Fantasy VII", path: "/g/ff7", console: "PlayStation 1" }),
        aGame({ title: "Final Fantasy IX", path: "/g/ff9", console: "PlayStation 1" }),
        aGame({ title: "Gran Turismo", path: "/g/gt", console: "PlayStation 1" }),
        aGame({ title: "Crash Bandicoot", path: "/g/crash", console: "PlayStation 1" }),
    ],
});

const consoleCard = (name: string) => {
    const card = within(screen.getByRole("listbox", { name: "Consoles" }))
        .getByText(name)
        .closest(".simulation-console-card") as HTMLElement;

    return {
        gen: within(card).getByText("Gen").nextElementSibling?.textContent,
        games: within(card).getByText("Games").nextElementSibling?.textContent,
        gamesPercent: within(card).getByRole("meter", { hidden: true }).getAttribute("aria-valuenow"),
        bits: within(card).getByText("Bits").nextElementSibling?.textContent,
        since: within(card).getByText("Since").nextElementSibling?.textContent,
        portrait: decodeURIComponent(card.querySelector("img")?.getAttribute("src") ?? ""),
    };
};

const coverWindow = () => document.querySelector(".simulation-game-cover-window");

const coverSource = () =>
    decodeURIComponent(coverWindow()?.querySelector("img")?.getAttribute("src") ?? "")
        .replace(/^\/_next\/image\?url=/, "")
        .replace(/&w=.*$/, "");

const location = () => screen.getByLabelText("Location");

const locationText = () => location().querySelector(".simulation-title")?.textContent;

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
            expect(optionNames("Main menu")).toEqual(["Consoles", "Games", "Materia", "Config", "Quit"]);
            expect(screen.getByRole("option", { name: "Consoles" })).toHaveFocus();
        });

        it("shows no other screen than the Main menu", () => {
            renderScreens();

            expect(screen.getAllByRole("listbox")).toHaveLength(2);
            expect(screen.queryByText("This game is not in the collection.")).toBeNull();
            expect(screen.queryByRole("radiogroup")).toBeNull();
        });

        it("shows every Console as a card in the party window", () => {
            renderScreens();
            const consoles = within(screen.getByRole("listbox", { name: "Consoles" }));

            expect(consoles.getAllByRole("option")).toHaveLength(3);
            expect(consoles.getByText("Game Boy")).toBeInTheDocument();
            expect(consoles.getByText("PlayStation 1")).toBeInTheDocument();
            expect(consoles.getByText("Switch")).toBeInTheDocument();
        });

        it("says each Console's generation, Games, bits, ownership and portrait, in plain words", () => {
            renderScreens({ data: cardsCollection() });

            expect(consoleCard("Game Boy")).toEqual({
                gen: "4",
                games: "1",
                gamesPercent: "25",
                bits: "8",
                since: "1992",
                portrait: expect.stringContaining("/media/gb.jpg"),
            });
            expect(consoleCard("PlayStation 1")).toEqual({
                gen: "5",
                games: "4",
                gamesPercent: "100",
                bits: "32",
                since: "2009",
                portrait: expect.stringContaining("/media/ps1.jpg"),
            });
        });

        it("draws the Games bar as a Limit bar with no number and no label of its own, hidden from screen readers", () => {
            renderScreens({ data: cardsCollection() });
            const card = within(screen.getByRole("listbox", { name: "Consoles" }))
                .getByText("PlayStation 1")
                .closest(".simulation-console-card") as HTMLElement;
            const bar = within(card).getByRole("meter", { hidden: true });

            expect(bar.querySelector(".mako-gauge-track--boxed")).not.toBeNull();
            expect(bar.querySelector(".mako-gauge-fill--limit")).not.toBeNull();
            expect(bar.querySelector(".mako-gauge-track--thin")).toBeNull();
            expect(bar.textContent).toBe("");
            expect(bar.closest('[aria-hidden="true"]')).not.toBeNull();
            expect(within(card).queryByRole("meter")).toBeNull();
            expect(card.textContent).toBe("PlayStation 1Gen5Games4Bits32Since2009");
        });

        describe("Limit-ready pulse", () => {
            const pulsing = () =>
                Array.from(
                    screen.getByRole("listbox", { name: "Consoles" }).querySelectorAll(".simulation-console-card"),
                )
                    .filter((card) => card.querySelector('.mako-gauge-fill--limit[data-full="true"]'))
                    .map((card) => card.querySelector(".simulation-console-name")?.textContent);

            it("is on the Console with the most Games, and on no other", () => {
                renderScreens({ data: cardsCollection() });

                expect(pulsing()).toEqual(["PlayStation 1"]);
            });

            it("is on every Console tied for the most Games", () => {
                const data = cardsCollection();
                data.games = [
                    aGame({ title: "Tetris", path: "/g/tetris", console: "Game Boy" }),
                    aGame({ title: "Final Fantasy VII", path: "/g/ff7", console: "PlayStation 1" }),
                ];
                renderScreens({ data });

                expect(pulsing()).toEqual(["Game Boy", "PlayStation 1"]);
            });

            it("is on no Console while there are no Games", () => {
                renderScreens({ data: { ...cardsCollection(), games: [] } });

                expect(pulsing()).toEqual([]);
            });

            it("is off everywhere with the Motion Preference off, though the bars stay as full as before", () => {
                writeMotion("off");
                renderScreens({ data: cardsCollection() });

                expect(pulsing()).toEqual([]);
                expect(consoleCard("PlayStation 1").gamesPercent).toBe("100");
            });
        });

        it("labels no card with a Final Fantasy term", () => {
            renderScreens({ data: cardsCollection() });
            const text = screen.getByRole("listbox", { name: "Consoles" }).textContent;

            expect(text).not.toMatch(/\bLV\b|\bHP\b|\bMP\b|next level|Limit/);
        });

        it("makes a Console with no Games look like any other: no red name, no empty-bar warning", () => {
            renderScreens({ data: cardsCollection() });

            expect(consoleCard("Wii")).toMatchObject({ games: "0", gamesPercent: "0" });
            expect(screen.getByRole("listbox", { name: "Consoles" }).querySelector(".mako-red")).toBeNull();
            expect(screen.getByRole("listbox", { name: "Consoles" }).querySelector(".mako-yellow")).toBeNull();
        });

        it("has no Time or Gil window, and one Counter with Consoles, Games, Generations and Years", () => {
            vi.useFakeTimers({ toFake: ["Date"] });
            vi.setSystemTime(new Date("2026-06-01T12:00:00"));
            renderScreens();
            const counter = within(screen.getByLabelText("Collection"));

            expect(screen.queryByLabelText("Time")).toBeNull();
            expect(screen.queryByLabelText("Gil")).toBeNull();
            expect(counter.getByText("Consoles").nextElementSibling).toHaveTextContent("3");
            expect(counter.getByText("Games").nextElementSibling).toHaveTextContent("4");
            expect(counter.getByText("Generations").nextElementSibling).toHaveTextContent("3");
            expect(counter.getByText("Years").nextElementSibling).toHaveTextContent("34");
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

    describe("Choosing a Console on the Main menu with no Console", () => {
        it("does nothing, and does not throw, when there is no Console to move the cursor to", async () => {
            const { user } = renderScreens({ data: { consoles: [], games: [] } });

            await user.click(screen.getByRole("option", { name: "Consoles" }));

            expect(screen.getByRole("listbox", { name: "Main menu" })).toBeInTheDocument();
        });
    });

    describe("Choosing a Console on the Main menu", () => {
        const consoleOption = (name: RegExp) =>
            within(screen.getByRole("listbox", { name: "Consoles" })).getByRole("option", { name });

        it("moves the cursor into the party window, onto the first Console, with the Consoles command", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Consoles" }));

            expect(consoleOption(/Game Boy/)).toHaveFocus();
            expect(screen.getByRole("listbox", { name: "Main menu" })).toBeInTheDocument();
        });

        it("does the same from the keyboard", async () => {
            const { user } = renderScreens();

            await user.keyboard("{Enter}");

            expect(consoleOption(/Game Boy/)).toHaveFocus();
        });

        it("moves the cursor into the party window every time Consoles is chosen", async () => {
            const { user } = renderScreens();

            await user.keyboard("{Enter}");
            await user.keyboard("{Escape}");
            await user.keyboard("{Enter}");

            expect(consoleOption(/Game Boy/)).toHaveFocus();
        });

        it("returns the cursor to the command column on Escape, and stays on the Main menu", async () => {
            const { props, user } = renderScreens();

            await user.keyboard("{Enter}");
            await user.keyboard("{Escape}");

            expect(screen.getByRole("option", { name: "Consoles" })).toHaveFocus();
            expect(screen.getByRole("listbox", { name: "Main menu" })).toBeInTheDocument();
            expect(props.onLeave).not.toHaveBeenCalled();
        });

        it("leaves on a second Escape, once the cursor is back in the command column", async () => {
            const { props, user } = renderScreens();

            await user.keyboard("{Enter}");
            await user.keyboard("{Escape}");
            await user.keyboard("{Escape}");

            expect(props.onLeave).toHaveBeenCalledExactlyOnceWith(undefined);
        });

        it("opens the Console's Games on Enter, from the keyboard", async () => {
            const { user } = renderScreens();

            await user.keyboard("{Enter}");
            await user.keyboard("{ArrowDown}{Enter}");

            expect(screen.getByRole("listbox", { name: "PlayStation 1 games" })).toBeInTheDocument();
        });

        it("opens the Console's Games on a click or tap on its card", async () => {
            const { user } = renderScreens();

            await user.click(consoleOption(/Switch/));

            expect(optionNames("Switch games")).toEqual(["Mario Odyssey2017"]);
        });

        it("has no separate Consoles screen", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Consoles" }));

            expect(screen.queryByLabelText("Selected console")).toBeNull();
            expect(screen.getByRole("listbox", { name: "Main menu" })).toBeInTheDocument();
        });
    });

    describe("Menu on every screen", () => {
        const menu = () => screen.getByRole("listbox", { name: "Main menu" });

        const currentSection = () =>
            within(menu())
                .getAllByRole("option")
                .filter((option) => option.getAttribute("aria-selected") === "true")
                .map((option) => option.textContent);

        const partyOption = (name: RegExp) =>
            within(screen.getByRole("listbox", { name: "Consoles" })).getByRole("option", { name });

        const openConsoleGames = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
            await user.click(within(screen.getByRole("listbox", { name: "Consoles" })).getByText(name));
        };

        it("keeps the five commands and the Counter beside Games, Materia, Config and a Status", async () => {
            const { user } = renderScreens();

            for (const command of ["Games", "Materia", "Config"]) {
                await user.click(within(menu()).getByRole("option", { name: command }));

                expect(optionNames("Main menu")).toEqual(["Consoles", "Games", "Materia", "Config", "Quit"]);
                expect(screen.getByLabelText("Collection")).toBeInTheDocument();
            }

            await user.click(within(menu()).getByRole("option", { name: "Games" }));
            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));

            expect(screen.getByLabelText("Final Fantasy VII status")).toBeInTheDocument();
            expect(optionNames("Main menu")).toEqual(["Consoles", "Games", "Materia", "Config", "Quit"]);
            expect(screen.getByLabelText("Collection")).toBeInTheDocument();
        });

        it("renders the menu column after the screen, in one place, so no screen has its own copy", async () => {
            const { user } = renderScreens();

            await user.click(within(menu()).getByRole("option", { name: "Config" }));

            expect(screen.getAllByRole("listbox", { name: "Main menu" })).toHaveLength(1);
            expect(document.querySelector(".simulation-side")).toContainElement(menu());
            expect(document.querySelector(".simulation-side")).not.toContainElement(
                document.querySelector(".simulation-screen"),
            );
        });

        it("marks the current section as the selected option, and only that one, on every screen", async () => {
            const { user } = renderScreens();

            expect(currentSection()).toEqual(["Consoles"]);

            await openConsoleGames(user, "PlayStation 1");
            expect(currentSection()).toEqual(["Consoles"]);

            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));
            expect(currentSection()).toEqual(["Consoles"]);

            await user.click(within(menu()).getByRole("option", { name: "Games" }));
            expect(currentSection()).toEqual(["Games"]);

            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));
            expect(currentSection()).toEqual(["Games"]);

            await user.click(within(menu()).getByRole("option", { name: "Materia" }));
            expect(currentSection()).toEqual(["Materia"]);

            await user.click(screen.getByRole("option", { name: "Final Fantasy VII" }));
            expect(currentSection()).toEqual(["Materia"]);

            await user.click(within(menu()).getByRole("option", { name: "Config" }));
            expect(currentSection()).toEqual(["Config"]);
        });

        it("marks Games for the Status of a Game opened from its own page", () => {
            renderScreens({ entry: { kind: "game", gamePath: "/g/ff7" } });

            expect(currentSection()).toEqual(["Games"]);
        });

        it("never marks Quit", () => {
            renderScreens();

            expect(currentSection()).not.toContain("Quit");
        });

        it("jumps from Games to Materia, and from a Status to Config, in one choice", async () => {
            const { user } = renderScreens();

            await user.click(within(menu()).getByRole("option", { name: "Games" }));
            await user.click(within(menu()).getByRole("option", { name: "Materia" }));

            expect(locationText()).toBe("Materia");
            expect(screen.getByRole("listbox", { name: "Materia" })).toBeInTheDocument();

            await user.click(screen.getByRole("option", { name: "Final Fantasy VII" }));
            await user.click(within(menu()).getByRole("option", { name: "Config" }));

            expect(locationText()).toBe("Config");
            expect(screen.getByRole("radiogroup", { name: "Window Color" })).toBeInTheDocument();
        });

        it("replaces a Console's Games with every Game when Games is chosen", async () => {
            const { user } = renderScreens();

            await openConsoleGames(user, "PlayStation 1");
            await user.click(within(menu()).getByRole("option", { name: "Games" }));

            expect(locationText()).toBe("Games");
            expect(optionNames("Games")).toHaveLength(4);
        });

        it("returns to the root of the current section when its own command is chosen", async () => {
            const { user } = renderScreens();

            await user.click(within(menu()).getByRole("option", { name: "Games" }));
            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));
            await user.click(within(menu()).getByRole("option", { name: "Games" }));

            expect(locationText()).toBe("Games");
            expect(screen.getByRole("listbox", { name: "Games" })).toBeInTheDocument();
            expect(screen.queryByLabelText("Final Fantasy VII status")).toBeNull();
        });

        it("does the same from the keyboard, with Enter and with Space", async () => {
            const { user } = renderScreens();

            await user.click(within(menu()).getByRole("option", { name: "Games" }));
            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));
            within(menu()).getByRole("option", { name: "Games" }).focus();
            await user.keyboard("{Enter}");

            expect(locationText()).toBe("Games");

            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));
            within(menu()).getByRole("option", { name: "Games" }).focus();
            await user.keyboard(" ");

            expect(locationText()).toBe("Games");
        });

        it("does not jump twice when a command other than the current one is chosen", async () => {
            const { user } = renderScreens();

            await user.click(within(menu()).getByRole("option", { name: "Materia" }));
            await user.click(screen.getByRole("option", { name: "Final Fantasy VII" }));
            await user.click(within(menu()).getByRole("option", { name: "Games" }));

            expect(locationText()).toBe("Games");
            expect(currentSection()).toEqual(["Games"]);
        });

        it("jumps to the Main menu from Config with the cursor in the party window, on its first card", async () => {
            const { user } = renderScreens();

            await user.click(within(menu()).getByRole("option", { name: "Config" }));
            await user.click(within(menu()).getByRole("option", { name: "Consoles" }));

            expect(locationText()).toBe("Videogames");
            expect(partyOption(/Game Boy/)).toHaveFocus();
        });

        it("jumps to the Main menu from a Console's Games with the cursor on the card of that Console", async () => {
            const { user } = renderScreens();

            await openConsoleGames(user, "PlayStation 1");
            await user.click(within(menu()).getByRole("option", { name: "Consoles" }));

            expect(locationText()).toBe("Videogames");
            expect(partyOption(/PlayStation 1/)).toHaveFocus();
        });

        it("puts the cursor on the same card from a Game opened from that Console's Games", async () => {
            const { user } = renderScreens();

            await openConsoleGames(user, "Switch");
            await user.click(screen.getByRole("option", { name: /Mario Odyssey/ }));
            await user.click(within(menu()).getByRole("option", { name: "Consoles" }));

            expect(partyOption(/Switch/)).toHaveFocus();
        });

        it("puts the cursor on the first card from all the Games", async () => {
            const { user } = renderScreens();

            await user.click(within(menu()).getByRole("option", { name: "Games" }));
            await user.click(within(menu()).getByRole("option", { name: "Consoles" }));

            expect(partyOption(/Game Boy/)).toHaveFocus();
        });

        it("keeps the cursor in the party window when Consoles is chosen on the Main menu", async () => {
            const { user } = renderScreens();

            await user.keyboard("{Enter}");

            expect(partyOption(/Game Boy/)).toHaveFocus();
        });

        it("leaves through the Quit command from any screen", async () => {
            const { props, user } = renderScreens();

            await user.click(within(menu()).getByRole("option", { name: "Config" }));
            await user.click(within(menu()).getByRole("option", { name: "Quit" }));

            expect(props.onLeave).toHaveBeenCalledExactlyOnceWith(undefined);
        });

        it("moves the cursor to the first thing of the screen it jumps to", async () => {
            const { user } = renderScreens();

            await user.click(within(menu()).getByRole("option", { name: "Games" }));
            expect(screen.getByRole("option", { name: "Tetris1989" })).toHaveFocus();

            await user.click(within(menu()).getByRole("option", { name: "Config" }));
            expect(screen.getByRole("radio", { name: "Mako" })).toHaveFocus();
        });

        it("moves the cursor into the content when the current section's command is chosen again", async () => {
            const { user } = renderScreens();

            await user.click(within(menu()).getByRole("option", { name: "Games" }));
            screen.getByRole("option", { name: "Final Fantasy IX2000" }).focus();
            within(menu()).getByRole("option", { name: "Games" }).focus();
            await user.keyboard("{Enter}");

            expect(screen.getByRole("option", { name: "Final Fantasy IX2000" })).toHaveFocus();
        });

        it("moves the cursor from the menu into the content with the left arrow, on every screen", async () => {
            const { user } = renderScreens();

            await user.keyboard("{ArrowLeft}");
            expect(partyOption(/Game Boy/)).toHaveFocus();

            await user.click(within(menu()).getByRole("option", { name: "Games" }));
            within(menu()).getByRole("option", { name: "Games" }).focus();
            await user.keyboard("{ArrowLeft}");
            expect(screen.getByRole("option", { name: "Tetris1989" })).toHaveFocus();

            await user.click(within(menu()).getByRole("option", { name: "Config" }));
            within(menu()).getByRole("option", { name: "Config" }).focus();
            await user.keyboard("{ArrowLeft}");
            expect(screen.getByRole("radio", { name: "Mako" })).toHaveFocus();
        });

        it("never moves the cursor from the content into the menu with the arrows", async () => {
            const { user } = renderScreens();

            await user.click(within(menu()).getByRole("option", { name: "Games" }));
            await user.keyboard("{ArrowRight}{ArrowRight}{ArrowLeft}{ArrowLeft}");

            expect(menu()).not.toContainElement(document.activeElement as HTMLElement);
            expect(document.activeElement).toHaveAttribute("role", "option");
        });

        it("leaves the left arrow with a modifier alone", async () => {
            const { user } = renderScreens();

            await user.click(within(menu()).getByRole("option", { name: "Games" }));
            within(menu()).getByRole("option", { name: "Games" }).focus();
            await user.keyboard("{Shift>}{ArrowLeft}{/Shift}");

            expect(menu()).toContainElement(document.activeElement as HTMLElement);
        });

        it("is one tab stop, and the content another, so Tab moves between them", async () => {
            const { user } = renderScreens();

            await user.click(within(menu()).getByRole("option", { name: "Games" }));
            screen.getByRole("option", { name: "Final Fantasy VII1997" }).focus();
            await user.tab();

            expect(menu()).toContainElement(document.activeElement as HTMLElement);
            expect(document.activeElement).toHaveAttribute("aria-selected", "true");

            await user.tab({ shift: true });

            expect(screen.getByRole("option", { name: "Final Fantasy VII1997" })).toHaveFocus();
        });

        it("returns the cursor to the current command when Escape is pressed in the party window", async () => {
            const { user } = renderScreens();

            await user.keyboard("{ArrowLeft}");
            await user.keyboard("{Escape}");

            expect(within(menu()).getByRole("option", { name: "Consoles" })).toHaveFocus();
        });

        it("does not take Escape from the content of any other screen", async () => {
            const { user } = renderScreens();

            await user.click(within(menu()).getByRole("option", { name: "Games" }));
            await user.keyboard("{Escape}");

            expect(locationText()).toBe("Videogames");
        });

        it("answers a command with no cursor to move to, on an empty list, without throwing", async () => {
            const { user } = renderScreens({ data: { consoles: [], games: [] } });

            await user.click(within(menu()).getByRole("option", { name: "Games" }));
            await user.keyboard("{ArrowLeft}");
            await user.click(within(menu()).getByRole("option", { name: "Games" }));

            expect(screen.getByText("No games here yet.")).toBeInTheDocument();
        });
    });

    describe("Menu on an empty collection", () => {
        it("jumps back to the Main menu with no card to move the cursor to, without throwing", async () => {
            const { user } = renderScreens({ data: { consoles: [], games: [] } });

            await user.click(screen.getByRole("option", { name: "Games" }));
            await user.click(screen.getByRole("option", { name: "Consoles" }));

            expect(locationText()).toBe("Videogames");
            expect(screen.queryAllByRole("option", { name: /Gen/ })).toHaveLength(0);
        });
    });

    describe("Keeping the option in view", () => {
        const optionHeight = 30;

        const windowHeight = 2 * optionHeight;
        const gamesWindow = ".simulation-games .simulation-list-window";
        const partyWindow = ".simulation-party";

        const installListLayout = () => {
            const scrollTops = new WeakMap<Element, number>();
            const isListWindow = (el: Element) => el.classList.contains("simulation-list-window");
            const heightIfWindow = (el: Element) => (isListWindow(el) ? windowHeight : 0);
            const computedStyle = window.getComputedStyle.bind(window);

            vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(function (this: Element) {
                return isListWindow(this) ? this.querySelectorAll('[role="option"]').length * optionHeight : 0;
            });
            vi.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(function (this: Element) {
                return heightIfWindow(this);
            });
            vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
                return heightIfWindow(this);
            });
            vi.spyOn(Element.prototype, "scrollTop", "get").mockImplementation(function (this: Element) {
                return scrollTops.get(this) ?? 0;
            });
            vi.spyOn(Element.prototype, "scrollTop", "set").mockImplementation(function (this: Element, value: number) {
                scrollTops.set(this, value);
            });
            vi.spyOn(window, "getComputedStyle").mockImplementation((el: Element, pseudo?: string | null) =>
                isListWindow(el)
                    ? ({ overflowY: "auto", getPropertyValue: () => "" } as unknown as CSSStyleDeclaration)
                    : computedStyle(el, pseudo),
            );
            vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
                const listWindow = this.closest(".simulation-list-window");
                const options = Array.from(listWindow?.querySelectorAll('[role="option"]') ?? []);
                const top = isListWindow(this)
                    ? 100
                    : 100 + options.indexOf(this) * optionHeight - (listWindow ? (scrollTops.get(listWindow) ?? 0) : 0);
                const height = isListWindow(this) ? windowHeight : optionHeight;

                return { top, bottom: top + height, height } as DOMRect;
            });

            return (selector: string) => document.querySelector(selector)?.scrollTop;
        };

        it("scrolls the window of a list down as the arrow keys reach an option below it", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));
            const scrollTopOf = installListLayout();

            await user.keyboard("{ArrowDown}");
            expect(scrollTopOf(gamesWindow)).toBe(0);

            await user.keyboard("{ArrowDown}");
            expect(scrollTopOf(gamesWindow)).toBe(optionHeight);

            await user.keyboard("{ArrowDown}");
            expect(screen.getByRole("option", { name: "Mario Odyssey2017" })).toHaveFocus();
            expect(scrollTopOf(gamesWindow)).toBe(2 * optionHeight);
        });

        it("scrolls the window back up as the arrow keys return to an option above it", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));
            const scrollTopOf = installListLayout();

            await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{ArrowUp}{ArrowUp}");

            expect(screen.getByRole("option", { name: "Final Fantasy VII1997" })).toHaveFocus();
            expect(scrollTopOf(gamesWindow)).toBe(optionHeight);

            await user.keyboard("{ArrowUp}");

            expect(scrollTopOf(gamesWindow)).toBe(0);
        });

        it("keeps the keyboard cursor when the pointer, parked over the list, is repeated after the window scrolled", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));
            const scrollTopOf = installListLayout();
            const parkedOver = screen.getByRole("option", { name: "Tetris1989" });
            const pointerAt = (clientX: number, clientY = 5) => fireEvent.pointerMove(parkedOver, { clientX, clientY });

            pointerAt(10);
            expect(parkedOver).toHaveFocus();

            await user.keyboard("{ArrowDown}{ArrowDown}");
            expect(scrollTopOf(gamesWindow)).toBe(optionHeight);
            expect(screen.getByRole("option", { name: "Final Fantasy IX2000" })).toHaveFocus();

            pointerAt(10);
            expect(screen.getByRole("option", { name: "Final Fantasy IX2000" })).toHaveFocus();

            pointerAt(11);
            expect(parkedOver).toHaveFocus();
        });

        it("takes the pointer back as soon as it moves in either direction, not only sideways", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));
            installListLayout();
            const parkedOver = screen.getByRole("option", { name: "Tetris1989" });
            const pointerAt = (clientX: number, clientY: number) =>
                fireEvent.pointerMove(parkedOver, { clientX, clientY });

            pointerAt(10, 5);
            await user.keyboard("{ArrowDown}{ArrowDown}");
            pointerAt(10, 5);
            expect(parkedOver).not.toHaveFocus();

            pointerAt(10, 6);
            expect(parkedOver).toHaveFocus();
        });

        it("reveals the first option the keyboard reaches, with no pointer involved at all", async () => {
            const { user } = renderScreens();
            const scrollTopOf = installListLayout();

            await user.keyboard("{Enter}{ArrowDown}{ArrowDown}");

            expect(
                within(screen.getByRole("listbox", { name: "Consoles" })).getByRole("option", { name: /Switch/ }),
            ).toHaveFocus();
            expect(scrollTopOf(partyWindow)).toBe(optionHeight);
        });

        it("reveals the option the cursor arrives on when it is not in view", async () => {
            const { user } = renderScreens();
            const scrollTopOf = installListLayout();

            await user.click(within(screen.getByRole("listbox", { name: "Consoles" })).getByText("Switch"));
            await user.click(screen.getByRole("option", { name: "Consoles" }));

            expect(
                within(screen.getByRole("listbox", { name: "Consoles" })).getByRole("option", { name: /Switch/ }),
            ).toHaveFocus();
            expect(scrollTopOf(partyWindow)).toBe(optionHeight);
        });

        it("moves nothing when the pointer focuses an option", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));
            const scrollTopOf = installListLayout();

            await user.hover(screen.getByRole("option", { name: "Mario Odyssey2017" }));

            expect(screen.getByRole("option", { name: "Mario Odyssey2017" })).toHaveFocus();
            expect(scrollTopOf(gamesWindow)).toBe(0);
        });
    });

    describe("One cursor", () => {
        const highlighted = () => Array.from(document.querySelectorAll("[data-highlighted]"));

        it("moves the keyboard cursor to the option under the pointer, in the party window", async () => {
            const { user } = renderScreens();

            await user.hover(
                within(screen.getByRole("listbox", { name: "Consoles" })).getByRole("option", { name: /Switch/ }),
            );

            expect(
                within(screen.getByRole("listbox", { name: "Consoles" })).getByRole("option", { name: /Switch/ }),
            ).toHaveFocus();
            expect(highlighted()).toHaveLength(1);
        });

        it("moves the cursor between the menu and a list as the pointer does", async () => {
            const { user } = renderScreens();

            await user.hover(screen.getByRole("option", { name: "Config" }));
            expect(screen.getByRole("option", { name: "Config" })).toHaveFocus();

            await user.hover(
                within(screen.getByRole("listbox", { name: "Consoles" })).getByRole("option", { name: /Game Boy/ }),
            );
            expect(highlighted()).toHaveLength(1);
            expect(highlighted()[0]).toHaveTextContent("Game Boy");
        });

        it("makes the arrow keys continue from the option the pointer is over, with one highlight", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));
            await user.hover(screen.getByRole("option", { name: "Final Fantasy VII1997" }));
            await user.keyboard("{ArrowDown}");

            expect(screen.getByRole("option", { name: "Final Fantasy IX2000" })).toHaveFocus();
            expect(highlighted()).toHaveLength(1);
        });

        it("makes the cover follow the pointer", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));
            expect(coverSource()).toBe("/media/tetris.jpg");

            await user.hover(screen.getByRole("option", { name: "Final Fantasy IX2000" }));

            expect(coverSource()).toBe("/media/ff9.jpg");

            await user.hover(screen.getByRole("option", { name: "Mario Odyssey2017" }));

            expect(coverSource()).toBe("/media/mario.jpg");
        });

        it("keeps the cover when focus lands on the list window itself rather than on an option", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));
            const listWindow = document.querySelector(".simulation-games .simulation-list-window") as HTMLElement;

            fireEvent.focus(listWindow);

            expect(coverSource()).toBe("/media/tetris.jpg");

            await user.click(screen.getByRole("option", { name: "Materia" }));
            fireEvent.focus(document.querySelector(".simulation-games .simulation-list-window") as HTMLElement);

            expect(coverSource()).toBe("/media/ff7.jpg");
        });

        it("makes the cover follow the pointer on Materia too", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Materia" }));
            await user.hover(screen.getByRole("option", { name: "Final Fantasy IX" }));

            expect(coverSource()).toBe("/media/ff9.jpg");
        });

        it("moves the cursor onto the Status command too", async () => {
            const { user } = renderScreens({ entry: { kind: "game", gamePath: "/g/ff7" } });

            screen.getByRole("button", { name: "Back" }).focus();
            await user.hover(screen.getByRole("option", { name: "Open page" }));

            expect(screen.getByRole("option", { name: "Open page" })).toHaveFocus();
        });

        it("leaves the cursor alone for a touch pointer, which has no hover", () => {
            renderScreens();
            const switchCard = within(screen.getByRole("listbox", { name: "Consoles" })).getByRole("option", {
                name: /Switch/,
            });

            fireEvent.pointerMove(switchCard, { pointerType: "touch" });

            expect(switchCard).not.toHaveFocus();
            expect(screen.getByRole("option", { name: "Consoles" })).toHaveFocus();
        });

        it("leaves the cursor alone when the pointer moves over something that is not an option", async () => {
            const { user } = renderScreens();

            await user.hover(screen.getByLabelText("Party"));
            await user.hover(screen.getByLabelText("Location"));

            expect(screen.getByRole("option", { name: "Consoles" })).toHaveFocus();
        });

        it("does not move the cursor onto a disabled option", () => {
            renderScreens();
            const option = screen.getByRole("option", { name: "Games" });

            option.setAttribute("aria-disabled", "true");
            fireEvent.pointerMove(option, { pointerType: "mouse" });

            expect(option).not.toHaveFocus();
        });

        it("does not scroll the list to the option it moves the cursor to", async () => {
            const { user } = renderScreens();
            const focus = vi.spyOn(HTMLElement.prototype, "focus");

            await user.hover(screen.getByRole("option", { name: "Config" }));

            expect(focus).toHaveBeenCalledWith({ preventScroll: true });
        });

        it("does not move the cursor again when it is already on the option", async () => {
            const { user } = renderScreens();
            const focus = vi.spyOn(HTMLElement.prototype, "focus");

            await user.hover(screen.getByRole("option", { name: "Consoles" }));

            expect(focus).not.toHaveBeenCalled();
        });

        it("has exactly one highlighted option after any mix of pointer moves and arrow keys", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));

            for (const step of [
                "hover:Final Fantasy IX2000",
                "ArrowDown",
                "hover:Tetris1989",
                "ArrowRight",
                "ArrowUp",
            ]) {
                if (step.startsWith("hover:")) {
                    await user.hover(screen.getByRole("option", { name: step.slice(6) }));
                } else {
                    await user.keyboard(`{${step}}`);
                }

                expect(highlighted()).toHaveLength(1);
            }
        });

        it("ships a stylesheet that switches off materia's hover-only hand and the hand of a selected row", () => {
            const css = readFileSync(resolve(import.meta.dirname, "simulation-screens.css"), "utf8");

            expect(css).toMatch(
                /\.simulation-root\s+\.mako-list-item:hover:not\(\[data-disabled\]\):not\(:disabled\):not\(:focus-visible\):not\(\s*\[data-highlighted\]\s*\):before/,
            );
            expect(css).toMatch(
                /\.simulation-root \.mako-list-item\[data-selected\]:not\(:focus-visible\):not\(\[data-highlighted\]\):before\s*\{\s*opacity: 0;/,
            );
        });
    });

    describe("Games and Status", () => {
        it("lists the Games of the chosen Console by release year, with the cover of the highlighted one", async () => {
            const { user } = renderScreens();

            await user.click(within(screen.getByRole("listbox", { name: "Consoles" })).getByText("PlayStation 1"));

            expect(optionNames("PlayStation 1 games")).toEqual(["Final Fantasy VII1997", "Final Fantasy IX2000"]);
            expect(coverSource()).toBe("/media/ff7.jpg");

            await user.keyboard("{ArrowDown}");

            expect(coverSource()).toBe("/media/ff9.jpg");
        });

        it("has no facts window, no matter which Game is highlighted", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));

            expect(screen.queryByLabelText("Game facts")).toBeNull();
            expect(screen.queryByText(/Elorg|Puzzle/)).toBeNull();
        });

        it("sizes the cover to its window, at the picture's own aspect ratio", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));
            const cover = coverWindow()?.querySelector("img");

            expect(cover).toHaveClass("simulation-game-cover");
            expect(cover).toHaveAttribute("sizes", "min(26vw, 35dvh)");
            expect(coverWindow()?.children).toHaveLength(1);
        });

        it("shows the cover as a decorative picture, since the list already names the Game", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));

            expect(coverWindow()?.querySelector("img")).toHaveAttribute("alt", "");
        });

        it("shows the cover of the first Game before anything is highlighted, and keeps it in the list", async () => {
            const { user } = renderScreens();

            await user.click(within(screen.getByRole("listbox", { name: "Consoles" })).getByText("Switch"));

            expect(coverSource()).toBe("/media/mario.jpg");
        });

        it("never shows the cover of a Game outside the list of the chosen Console", async () => {
            const { user } = renderScreens();

            await user.click(within(screen.getByRole("listbox", { name: "Consoles" })).getByText("PlayStation 1"));
            await user.keyboard("{ArrowDown}{ArrowDown}");

            expect(coverSource()).not.toBe("/media/tetris.jpg");
            expect(coverSource()).not.toBe("/media/mario.jpg");
        });

        it("follows the highlight through every Game of the full list", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));

            expect(coverSource()).toBe("/media/tetris.jpg");

            await user.keyboard("{ArrowDown}");
            expect(coverSource()).toBe("/media/ff7.jpg");

            await user.keyboard("{ArrowDown}");
            expect(coverSource()).toBe("/media/ff9.jpg");

            await user.keyboard("{ArrowDown}");
            expect(coverSource()).toBe("/media/mario.jpg");
        });

        it("shows no SEO description anywhere in the Simulation", async () => {
            const data = collection();
            const withDescription = {
                ...data,
                games: data.games.map((game) => ({ ...game, description: "SEO text" })),
            };
            const { user } = renderScreens({ data: withDescription });

            await user.click(screen.getByRole("option", { name: "Games" }));

            expect(screen.queryByText("SEO text")).toBeNull();
        });

        it("lists every Game by release year from the Games command", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));

            expect(optionNames("Games")).toEqual([
                "Tetris1989",
                "Final Fantasy VII1997",
                "Final Fantasy IX2000",
                "Mario Odyssey2017",
            ]);
        });

        it("explains an empty Console inside the list window, with no cover and no empty list", async () => {
            const data = collection();
            data.games = data.games.filter((game) => game.console !== "Switch");
            const { user } = renderScreens({ data });

            await user.click(within(screen.getByRole("listbox", { name: "Consoles" })).getByText("Switch"));

            expect(document.querySelector(".simulation-list-window")).toHaveTextContent("No games here yet.");
            expect(screen.getByText("No games here yet.").tagName).not.toBe("P");
            expect(coverWindow()).toBeNull();
            expect(screen.queryByRole("listbox", { name: "Switch games" })).toBeNull();
        });

        it("shows the Status of the chosen Game and opens its page through the Threshold", async () => {
            const { props, user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));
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

    describe("Location bar", () => {
        const chooseConsoleGames = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
            await user.click(within(screen.getByRole("listbox", { name: "Consoles" })).getByText(name));
        };

        it("reads Videogames on the Main menu, with no Back button", () => {
            renderScreens();

            expect(locationText()).toBe("Videogames");
            expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
        });

        it("reads Games on the full list and on a Console's list, never the Console's name", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Games" }));
            expect(locationText()).toBe("Games");

            await user.keyboard("{Escape}");
            await chooseConsoleGames(user, "PlayStation 1");
            expect(locationText()).toBe("Games");
            expect(location()).not.toHaveTextContent("PlayStation 1");
        });

        it("reads Status on a Game's Status, never the Game's title, wherever it was opened from", async () => {
            const { user, unmount } = renderScreens();

            await chooseConsoleGames(user, "PlayStation 1");
            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));
            expect(locationText()).toBe("Status");
            expect(location()).not.toHaveTextContent("Final Fantasy VII");
            unmount();

            renderScreens({ entry: { kind: "game", gamePath: "/g/ff7" } });
            expect(locationText()).toBe("Status");
        });

        it("reads Materia and Config", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Materia" }));
            expect(locationText()).toBe("Materia");

            await user.keyboard("{Escape}");
            await user.click(screen.getByRole("option", { name: "Config" }));
            expect(locationText()).toBe("Config");
        });

        it("holds only Back, the title and Sound: no path to follow", async () => {
            const { user } = renderScreens();

            await chooseConsoleGames(user, "PlayStation 1");
            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));

            expect(within(location()).queryAllByRole("link")).toHaveLength(0);
            expect(
                within(location())
                    .getAllByRole("button")
                    .map((button) => button.textContent),
            ).toEqual(["‹ Back", "Sound: on"]);
        });

        it("has a Back button on every screen but the Main menu, that goes back one screen", async () => {
            const { user } = renderScreens();

            await chooseConsoleGames(user, "PlayStation 1");
            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));

            await user.click(screen.getByRole("button", { name: "Back" }));
            expect(screen.getByRole("listbox", { name: "PlayStation 1 games" })).toBeInTheDocument();

            await user.click(screen.getByRole("button", { name: "Back" }));
            expect(screen.getByRole("listbox", { name: "Main menu" })).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
        });

        it("has a Back button on a Game's Status opened from its page", () => {
            renderScreens({ entry: { kind: "game", gamePath: "/g/ff7" } });

            expect(screen.getByRole("button", { name: "Back" })).toHaveTextContent("‹ Back");
        });

        it("keeps the sound control inside the bar, at its right end, on every screen", async () => {
            const { user } = renderScreens();
            const sound = () => within(location()).getByRole("button", { name: /Change sound/ });

            expect(sound()).toBeInTheDocument();

            await user.click(screen.getByRole("option", { name: "Config" }));

            expect(sound()).toBeInTheDocument();
            expect(location().lastElementChild).toBe(sound());
        });

        it("has no footer Cancel button any more", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Config" }));

            expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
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

        it("is also the Back button, for touch, which stops at the Main menu where it is not shown", async () => {
            const { props, user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Config" }));
            await user.click(screen.getByRole("button", { name: "Back" }));

            expect(screen.getByRole("listbox", { name: "Main menu" })).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
            expect(props.onLeave).not.toHaveBeenCalled();
        });

        it("leaves Escape to a handler that already took it, such as the party window's", () => {
            const { props } = renderScreens();
            const event = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
            event.preventDefault();

            act(() => {
                window.dispatchEvent(event);
            });

            expect(props.onLeave).not.toHaveBeenCalled();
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
            expect(screen.queryByLabelText("Game facts")).toBeNull();
            expect(coverSource()).toBe("/media/ff7.jpg");

            await user.keyboard("{ArrowDown}");

            expect(coverSource()).toBe("/media/ff9.jpg");

            await user.click(screen.getByRole("option", { name: "Final Fantasy IX" }));

            expect(screen.getByLabelText("Final Fantasy IX status")).toBeInTheDocument();
        });
    });

    describe("Materia with no Final Fantasy Game", () => {
        it("explains an empty list instead of listing nothing silently", async () => {
            const data = collection();
            data.games = data.games.filter((game) => !game.title.startsWith("Final Fantasy"));
            const { user } = renderScreens({ data });

            await user.click(screen.getByRole("option", { name: "Materia" }));

            expect(document.querySelector(".simulation-list-window")).toHaveTextContent(
                "No Final Fantasy games here yet.",
            );
            expect(screen.getByText("No Final Fantasy games here yet.").tagName).not.toBe("P");
            expect(coverWindow()).toBeNull();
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

        it("writes the Sound Preference from the one Sound switch, and has no Music switch", async () => {
            writeSound("off");
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Config" }));
            const sound = screen.getByRole("switch", { name: "Sound" });

            expect(screen.queryByRole("switch", { name: "Music" })).toBeNull();
            expect(sound).not.toBeChecked();

            await user.click(sound);
            expect(readSound()).toBe("on");
            expect(localStorage.getItem("fabrizioduroni_sound")).toBe("on");
            expect(sound).toBeChecked();

            await user.click(sound);
            expect(readSound()).toBe("off");
            expect(localStorage.getItem("fabrizioduroni_sound")).toBe("off");
            expect(sound).not.toBeChecked();
        });
    });

    describe("Speaker control", () => {
        it("toggles the Sound Preference on and off", async () => {
            writeSound("off");
            const { user } = renderScreens();
            const speaker = () => screen.getByRole("button", { name: /^Sound: .* Change sound$/ });

            expect(speaker()).toHaveTextContent("Sound: off");
            await user.click(speaker());
            expect(speaker()).toHaveTextContent("Sound: on");
            expect(readSound()).toBe("on");
            await user.click(speaker());
            expect(speaker()).toHaveTextContent("Sound: off");
            expect(readSound()).toBe("off");
        });

        it("follows a Sound Preference changed elsewhere", () => {
            writeSound("off");
            renderScreens();

            act(() => writeSound("on"));

            expect(screen.getByRole("button", { name: /Change sound/ })).toHaveTextContent("Sound: on");
        });
    });

    describe("Sound provider", () => {
        const lastEnabled = () => soundProviderEnabled.mock.lastCall?.[0];

        beforeEach(() => {
            soundProviderEnabled.mockClear();
        });

        it("keeps the library's own sounds off at the Sound Preference off", () => {
            writeSound("off");
            renderScreens();

            expect(lastEnabled()).toBe(false);
        });

        it("turns them on at on", () => {
            writeSound("on");
            renderScreens();

            expect(lastEnabled()).toBe(true);
        });

        it("follows a Sound Preference changed while it is open", () => {
            writeSound("off");
            renderScreens();

            act(() => writeSound("on"));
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
