import { FC, KeyboardEvent } from "react";
import { Button, Cursor, TerminalLine } from "matrix-design-system";
import type { ThresholdSoundAnswer } from "@/lib/threshold/sound-prompt";

export interface ThresholdSoundPromptProps {
    name: string;
    command: string;
    setDialogEl: (el: HTMLDivElement | null) => void;
    handleKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
    handleAnswer: (answer: ThresholdSoundAnswer) => () => void;
}

export const ThresholdSoundPrompt: FC<ThresholdSoundPromptProps> = ({
    name,
    command,
    setDialogEl,
    handleKeyDown,
    handleAnswer,
}) => (
    <div
        ref={setDialogEl}
        role="dialog"
        aria-modal="true"
        aria-label={`Load ${name}`}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className="absolute inset-0 flex items-center justify-center p-4 outline-none"
    >
        <div className="border-accent-alpha-40 bg-general-background w-full max-w-md rounded-xl border border-solid p-4 shadow-lg">
            <TerminalLine size="md">
                {"> "}
                {command}
            </TerminalLine>
            <TerminalLine size="md">
                sound? [Y/n]
                <Cursor />
            </TerminalLine>
            <div className="mt-2 flex gap-3">
                <Button onClick={handleAnswer("effects-and-music")} aria-label="Y, play sound and music">
                    <span className="text-accent font-mono text-lg text-shadow-sm">[Y]</span>
                </Button>
                <Button onClick={handleAnswer("off")} aria-label="n, stay silent">
                    <span className="text-accent font-mono text-lg text-shadow-sm">[n]</span>
                </Button>
            </div>
        </div>
    </div>
);
