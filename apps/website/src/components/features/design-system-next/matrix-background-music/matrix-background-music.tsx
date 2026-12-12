"use client";

import { FC } from "react";
import { useMatrixBackgroundMusicStore } from "./use-matrix-background-music-store";

/**
 * The design system's Matrix Background Music, bound to this site's files. Rendered once, in the root layout, so a
 * client-side navigation never restarts it; it draws nothing.
 */
export const MatrixBackgroundMusic: FC = () => {
    useMatrixBackgroundMusicStore();

    return null;
};
