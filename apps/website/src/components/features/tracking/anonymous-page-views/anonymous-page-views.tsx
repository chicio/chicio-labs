"use client";

import { FC } from "react";
import { useAnonymousPageViewsStore } from "./use-anonymous-page-views-store";

/**
 * Renders nothing. It reports the Anonymous Page Views, those of the visitors Google Analytics does not
 * count because they have not accepted cookies.
 */
export const AnonymousPageViews: FC = () => {
    useAnonymousPageViewsStore();

    return null;
};
