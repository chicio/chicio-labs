import { useSyncExternalStore } from "react";
import { isMatrixRainPaused, subscribeMatrixRainPause } from "./matrix-rain-pause";

const getServerSnapshot = () => false;

/** True while at least one request to pause the Matrix Rain is unreleased. */
export const useMatrixRainPauseStore = (): boolean =>
    useSyncExternalStore(subscribeMatrixRainPause, isMatrixRainPaused, getServerSnapshot);
