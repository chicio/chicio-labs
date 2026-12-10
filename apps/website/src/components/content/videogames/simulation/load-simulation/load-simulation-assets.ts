import type { FC } from "react";
import type { SimulationData } from "@/types/simulation/simulation";
import type { SimulationHostProps } from "./simulation-host";

export interface SimulationAssets {
    SimulationHost: FC<SimulationHostProps>;
    data: SimulationData;
}

const dataUrl = "/videogames/simulation.json";

/** Everything the Simulation needs before it can open: its code, with its third-party design system, and its data. */
export const loadSimulationAssets = async (): Promise<SimulationAssets> => {
    const [host, response] = await Promise.all([import("./simulation-host"), fetch(dataUrl)]);

    if (!response.ok) {
        throw new Error(`Simulation data ${response.status}`);
    }

    return { SimulationHost: host.SimulationHost, data: (await response.json()) as SimulationData };
};
