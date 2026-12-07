"use client";

import { useSyncExternalStore } from "react";
import type { StateStore } from "matrix-component-store";
import { isProductionHost } from "@/lib/tracking/production-host";

interface TrackingOptInState {
    collecting: boolean;
}

const subscribe = () => () => {};

const getHostName = () => window.location.hostname;

const getServerHostName = () => "";

export const useTrackingOptInStore = (enabled: boolean): StateStore<TrackingOptInState> => {
    const hostName = useSyncExternalStore(subscribe, getHostName, getServerHostName);

    return { state: { collecting: enabled && isProductionHost(hostName) } };
};
