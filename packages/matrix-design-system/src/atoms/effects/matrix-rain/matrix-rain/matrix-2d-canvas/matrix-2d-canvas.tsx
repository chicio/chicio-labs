"use client";

import React, { memo } from "react";
import { useMatrix2dCanvasStore } from "./use-matrix-2d-canvas-store";

export interface Matrix2DCanvasProps {
    fontSize: number;
    density: number;
    paused: boolean;
    /** Receives the canvas element once mounted and null on unmount, so a host can sample what it draws. */
    onCanvas?: (canvas: HTMLCanvasElement | null) => void;
}

const Matrix2DCanvasRenderer: React.FC<Matrix2DCanvasProps> = ({ fontSize, density, paused, onCanvas }) => {
    const { effects } = useMatrix2dCanvasStore(fontSize, density, paused, onCanvas);
    const { setCanvasEl } = effects;

    return <canvas className="pointer-events-none absolute top-0 left-0 block h-full w-full" ref={setCanvasEl} />;
};

export const Matrix2DCanvas = memo(Matrix2DCanvasRenderer);
