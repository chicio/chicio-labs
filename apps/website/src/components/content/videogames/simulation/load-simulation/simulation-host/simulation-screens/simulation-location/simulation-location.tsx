"use client";

import { FC, Fragment } from "react";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
    Button,
    Window,
} from "@bruceblay/materia-ui";
import type { LocationPart } from "@/types/simulation/simulation";
import { useSimulationLocationStore } from "./use-simulation-location-store";

export interface SimulationLocationProps {
    path: LocationPart[];
    soundLabel: string;
    onBack: () => void;
    onNavigate: (depth: number) => void;
    onSoundCycle: () => void;
}

export const SimulationLocation: FC<SimulationLocationProps> = ({
    path,
    soundLabel,
    onBack,
    onNavigate,
    onSoundCycle,
}) => {
    const { effects } = useSimulationLocationStore(onNavigate);
    const { handleNavigate } = effects;
    const lastDepth = path.length - 1;

    return (
        <Window compact className="simulation-location" aria-label="Location">
            {path.length > 1 && (
                <Button size="sm" variant="ghost" className="simulation-back" aria-label="Back" onClick={onBack}>
                    ‹ Back
                </Button>
            )}
            <Breadcrumb className="simulation-path">
                <BreadcrumbList>
                    {path.map((part) => (
                        <Fragment key={part.depth}>
                            {part.depth > 0 && <BreadcrumbSeparator />}
                            <BreadcrumbItem>
                                {part.depth === lastDepth ? (
                                    <BreadcrumbPage>{part.label}</BreadcrumbPage>
                                ) : (
                                    <BreadcrumbLink href="#" onClick={handleNavigate(part.depth)}>
                                        {part.label}
                                    </BreadcrumbLink>
                                )}
                            </BreadcrumbItem>
                        </Fragment>
                    ))}
                </BreadcrumbList>
            </Breadcrumb>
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
};
