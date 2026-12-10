import { FC } from "react";
import { Button } from "matrix-design-system";

export interface EntryTerminalSoundAnswerProps {
    onYes: () => void;
    onNo: () => void;
}

export const EntryTerminalSoundAnswer: FC<EntryTerminalSoundAnswerProps> = ({ onYes, onNo }) => (
    <span data-prompt="sound" className="flex gap-3">
        <Button className="px-2 py-1" aria-label="Y, play sound and music" onClick={onYes}>
            <span className="text-accent font-mono text-lg text-shadow-sm">[Y]</span>
        </Button>
        <Button className="px-2 py-1" aria-label="n, stay silent" onClick={onNo}>
            <span className="text-accent font-mono text-lg text-shadow-sm">[n]</span>
        </Button>
    </span>
);
