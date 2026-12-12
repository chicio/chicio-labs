import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CommandPaletteContext } from "../../../state/command-palette/command-palette-context";
import { ToggleSoundItem } from "./toggle-sound-item";

vi.mock("cmdk", () => ({
    Command: Object.assign(({ children }: React.PropsWithChildren) => <div>{children}</div>, {
        Item: ({ children, onSelect, value }: React.PropsWithChildren<{ onSelect?: () => void; value?: string }>) => (
            <button onClick={onSelect} aria-label={value}>
                {children}
            </button>
        ),
    }),
}));

vi.mock("react-icons/md", () => ({
    MdVolumeOff: () => <span data-testid="icon-off" />,
    MdVolumeUp: () => <span data-testid="icon-on" />,
}));

const itemName = "toggle sound music effects";

describe("ToggleSoundItem", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    describe("render", () => {
        it("renders the toggle sound item", () => {
            render(<ToggleSoundItem />);

            expect(screen.getByRole("button")).toHaveTextContent("> Toggle Sound [ON]");
        });

        it.each([
            ["on", "icon-on", "[ON]"],
            ["off", "icon-off", "[OFF]"],
        ])("shows only the icon and the label for the stored preference %s", (preference, testId, label) => {
            localStorage.setItem("fabrizioduroni_sound", preference);
            render(<ToggleSoundItem />);

            expect(screen.getAllByTestId(/^icon-/)).toHaveLength(1);
            expect(screen.getByTestId(testId)).toBeInTheDocument();
            expect(screen.getByText(label)).toBeInTheDocument();
        });

        it("shows [ON] when nothing has been chosen", () => {
            render(<ToggleSoundItem />);

            expect(screen.getByText("[ON]")).toBeInTheDocument();
        });
    });

    describe("interaction", () => {
        it("toggles on, off, on and stores each preference", async () => {
            render(<ToggleSoundItem />);
            const item = screen.getByRole("button", { name: itemName });

            await userEvent.click(item);
            expect(screen.getByText("[OFF]")).toBeInTheDocument();
            expect(screen.getByTestId("icon-off")).toBeInTheDocument();
            expect(localStorage.getItem("fabrizioduroni_sound")).toBe("off");

            await userEvent.click(item);
            expect(screen.getByText("[ON]")).toBeInTheDocument();
            expect(screen.getByTestId("icon-on")).toBeInTheDocument();
            expect(localStorage.getItem("fabrizioduroni_sound")).toBe("on");
        });

        it("calls onTrack when the item is selected", async () => {
            const onTrack = vi.fn();
            render(<ToggleSoundItem onTrack={onTrack} />);

            await userEvent.click(screen.getByRole("button", { name: itemName }));

            expect(onTrack).toHaveBeenCalledOnce();
        });

        it("keeps the palette open when selected", async () => {
            const close = vi.fn();
            render(
                <CommandPaletteContext.Provider value={close}>
                    <ToggleSoundItem />
                </CommandPaletteContext.Provider>,
            );

            await userEvent.click(screen.getByRole("button", { name: itemName }));

            expect(close).not.toHaveBeenCalled();
        });

        it("does not require onTrack", async () => {
            render(<ToggleSoundItem />);

            await userEvent.click(screen.getByRole("button", { name: itemName }));

            expect(screen.getByText("[OFF]")).toBeInTheDocument();
        });
    });
});
