import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@/test-utils";
import { act, fireEvent, waitFor } from "@testing-library/react";
import { MatrixRainControlPanel } from "./matrix-rain-control-panel";
import { RAIN_STEP_RATE_MAX } from "./use-matrix-rain-control-panel-store";
import { closeEasterEgg, getEasterEggOverlaySlug } from "@/lib/easter-eggs/easter-egg-overlay-state";
import { trackWith } from "@/lib/tracking/tracking";
import { tracking } from "@/types/configuration/tracking";
import { readMatrixSettings, readRainSound } from "matrix-design-system";

vi.mock("framer-motion", () => ({
    AnimatePresence: ({ children }: React.PropsWithChildren) => <>{children}</>,
    motion: {
        div: ({
            children,
            initial: _i,
            animate: _a,
            exit: _e,
            transition: _t,
            ...props
        }: React.HTMLAttributes<HTMLDivElement> & {
            initial?: unknown;
            animate?: unknown;
            exit?: unknown;
            transition?: unknown;
        }) => <div {...props}>{children}</div>,
    },
}));

vi.mock("matrix-design-system", async (importOriginal) => ({
    ...(await importOriginal<typeof import("matrix-design-system")>()),
    ControlSlider: ({ label, onChange }: { label: string; onChange: (v: number) => void }) => (
        <input data-testid={`slider-${label}`} type="range" onChange={(e) => onChange(Number(e.target.value))} />
    ),
    Switch: ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
        <input type="checkbox" aria-label={label} checked={checked} onChange={(e) => onChange(e.target.checked)} />
    ),
    Button: ({
        children,
        onClick,
        ...props
    }: React.PropsWithChildren<React.ButtonHTMLAttributes<HTMLButtonElement>>) => (
        <button onClick={onClick} {...props}>
            {children}
        </button>
    ),
}));
vi.mock("@/lib/tracking/tracking", () => ({ trackWith: vi.fn() }));

// act() so the open state and the effect that registers the Escape listener both flush before
// the test interacts. Without it findByText can resolve on a committed render whose passive
// effects have not run, and a keyDown lands with no listener attached.
const openPanel = () =>
    act(() => {
        window.dispatchEvent(new Event("matrix-rain-panel-open"));
    });

describe("MatrixRainControlPanel", () => {
    beforeEach(() => {
        closeEasterEgg();
        localStorage.clear();
    });

    describe("closed by default", () => {
        it("renders nothing before the panel is opened", () => {
            const { container } = render(<MatrixRainControlPanel />);
            expect(container.firstChild).toBeNull();
        });
    });

    describe("when opened via the custom event", () => {
        it("shows the Matrix Rain Settings heading", async () => {
            render(<MatrixRainControlPanel />);
            openPanel();
            expect(await screen.findByText(/Matrix Rain Settings/)).toBeInTheDocument();
        });

        it("shows a close button", async () => {
            render(<MatrixRainControlPanel />);
            openPanel();
            expect(await screen.findByRole("button", { name: "Close panel" })).toBeInTheDocument();
        });

        it("shows the preset buttons", async () => {
            render(<MatrixRainControlPanel />);
            openPanel();
            expect(await screen.findByRole("button", { name: "Classic" })).toBeInTheDocument();
        });
    });

    describe("close behaviour", () => {
        it("closes when the close button is clicked", async () => {
            render(<MatrixRainControlPanel />);
            openPanel();
            const closeButton = await screen.findByRole("button", { name: "Close panel" });
            fireEvent.click(closeButton);
            expect(screen.queryByText(/Matrix Rain Settings/)).toBeNull();
        });

        it("closes on Escape key", async () => {
            render(<MatrixRainControlPanel />);
            openPanel();
            await screen.findByText(/Matrix Rain Settings/);
            fireEvent.keyDown(window, { key: "Escape" });
            await waitFor(() => expect(screen.queryByText(/Matrix Rain Settings/)).toBeNull());
        });
    });

    describe("dodge-this easter egg", () => {
        it("opens the dodge-this egg once the rain speed slider hits its maximum", async () => {
            render(<MatrixRainControlPanel />);
            openPanel();
            const slider = await screen.findByTestId("slider-Speed (Hz)");
            fireEvent.change(slider, { target: { value: String(RAIN_STEP_RATE_MAX) } });
            expect(getEasterEggOverlaySlug()).toBe("dodge-this");
        });

        it("does not open the egg below the maximum", async () => {
            render(<MatrixRainControlPanel />);
            openPanel();
            const slider = await screen.findByTestId("slider-Speed (Hz)");
            fireEvent.change(slider, { target: { value: String(RAIN_STEP_RATE_MAX - 10) } });
            expect(getEasterEggOverlaySlug()).toBeNull();
        });

        it("fires only once per session even after multiple nudges at max", async () => {
            render(<MatrixRainControlPanel />);
            openPanel();
            const slider = await screen.findByTestId("slider-Speed (Hz)");
            fireEvent.change(slider, { target: { value: String(RAIN_STEP_RATE_MAX) } });
            expect(getEasterEggOverlaySlug()).toBe("dodge-this");

            closeEasterEgg();
            fireEvent.change(slider, { target: { value: String(RAIN_STEP_RATE_MAX) } });
            expect(getEasterEggOverlaySlug()).toBeNull();
        });
    });

    describe("rain sound", () => {
        beforeEach(() => {
            vi.mocked(trackWith).mockClear();
        });

        it("offers a Rain sound (experimental) switch that is off by default", async () => {
            render(<MatrixRainControlPanel />);
            openPanel();

            expect(await screen.findByText("Rain sound (experimental)")).toBeInTheDocument();
            expect(screen.getByRole("checkbox", { name: "Toggle rain sound" })).not.toBeChecked();
        });

        it("turns on and off, persisting each choice", async () => {
            render(<MatrixRainControlPanel />);
            openPanel();
            const rainSound = await screen.findByRole("checkbox", { name: "Toggle rain sound" });

            fireEvent.click(rainSound);
            expect(rainSound).toBeChecked();
            expect(readRainSound()).toBe(true);

            fireEvent.click(rainSound);
            expect(rainSound).not.toBeChecked();
            expect(readRainSound()).toBe(false);
        });

        it("shows the switch on when it was already on", async () => {
            localStorage.setItem("fabrizioduroni_rain-sound", "on");
            render(<MatrixRainControlPanel />);
            openPanel();

            expect(await screen.findByRole("checkbox", { name: "Toggle rain sound" })).toBeChecked();
        });

        it("tracks each press of the switch", async () => {
            render(<MatrixRainControlPanel />);
            openPanel();

            fireEvent.click(await screen.findByRole("checkbox", { name: "Toggle rain sound" }));

            expect(trackWith).toHaveBeenCalledExactlyOnceWith({
                category: tracking.category.command_palette,
                label: tracking.label.body,
                action: tracking.action.command_palette_toggle_rain_sound,
            });
            expect(tracking.action.command_palette_toggle_rain_sound).toBe("command_palette_toggle_rain_sound");
        });

        it("leaves the Matrix Rain settings, and so the preset highlight, untouched", async () => {
            render(<MatrixRainControlPanel />);
            openPanel();
            fireEvent.click(await screen.findByRole("button", { name: "Classic" }));
            const before = JSON.stringify(readMatrixSettings());

            fireEvent.click(screen.getByRole("checkbox", { name: "Toggle rain sound" }));

            expect(JSON.stringify(readMatrixSettings())).toBe(before);
            expect(screen.getByRole("button", { name: "Classic" })).toHaveClass("border-accent");
        });

        it("stays off, without throwing, when storage refuses the write", async () => {
            render(<MatrixRainControlPanel />);
            openPanel();
            const rainSound = await screen.findByRole("checkbox", { name: "Toggle rain sound" });
            const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
                throw new Error("blocked");
            });

            expect(() => fireEvent.click(rainSound)).not.toThrow();
            expect(rainSound).not.toBeChecked();

            setItem.mockRestore();
        });
    });
});
