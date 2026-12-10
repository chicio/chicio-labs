"use client";

import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { nextSoundLevel, useMotionStore, useSoundStore, writeSound, type SoundLevel } from "matrix-design-system";
import type { ComponentStore } from "matrix-component-store";
import { collectionStatsOf, type CollectionStats } from "@/lib/content/videogames/collection-stats";
import { consoleCardsOf } from "@/lib/simulation/console-cards";
import { gameByPath } from "@/lib/simulation/items";
import { locationOf } from "@/lib/simulation/location";
import { currentScreenOf, initialNavigationState, navigationReducer } from "@/lib/simulation/navigation";
import { defaultWindowColorName, isWindowColorName, windowColorVariables } from "@/lib/simulation/window-color";
import { readWindowColor, windowColorChangeEvent, writeWindowColor } from "@/lib/simulation/window-color-preference";
import type {
    ConsoleCardFacts,
    LocationPart,
    SimulationData,
    SimulationEntry,
    SimulationGame,
    SimulationScreen,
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
    path: LocationPart[];
    cards: ConsoleCardFacts[];
    stats: CollectionStats;
    game: SimulationGame | undefined;
    windowColor: WindowColorName;
    soundOn: boolean;
    musicOn: boolean;
    soundLabel: string;
}

interface SimulationScreensEffects {
    setScreenEl: (el: HTMLDivElement | null) => void;
    handleMainCommand: (value: string | null) => void;
    handleConsoleChoose: (value: string | null) => void;
    handleGameChoose: (value: string | null) => void;
    handleOpenPage: (value: string | null) => void;
    handleCancel: () => void;
    handleBackTo: (depth: number) => void;
    handleWindowColorChange: (value: string) => void;
    handleSoundChange: (checked: boolean) => void;
    handleMusicChange: (checked: boolean) => void;
    handleSoundCycle: () => void;
}

const soundLabels: Record<SoundLevel, string> = {
    off: "off",
    effects: "effects",
    "effects-and-music": "music",
};

const focusTargets = '[role="option"][tabindex="0"], [role="radio"][tabindex="0"], button:not(:disabled)';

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
    const soundLevel = useSoundStore();
    const windowColor = useSyncExternalStore(subscribeWindowColor, readWindowColor, getServerWindowColor);
    const [navigation, dispatch] = useReducer(navigationReducer, entry, initialNavigationState);
    const [destination, setDestination] = useState<string | undefined>(undefined);
    const [screenEl, setScreenEl] = useState<HTMLDivElement | null>(null);
    const [now] = useState(() => new Date());
    const latest = useRef({ onLeave, destination });
    const screen = currentScreenOf(navigation);

    useEffect(() => {
        latest.current = { onLeave, destination };
    }, [onLeave, destination]);

    useEffect(() => {
        if (navigation.leaving) {
            latest.current.onLeave(latest.current.destination);
        }
    }, [navigation.leaving]);

    useEffect(() => {
        screenEl?.querySelector<HTMLElement>(focusTargets)?.focus();
    }, [screenEl]);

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

    const handleMainCommand = (value: string | null) => {
        switch (value) {
            case "items":
                return choose({ kind: "items" });
            case "materia":
                return choose({ kind: "materia" });
            case "config":
                return choose({ kind: "config" });
            case "quit":
                return dispatch({ type: "leave" });
        }
    };

    const handleConsoleChoose = (value: string | null) => {
        if (value !== null) {
            choose({ kind: "items", consoleName: value });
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

    const handleBackTo = (depth: number) => dispatch({ type: "backTo", depth });

    const handleWindowColorChange = (value: string) => {
        if (isWindowColorName(value)) {
            writeWindowColor(value);
        }
    };

    const handleSoundChange = (checked: boolean) => writeSound(checked ? "effects" : "off");

    const handleMusicChange = (checked: boolean) => writeSound(checked ? "effects-and-music" : "effects");

    const handleSoundCycle = () => writeSound(nextSoundLevel(soundLevel));

    return {
        state: {
            rootClassName: `mako-root simulation-root${motionEnabled ? "" : " simulation-motion-off"}`,
            rootStyle: windowColorVariables(windowColor),
            screen,
            path: locationOf(navigation.stack, data.games),
            cards: consoleCardsOf(data),
            stats: collectionStatsOf(data.consoles, data.games, now),
            game: screen.kind === "status" ? gameByPath(data.games, screen.gamePath) : undefined,
            windowColor,
            soundOn: soundLevel !== "off",
            musicOn: soundLevel === "effects-and-music",
            soundLabel: soundLabels[soundLevel],
        },
        effects: {
            setScreenEl,
            handleMainCommand,
            handleConsoleChoose,
            handleGameChoose,
            handleOpenPage,
            handleCancel,
            handleBackTo,
            handleWindowColorChange,
            handleSoundChange,
            handleMusicChange,
            handleSoundCycle,
        },
    };
};
