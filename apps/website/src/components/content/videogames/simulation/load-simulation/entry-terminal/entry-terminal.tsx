import { FC, KeyboardEvent } from "react";
import { startQuestion, soundQuestion } from "@/lib/simulation/entry-terminal";
import { EntryTerminalPrompt } from "./entry-terminal-prompt";

export interface EntryTerminalProps {
    caption: string;
    /** What the terminal has printed under its fixed lines. */
    lines: string[];
    startActive: boolean;
    soundActive: boolean;
    /** True while the Simulation loads or is open: the start question's Y then reports it expanded. */
    expanded: boolean;
    motionEnabled: boolean;
    captionId: string;
    handleKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
    handleYes: () => void;
    handleNo: () => void;
}

export const EntryTerminal: FC<EntryTerminalProps> = ({
    caption,
    lines,
    startActive,
    soundActive,
    expanded,
    motionEnabled,
    captionId,
    handleKeyDown,
    handleYes,
    handleNo,
}) => (
    <div
        role="group"
        aria-label="load videogames simulation"
        aria-describedby={captionId}
        onKeyDown={handleKeyDown}
        className="glow-border text-primary-text flex w-full flex-col gap-1 p-3 shadow-lg"
    >
        <span className="text-accent font-mono text-lg text-shadow-sm">{"> load videogames simulation"}</span>
        <span id={captionId} className="text-primary-text/60 font-mono text-xs">
            {caption}
        </span>
        <EntryTerminalPrompt
            name="start"
            question={startQuestion}
            yesLabel="Y, start the simulation"
            noLabel="n, not now"
            active={startActive}
            expanded={expanded}
            motionEnabled={motionEnabled}
            onYes={handleYes}
            onNo={handleNo}
        />
        <div aria-live="polite" className="flex flex-col gap-1">
            {lines.map((line, index) => (
                <span key={`${index}-${line}`} className="text-accent font-mono text-lg text-shadow-sm">
                    {line}
                </span>
            ))}
        </div>
        {soundActive && (
            <EntryTerminalPrompt
                name="sound"
                question={soundQuestion}
                yesLabel="Y, play sound and music"
                noLabel="n, stay silent"
                active
                motionEnabled={motionEnabled}
                onYes={handleYes}
                onNo={handleNo}
            />
        )}
    </div>
);
