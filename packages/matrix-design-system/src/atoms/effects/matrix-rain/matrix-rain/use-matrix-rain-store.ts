"use client";

import { useState } from "react";
import { useMatrixRainActivity } from "./use-matrix-rain-activity";
import { MATRIX_2D_FRAME_RATE } from "./matrix-2d-canvas/matrix-2d-frame-rate";
import { useRainSound } from "../../../../hooks/use-rain-sound";
import { useWebGpuSupported } from "../../../../hooks/use-webgpu-supported";
import { useMatrixSettingsStore } from "../../../../hooks/use-matrix-settings-store";
import { settingsToProps } from "../../../../state/matrix-rain/matrix-settings";
import type { ComponentStore } from "matrix-component-store";

type MatrixRainState = {
    paused: boolean;
    showWebGpu: boolean;
    showFallback: boolean;
    settings: ReturnType<typeof useMatrixSettingsStore>;
    rain: ReturnType<typeof settingsToProps>["rain"];
    bloom: ReturnType<typeof settingsToProps>["bloom"];
    crt: ReturnType<typeof settingsToProps>["crt"];
};

type MatrixRainEffects = {
    setContainerEl: (el: HTMLDivElement | null) => void;
    onWebGpuError: () => void;
};

export const useMatrixRainStore = (): ComponentStore<MatrixRainState, MatrixRainEffects> => {
    const [containerEl, setContainerEl] = useState<HTMLDivElement | null>(null);
    const [webGpuFailed, setWebGpuFailed] = useState(false);
    const webGpuSupported = useWebGpuSupported();
    const settings = useMatrixSettingsStore();
    const { rain, bloom, crt } = settingsToProps(settings);

    const paused = useMatrixRainActivity(containerEl);

    const showWebGpu = webGpuSupported === true && !webGpuFailed;
    const showFallback = webGpuSupported === false || webGpuFailed;

    useRainSound({
        falling: !paused && (showWebGpu || showFallback),
        stepRate: showFallback ? MATRIX_2D_FRAME_RATE : settings.rain.stepRate,
        density: settings.rain.density,
        fontSize: settings.rain.fontSize,
        element: containerEl,
    });

    const onWebGpuError = () => setWebGpuFailed(true);

    return {
        state: {
            paused,
            showWebGpu,
            showFallback,
            settings,
            rain,
            bloom,
            crt,
        },
        effects: {
            setContainerEl,
            onWebGpuError,
        },
    };
};
