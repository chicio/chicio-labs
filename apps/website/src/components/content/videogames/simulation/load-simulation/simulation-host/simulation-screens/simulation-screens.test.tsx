import { act, fireEvent, render, screen, within } from "@testing-library/react";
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
                formats: ["Physical", "Digital"],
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
        gamesPercent: within(card).getByRole("meter", { name: "Games" }).getAttribute("aria-valuenow"),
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

const locationText = () =>
    within(location())
        .getAllByRole("listitem")
        .map((item) => item.textContent)
        .join(" > ");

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

        it("draws the Games bar without any number of its own: the count above it is the only one", () => {
            renderScreens({ data: cardsCollection() });
            const card = within(screen.getByRole("listbox", { name: "Consoles" }))
                .getByText("PlayStation 1")
                .closest(".simulation-console-card") as HTMLElement;

            expect(within(card).getByRole("meter", { name: "Games" }).textContent).toBe("");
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

        it("opens the Console's Items on Enter, from the keyboard", async () => {
            const { user } = renderScreens();

            await user.keyboard("{Enter}");
            await user.keyboard("{ArrowDown}{Enter}");

            expect(screen.getByRole("listbox", { name: "PlayStation 1 items" })).toBeInTheDocument();
        });

        it("opens the Console's Items on a click or tap on its card", async () => {
            const { user } = renderScreens();

            await user.click(consoleOption(/Switch/));

            expect(optionNames("Switch items")).toEqual(["Mario Odyssey2017"]);
        });

        it("has no separate Consoles screen", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Consoles" }));

            expect(screen.queryByLabelText("Selected console")).toBeNull();
            expect(screen.getByRole("listbox", { name: "Main menu" })).toBeInTheDocument();
        });
    });

    describe("Items and Status", () => {
        it("lists the Games of the chosen Console by release year, with the cover of the highlighted one", async () => {
            const { user } = renderScreens();

            await user.click(within(screen.getByRole("listbox", { name: "Consoles" })).getByText("PlayStation 1"));

            expect(optionNames("PlayStation 1 items")).toEqual(["Final Fantasy VII1997", "Final Fantasy IX2000"]);
            expect(coverSource()).toBe("/media/ff7.jpg");

            await user.keyboard("{ArrowDown}");

            expect(coverSource()).toBe("/media/ff9.jpg");
        });

        it("has no facts window, no matter which Game is highlighted", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Items" }));

            expect(screen.queryByLabelText("Game facts")).toBeNull();
            expect(screen.queryByText(/Elorg|Puzzle/)).toBeNull();
        });

        it("shows the cover as a decorative picture, since the list already names the Game", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Items" }));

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

        it("follows the highlight through every Game of the Items command", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Items" }));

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

            await user.click(screen.getByRole("option", { name: "Items" }));

            expect(screen.queryByText("SEO text")).toBeNull();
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

        it("explains an empty Console inside the list window, with no cover and no empty list", async () => {
            const data = collection();
            data.games = data.games.filter((game) => game.console !== "Switch");
            const { user } = renderScreens({ data });

            await user.click(within(screen.getByRole("listbox", { name: "Consoles" })).getByText("Switch"));

            expect(document.querySelector(".simulation-list-window")).toHaveTextContent("No games here yet.");
            expect(screen.getByText("No games here yet.").tagName).not.toBe("P");
            expect(coverWindow()).toBeNull();
            expect(screen.queryByRole("listbox", { name: "Switch items" })).toBeNull();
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

    describe("Location bar", () => {
        const chooseConsoleItems = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
            await user.click(within(screen.getByRole("listbox", { name: "Consoles" })).getByText(name));
        };

        it("reads Videogames on the Main menu, as the current screen, with no Back button", () => {
            renderScreens();

            expect(locationText()).toBe("Videogames");
            expect(within(location()).getByText("Videogames")).toHaveAttribute("aria-current", "page");
            expect(location().querySelector("a")).toBeNull();
            expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
        });

        it("reads Videogames > Items on all the Items", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Items" }));

            expect(locationText()).toBe("Videogames > Items");
        });

        it("reads Videogames > Console on a Console's Items", async () => {
            const { user } = renderScreens();

            await chooseConsoleItems(user, "PlayStation 1");

            expect(locationText()).toBe("Videogames > PlayStation 1");
        });

        it("reads Videogames > Console > Game on a Game's Status", async () => {
            const { user } = renderScreens();

            await chooseConsoleItems(user, "PlayStation 1");
            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));

            expect(locationText()).toBe("Videogames > PlayStation 1 > Final Fantasy VII");
        });

        it("reads Videogames > Materia and Videogames > Config", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Materia" }));
            expect(locationText()).toBe("Videogames > Materia");

            await user.keyboard("{Escape}");
            await user.click(screen.getByRole("option", { name: "Config" }));
            expect(locationText()).toBe("Videogames > Config");
        });

        it("reads Videogames > Game when opened on a Game's Status", () => {
            renderScreens({ entry: { kind: "game", gamePath: "/g/ff7" } });

            expect(locationText()).toBe("Videogames > Final Fantasy VII");
        });

        it("makes every part but the last a link, and the last the current screen", async () => {
            const { user } = renderScreens();

            await chooseConsoleItems(user, "PlayStation 1");
            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));

            expect(
                within(location())
                    .getAllByRole("link", { current: false })
                    .map((link) => link.textContent),
            ).toEqual(["Videogames", "PlayStation 1"]);
            expect(within(location()).getByText("Final Fantasy VII")).toHaveAttribute("aria-current", "page");
        });

        it("returns to the Main menu when Videogames is clicked", async () => {
            const { user } = renderScreens();

            await chooseConsoleItems(user, "PlayStation 1");
            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));
            await user.click(within(location()).getByRole("link", { name: "Videogames" }));

            expect(screen.getByRole("listbox", { name: "Main menu" })).toBeInTheDocument();
            expect(locationText()).toBe("Videogames");
        });

        it("returns to a Console's Items when the Console is clicked in the path", async () => {
            const { user } = renderScreens();

            await chooseConsoleItems(user, "PlayStation 1");
            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));
            await user.click(within(location()).getByRole("link", { name: "PlayStation 1" }));

            expect(screen.getByRole("listbox", { name: "PlayStation 1 items" })).toBeInTheDocument();
            expect(locationText()).toBe("Videogames > PlayStation 1");
        });

        it("puts a separator between two parts, and none before the first or after the last", async () => {
            const { user } = renderScreens();
            const separators = () => location().querySelectorAll('li[aria-hidden="true"]');

            expect(separators()).toHaveLength(0);

            await chooseConsoleItems(user, "PlayStation 1");
            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));

            expect(separators()).toHaveLength(2);
            expect(location().querySelector("ol")?.firstElementChild).not.toBe(separators()[0]);
            expect(location().querySelector("ol")?.lastElementChild).not.toBe(separators()[1]);
            expect(separators()[0]).toHaveTextContent("›");
        });

        it("takes over the click on a part, so the browser does not follow its link", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Config" }));

            expect(fireEvent.click(within(location()).getByRole("link", { name: "Videogames" }))).toBe(false);
        });

        it("activates a part with Enter, and does not follow its link", async () => {
            const { user } = renderScreens();

            await user.click(screen.getByRole("option", { name: "Config" }));
            const link = within(location()).getByRole("link", { name: "Videogames" });
            link.focus();
            await user.keyboard("{Enter}");

            expect(screen.getByRole("listbox", { name: "Main menu" })).toBeInTheDocument();
            expect(window.location.hash).toBe("");
        });

        it("has a Back button on every screen but the Main menu, that goes back one screen", async () => {
            const { user } = renderScreens();

            await chooseConsoleItems(user, "PlayStation 1");
            await user.click(screen.getByRole("option", { name: /Final Fantasy VII1997/ }));

            await user.click(screen.getByRole("button", { name: "Back" }));
            expect(screen.getByRole("listbox", { name: "PlayStation 1 items" })).toBeInTheDocument();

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
