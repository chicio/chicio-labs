import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect } from "react";
import { CommandPalette } from "../command-palette";
import { CommandPaletteGroup } from "../command-palette-group";
import { openCommandPalette } from "../../../state/command-palette/command-palette-events";
import { ToggleSoundItem } from ".";

const meta: Meta<typeof ToggleSoundItem> = {
    title: "Organism/Command Palette/Toggle Sound Item",
    component: ToggleSoundItem,
};

export default meta;

type Story = StoryObj<typeof ToggleSoundItem>;

const InPaletteStory = () => {
    useEffect(() => {
        openCommandPalette();
    }, []);

    return (
        <div className="min-h-96">
            <CommandPalette>
                <CommandPaletteGroup label="Actions">
                    <ToggleSoundItem />
                </CommandPaletteGroup>
            </CommandPalette>
        </div>
    );
};

export const InPalette: Story = { render: () => <InPaletteStory /> };
