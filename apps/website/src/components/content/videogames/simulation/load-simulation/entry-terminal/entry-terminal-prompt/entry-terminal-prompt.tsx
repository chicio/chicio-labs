import { FC } from "react";
import { Button, Cursor } from "matrix-design-system";

export interface EntryTerminalPromptProps {
    /** Which question this is, so the store can find its buttons to move the focus. */
    name: "start" | "sound";
    question: string;
    yesLabel: string;
    noLabel: string;
    /** False once the question is no longer being asked: the buttons stop answering and the cursor goes. */
    active: boolean;
    motionEnabled: boolean;
    /** Set only on the start question, whose Y stays on screen while the Simulation loads and is open. */
    expanded?: boolean;
    onYes: () => void;
    onNo: () => void;
}

export const EntryTerminalPrompt: FC<EntryTerminalPromptProps> = ({
    name,
    question,
    yesLabel,
    noLabel,
    active,
    motionEnabled,
    expanded,
    onYes,
    onNo,
}) => (
    <div data-prompt={name} className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="text-accent font-mono text-lg text-shadow-sm">
            {question}
            {active && (motionEnabled ? <Cursor /> : <span>_</span>)}
        </span>
        <span className="flex gap-3">
            <Button
                className="px-2 py-1"
                aria-label={yesLabel}
                aria-expanded={expanded}
                disabled={!active}
                onClick={onYes}
            >
                <span className="text-accent font-mono text-lg text-shadow-sm">[Y]</span>
            </Button>
            <Button className="px-2 py-1" aria-label={noLabel} disabled={!active} onClick={onNo}>
                <span className="text-accent font-mono text-lg text-shadow-sm">[n]</span>
            </Button>
        </span>
    </div>
);
