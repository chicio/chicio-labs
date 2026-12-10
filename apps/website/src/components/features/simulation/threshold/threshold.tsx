"use client";

import { FC } from "react";
import { Matrix2DCanvas } from "matrix-design-system";
import { ThresholdSoundPrompt } from "./threshold-sound-prompt";
import { useThresholdStore, type ThresholdProps } from "./use-threshold-store";

export type { ThresholdProps };

export const Threshold: FC<ThresholdProps> = (props) => {
    const { state, effects } = useThresholdStore(props);
    const { prompting, mode, command, frozen, stageStyle, announcement } = state;
    const { setRainCanvas, setSwirlCanvas, setDialogEl, handleKeyDown, handleAnswer } = effects;
    const { name } = props;

    return (
        <div className="fixed inset-0 z-[60]">
            <div aria-hidden="true" className="absolute inset-0 bg-black" style={stageStyle}>
                {mode === "swirl" && !prompting && (
                    <>
                        <div className="absolute inset-0">
                            <Matrix2DCanvas fontSize={16} density={0.95} paused={frozen} onCanvas={setRainCanvas} />
                        </div>
                        <canvas
                            ref={setSwirlCanvas}
                            className={`absolute inset-0 block h-full w-full ${frozen ? "" : "invisible"}`}
                        />
                    </>
                )}
            </div>
            {prompting && (
                <ThresholdSoundPrompt
                    name={name}
                    command={command}
                    setDialogEl={setDialogEl}
                    handleKeyDown={handleKeyDown}
                    handleAnswer={handleAnswer}
                />
            )}
            <span role="status" aria-live="polite" className="sr-only">
                {announcement}
            </span>
        </div>
    );
};
