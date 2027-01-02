import { useEffect, useRef, useState, type MouseEvent, type FocusEvent } from "react";
import { render } from "./render";
import type { ComponentStore } from "matrix-component-store";
import { owners } from "./owners";

type ItemEvent = MouseEvent<HTMLButtonElement> | FocusEvent<HTMLButtonElement>;
type State = { open: boolean; selected: number; active: number; message: string };
type Effects = {
    canvas: React.RefObject<HTMLCanvasElement | null>;
    toggle: () => void;
    preview: (e: ItemEvent) => void;
    leave: () => void;
    select: (e: ItemEvent) => void;
    reset: () => void;
};
export function useReactorStore(): ComponentStore<State, Effects> {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [selected, setSelected] = useState(-1);
    const [highlight, setHighlight] = useState(-1);
    const [open, setOpen] = useState(false);
    const [message, setMessage] = useState("");
    const [view, setView] = useState<Awaited<ReturnType<typeof render>> | null>(null);
    const active = highlight >= 0 ? highlight : selected;
    const leave = () => setHighlight(-1);
    const reset = () => {
        setSelected(-1);
        leave();
    };
    useEffect(() => {
        let closed = false;
        let dispose: (() => void) | undefined;
        const start = render(canvas.current!, setHighlight, setSelected, setMessage);
        start
            .then((instance) => {
                if (closed) {
                    instance.dispose();
                } else {
                    dispose = instance.dispose;
                    setView(instance);
                }
            })
            .catch(() => {
                if (!closed) {
                    setMessage("3D unavailable · Use the owner list");
                    setOpen(true);
                }
            });
        function key(e: KeyboardEvent) {
            if (e.key === "Escape") {
                setOpen(false);
                setSelected(-1);
                setHighlight(-1);
            }
        }
        window.addEventListener("keydown", key);
        return () => {
            closed = true;
            dispose?.();
            window.removeEventListener("keydown", key);
        };
    }, []);
    useEffect(() => {
        view?.update(selected, active);
    }, [selected, active, view]);
    const index = (e: ItemEvent) => owners.findIndex((o) => o.name === e.currentTarget.value);
    const preview = (e: ItemEvent) => setHighlight(index(e));
    const select = (e: ItemEvent) => {
        setSelected(index(e));
        leave();
        setOpen(false);
    };
    const toggle = () => {
        leave();
        setOpen(!open);
    };
    return { state: { open, selected, active, message }, effects: { canvas, toggle, preview, leave, select, reset } };
}
