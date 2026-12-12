import { FC, KeyboardEvent } from "react";
import { Cursor } from "matrix-design-system";
import { EntryTerminalSoundAnswer } from "./entry-terminal-sound-answer";

export interface EntryTerminalProps {
    /** The one status or question line under the command, or null. */
    line: string | null;
    /** The panel waits for its Enter: it is one button, with the hint under the command. */
    idle: boolean;
    soundActive: boolean;
    motionEnabled: boolean;
    commandId: string;
    hintId: string;
    handleKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
    handleStart: () => void;
    handleSoundYes: () => void;
    handleSoundNo: () => void;
}

const commandLine = "> load videogames simulation";
const lineRowClassName = "flex flex-wrap items-center gap-x-4 px-3";
const lineClassName = "text-accent font-mono text-lg text-shadow-sm";

export const EntryTerminal: FC<EntryTerminalProps> = ({
    line,
    idle,
    soundActive,
    motionEnabled,
    commandId,
    hintId,
    handleKeyDown,
    handleStart,
    handleSoundYes,
    handleSoundNo,
}) => (
    <div
        role={idle ? undefined : "group"}
        aria-label={idle ? undefined : "load videogames simulation"}
        onKeyDown={handleKeyDown}
        className="glow-border text-primary-text flex w-full flex-col shadow-lg"
    >
        {idle ? (
            <button
                type="button"
                data-prompt="start"
                aria-labelledby={commandId}
                aria-describedby={hintId}
                onClick={handleStart}
                className="focus-visible:outline-accent flex w-full cursor-pointer flex-col gap-1 rounded-xl p-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2"
            >
                <span id={commandId} className={lineClassName}>
                    {commandLine}
                </span>
                <span id={hintId} className="text-primary-text/60 font-mono text-xs">
                    <span className="[@media(hover:none)_and_(pointer:coarse)]:hidden">press enter to continue</span>
                    <span className="hidden [@media(hover:none)_and_(pointer:coarse)]:inline">tap to continue</span>
                    {motionEnabled ? <Cursor /> : <span>_</span>}
                </span>
            </button>
        ) : (
            <span className={`${lineClassName} px-3 pt-3 pb-1`}>{commandLine}</span>
        )}
        <div className={line ? `${lineRowClassName} pb-3` : lineRowClassName}>
            <span aria-live="polite" className={lineClassName}>
                {line}
                {soundActive && (motionEnabled ? <Cursor /> : <span>_</span>)}
            </span>
            {soundActive && <EntryTerminalSoundAnswer onYes={handleSoundYes} onNo={handleSoundNo} />}
        </div>
    </div>
);
