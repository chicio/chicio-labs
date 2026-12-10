"use client";

import { FC } from "react";
import { createPortal } from "react-dom";
import { SimulationScreens } from "./simulation-screens";
import { useSimulationHostStore, type SimulationHostProps } from "./use-simulation-host-store";

export type { SimulationHostProps };

export const SimulationHost: FC<SimulationHostProps> = (props) => {
    const { state, effects } = useSimulationHostStore(props);
    const { closing, name, data, entry } = state;
    const { handleLeave } = effects;

    return createPortal(
        <SimulationScreens name={name} data={data} entry={entry} closing={closing} onLeave={handleLeave} />,
        document.body,
    );
};
