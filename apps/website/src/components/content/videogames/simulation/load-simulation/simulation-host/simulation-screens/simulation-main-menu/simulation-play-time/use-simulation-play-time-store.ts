"use client";

import { useEffect, useState } from "react";
import type { StateStore } from "matrix-component-store";
import { formatPlayTime } from "@/lib/simulation/play-time";

interface SimulationPlayTimeState {
    time: string;
}

export const useSimulationPlayTimeStore = (): StateStore<SimulationPlayTimeState> => {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 1000);

        return () => clearInterval(timer);
    }, []);

    return { state: { time: formatPlayTime(now) } };
};
