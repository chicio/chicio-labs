"use client";

import { FC } from "react";
import { Button, Window } from "@bruceblay/materia-ui";

export interface SimulationLocationProps {
    title: string;
    canGoBack: boolean;
    soundLabel: string;
    onBack: () => void;
    onSoundCycle: () => void;
}

export const SimulationLocation: FC<SimulationLocationProps> = ({
    title,
    canGoBack,
    soundLabel,
    onBack,
    onSoundCycle,
}) => (
    <Window compact className="simulation-location" aria-label="Location">
        {canGoBack && (
            <Button size="sm" variant="ghost" className="simulation-back" aria-label="Back" onClick={onBack}>
                ‹ Back
            </Button>
        )}
        <span className="simulation-title">{title}</span>
        <Button
            size="sm"
            variant="ghost"
            className="simulation-sound"
            aria-label={`Sound: ${soundLabel}. Change sound`}
            onClick={onSoundCycle}
        >
            Sound: {soundLabel}
        </Button>
    </Window>
);
