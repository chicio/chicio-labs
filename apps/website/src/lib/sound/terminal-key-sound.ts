import type { TerminalSound } from "matrix-design-system";

interface TerminalKeyEvent {
    key: string;
    ctrlKey: boolean;
    metaKey: boolean;
}

const isPrintable = (key: string): boolean => Array.from(key).length === 1;

/**
 * Which of the Terminal's sounds a keystroke in the prompt makes, if any: a click for a printable character and for
 * Backspace, the Enter sound for Enter. Arrow keys, Escape, modifier-only keys and shortcuts (Ctrl or Cmd held) are
 * silent. Tab is not decided here: it clicks only when it completes something.
 */
export const terminalSoundForKey = ({ key, ctrlKey, metaKey }: TerminalKeyEvent): TerminalSound | null => {
    if (key === "Enter") {
        return "enter";
    }

    if (key === "Backspace") {
        return "key";
    }

    if (isPrintable(key) && !ctrlKey && !metaKey) {
        return "key";
    }

    return null;
};
