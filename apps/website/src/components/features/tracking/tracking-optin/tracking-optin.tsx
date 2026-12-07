"use client";

import { GoogleAnalytics } from "@next/third-parties/google";
import { useTrackingOptInStore } from "./use-tracking-optin-store";

interface TrackingOptInProps {
    enabled: boolean;
}

export const TrackingOptIn = ({ enabled }: TrackingOptInProps) => {
    const { state } = useTrackingOptInStore(enabled);
    const { collecting } = state;

    if (!collecting) {
        return null;
    }

    return <GoogleAnalytics gaId="G-B992TEM300" />;
};
