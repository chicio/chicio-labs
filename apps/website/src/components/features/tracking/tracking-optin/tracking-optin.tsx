"use client";

import { GoogleAnalytics } from "@next/third-parties/google";

interface TrackingOptInProps {
    enabled: boolean;
}

export const TrackingOptIn = ({ enabled }: TrackingOptInProps) => {
    if (!enabled) {
        return null;
    }

    return <GoogleAnalytics gaId="G-B992TEM300" />;
};
