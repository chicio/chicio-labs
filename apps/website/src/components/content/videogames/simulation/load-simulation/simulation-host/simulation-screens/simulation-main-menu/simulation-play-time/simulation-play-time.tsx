"use client";

import { FC } from "react";
import { Window } from "@bruceblay/materia-ui";
import { useSimulationPlayTimeStore } from "./use-simulation-play-time-store";

export const SimulationPlayTime: FC = () => {
    const { state } = useSimulationPlayTimeStore();
    const { time } = state;

    return (
        <Window compact role="timer" aria-label="Time">
            <span className="mako-label">Time</span> <span className="mako-num">{time}</span>
        </Window>
    );
};
