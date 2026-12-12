"use client";

import {
    useEffect,
    useReducer,
    useRef,
    useState,
    useSyncExternalStore,
    type FocusEvent,
    type KeyboardEvent as ReactKeyboardEvent,
    type PointerEvent,
} from "react";
import { oppositeSound, useMotionStore, useSoundStore, writeSound } from "matrix-design-system";
import type { ComponentStore } from "matrix-component-store";
import { collectionStatsOf, type CollectionStats } from "@/lib/content/videogames/collection-stats";
import { consoleCardsOf } from "@/lib/simulation/console-cards";
import { gameByPath } from "@/lib/simulation/games";
import { locationTitleOf } from "@/lib/simulation/location";
import {
    consoleNameOf,
    currentScreenOf,
    initialNavigationState,
    navigationReducer,
    rootScreenOf,
    screenKeyOf,
    sectionOf,
} from "@/lib/simulation/navigation";
import { defaultWindowColorName, isWindowColorName, windowColorVariables } from "@/lib/simulation/window-color";
import { readWindowColor, windowColorChangeEvent, writeWindowColor } from "@/lib/simulation/window-color-preference";
import { revealFocusedOption } from "./reveal-focused-option";
import type {
    ConsoleCardFacts,
    SimulationData,
    SimulationCommand,
    SimulationEntry,
    SimulationGame,
    SimulationScreen,
    SimulationSection,
    WindowColorName,
} from "@/types/simulation/simulation";

export interface SimulationScreensProps {
    name: string;
    data: SimulationData;
    entry: SimulationEntry;
    closing: boolean;
    onLeave: (destination?: string) => void;
}

interface SimulationScreensState {
    rootClassName: string;
    rootStyle: Record<string, string>;
    screen: SimulationScreen;
    screenKey: string;
    section: SimulationSection;
    motionEnabled: boolean;
    title: string;
    canGoBack: boolean;
    cards: ConsoleCardFacts[];
    stats: CollectionStats;
    game: SimulationGame | undefined;
    windowColor: WindowColorName;
    soundOn: boolean;
    soundLabel: string;
}

interface SimulationScreensEffects {
    setScreenEl: (el: HTMLDivElement | null) => void;
    setMenuEl: (el: HTMLDivElement | null) => void;
    handleCommand: (command: SimulationCommand) => void;
    handleEnterContent: () => void;
    handleScreenKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
    handlePointerMove: (event: PointerEvent<HTMLDivElement>) => void;
    handleOptionFocus: (event: FocusEvent<HTMLDivElement>) => void;
    handleConsoleChoose: (value: string | null) => void;
    handleGameChoose: (value: string | null) => void;
    handleOpenPage: (value: string | null) => void;
    handleCancel: () => void;
    handleWindowColorChange: (value: string) => void;
    handleSoundChange: (checked: boolean) => void;
    handleSoundCycle: () => void;
}

const tabStops = '[role="option"][tabindex="0"], [role="radio"][tabindex="0"]';

/** Where a screen's cursor goes: the tab stop of its list or radio group. */
const cursorOf = (el: HTMLElement | null): HTMLElement | null | undefined => el?.querySelector<HTMLElement>(tabStops);

const currentCommand = '[role="option"][aria-selected="true"]';

/**
 * Where the pointer was, in the viewport. A browser repeats the last pointer move once the content under a parked
 * pointer has scrolled, and that repeat must not take the cursor from the keyboard that scrolled it.
 */
type PointerSpot = { x: number; y: number };

/** Where the cursor goes on the Main menu once a jump lands there: the party window, on a card when one is meant. */
type Arrival = { partyIndex: number };

const subscribeWindowColor = (callback: () => void) => {
    window.addEventListener(windowColorChangeEvent, callback);

    return () => window.removeEventListener(windowColorChangeEvent, callback);
};

const getServerWindowColor = (): WindowColorName => defaultWindowColorName;

export const useSimulationScreensStore = ({
    data,
    entry,
    closing,
    onLeave,
}: SimulationScreensProps): ComponentStore<SimulationScreensState, SimulationScreensEffects> => {
    const motionEnabled = useMotionStore();
    const sound = useSoundStore();
    const windowColor = useSyncExternalStore(subscribeWindowColor, readWindowColor, getServerWindowColor);
    const [navigation, dispatch] = useReducer(navigationReducer, entry, initialNavigationState);
    const [destination, setDestination] = useState<string | undefined>(undefined);
    const [screenEl, setScreenEl] = useState<HTMLDivElement | null>(null);
    const [menuEl, setMenuEl] = useState<HTMLDivElement | null>(null);
    const [now] = useState(() => new Date());
    const latest = useRef({ onLeave, destination });
    const arrival = useRef<Arrival | null>(null);
    const pointerFocus = useRef(false);
    const pointer = useRef<PointerSpot | null>(null);
    const pinnedPointer = useRef<PointerSpot | null>(null);
    const screen = currentScreenOf(navigation);
    const cards = consoleCardsOf(data);

    useEffect(() => {
        latest.current = { onLeave, destination };
    }, [onLeave, destination]);

    useEffect(() => {
        if (navigation.leaving) {
            latest.current.onLeave(latest.current.destination);
        }
    }, [navigation.leaving]);

    useEffect(() => {
        if (!screenEl) {
            return;
        }

        const arrived = arrival.current;
        arrival.current = null;

        if (screenEl.dataset.screen !== "main") {
            cursorOf(screenEl)?.focus();
        } else if (arrived) {
            const options = screenEl.querySelectorAll<HTMLElement>('[role="option"]');

            (options[arrived.partyIndex] ?? options[0])?.focus();
        } else {
            menuEl?.querySelector<HTMLElement>(currentCommand)?.focus();
        }
    }, [screenEl, menuEl]);

    useEffect(() => {
        if (closing) {
            return;
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !event.defaultPrevented) {
                event.preventDefault();
                dispatch({ type: "cancel" });
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [closing]);

    const choose = (next: SimulationScreen) => dispatch({ type: "choose", screen: next });

    const handleCommand = (command: SimulationCommand) => {
        if (command === "quit") {
            dispatch({ type: "leave" });

            return;
        }

        const root = rootScreenOf(command);

        if (screenKeyOf(root) === screenKeyOf(screen)) {
            cursorOf(screenEl)?.focus();

            return;
        }

        if (command === "consoles") {
            const cameFrom = consoleNameOf(navigation.stack);

            arrival.current = {
                partyIndex: Math.max(
                    0,
                    cards.findIndex((card) => card.name === cameFrom),
                ),
            };
        }

        dispatch({ type: "jump", screen: root });
    };

    const handleEnterContent = () => cursorOf(screenEl)?.focus();

    const handleScreenKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        if (event.key === "Escape" && screen.kind === "main") {
            event.preventDefault();
            menuEl?.querySelector<HTMLElement>(currentCommand)?.focus();
        }
    };

    const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
        const spot = { x: event.clientX, y: event.clientY };
        const parked = pinnedPointer.current?.x === spot.x && pinnedPointer.current?.y === spot.y;

        pointer.current = spot;

        if (parked) {
            return;
        }

        pinnedPointer.current = null;

        const option = event.target instanceof Element ? event.target.closest<HTMLElement>('[role="option"]') : null;

        if (
            option &&
            event.pointerType !== "touch" &&
            option.getAttribute("aria-disabled") !== "true" &&
            option.ownerDocument.activeElement !== option
        ) {
            pointerFocus.current = true;
            option.focus({ preventScroll: true });
            pointerFocus.current = false;
        }
    };

    const handleOptionFocus = (event: FocusEvent<HTMLDivElement>) => {
        if (!pointerFocus.current && revealFocusedOption(event.target)) {
            pinnedPointer.current = pointer.current;
        }
    };

    const handleConsoleChoose = (value: string | null) => {
        if (value !== null) {
            choose({ kind: "games", consoleName: value });
        }
    };

    const handleGameChoose = (value: string | null) => {
        if (value !== null) {
            choose({ kind: "status", gamePath: value });
        }
    };

    const handleOpenPage = (value: string | null) => {
        if (value !== null) {
            setDestination(value);
            dispatch({ type: "leave" });
        }
    };

    const handleCancel = () => dispatch({ type: "cancel" });

    const handleWindowColorChange = (value: string) => {
        if (isWindowColorName(value)) {
            writeWindowColor(value);
        }
    };

    const handleSoundChange = (checked: boolean) => writeSound(checked ? "on" : "off");

    const handleSoundCycle = () => writeSound(oppositeSound(sound));

    return {
        state: {
            rootClassName: `mako-root simulation-root${motionEnabled ? "" : " simulation-motion-off"}`,
            rootStyle: windowColorVariables(windowColor),
            screen,
            screenKey: `${navigation.stack.length}-${screenKeyOf(screen)}`,
            section: sectionOf(navigation.stack),
            motionEnabled,
            title: locationTitleOf(screen),
            canGoBack: navigation.stack.length > 1,
            cards,
            stats: collectionStatsOf(data.consoles, data.games, now),
            game: screen.kind === "status" ? gameByPath(data.games, screen.gamePath) : undefined,
            windowColor,
            soundOn: sound === "on",
            soundLabel: sound,
        },
        effects: {
            setScreenEl,
            setMenuEl,
            handleCommand,
            handleEnterContent,
            handleScreenKeyDown,
            handlePointerMove,
            handleOptionFocus,
            handleConsoleChoose,
            handleGameChoose,
            handleOpenPage,
            handleCancel,
            handleWindowColorChange,
            handleSoundChange,
            handleSoundCycle,
        },
    };
};
