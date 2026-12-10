"use client";

import { FC } from "react";
import { createPortal } from "react-dom";
import { Threshold } from "@/components/features/simulation/threshold";
import { SimulationScreens } from "./simulation-screens";
import { useSimulationHostStore, type SimulationHostProps } from "./use-simulation-host-store";

export type { SimulationHostProps };

const noop = () => {};

export const SimulationHost: FC<SimulationHostProps> = (props) => {
    const { state, effects } = useSimulationHostStore(props);
    const { view, name, data, entry, askSound, soundOn, swirlSoundUrl } = state;
    const { handleSoundAnswer, handleInComplete, handleOutComplete, handleAbort, handleLeave } = effects;

    return createPortal(
        <>
            {view === "in" && (
                <Threshold
                    direction="in"
                    name={name}
                    askSound={askSound}
                    soundOn={soundOn}
                    swirlSoundUrl={swirlSoundUrl}
                    onSoundAnswer={handleSoundAnswer}
                    onComplete={handleInComplete}
                    onAbort={handleAbort}
                />
            )}
            {(view === "open" || view === "closing") && data && (
                <SimulationScreens
                    name={name}
                    data={data}
                    entry={entry}
                    closing={view === "closing"}
                    onLeave={handleLeave}
                />
            )}
            {view === "out" && (
                <Threshold
                    direction="out"
                    name={name}
                    askSound={false}
                    soundOn={soundOn}
                    swirlSoundUrl={swirlSoundUrl}
                    onSoundAnswer={noop}
                    onComplete={handleOutComplete}
                    onAbort={noop}
                />
            )}
        </>,
        document.body,
    );
};
