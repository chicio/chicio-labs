import { FC } from "react";
import { RadioGroup, RadioGroupItem, Switch, Window } from "@bruceblay/materia-ui";
import { windowColors } from "@/lib/simulation/window-color";
import type { WindowColorName } from "@/types/simulation/simulation";

export interface SimulationConfigProps {
    windowColor: WindowColorName;
    soundOn: boolean;
    musicOn: boolean;
    onWindowColorChange: (value: string) => void;
    onSoundChange: (checked: boolean) => void;
    onMusicChange: (checked: boolean) => void;
}

export const SimulationConfig: FC<SimulationConfigProps> = ({
    windowColor,
    soundOn,
    musicOn,
    onWindowColorChange,
    onSoundChange,
    onMusicChange,
}) => (
    <div className="simulation-screen simulation-scroll">
        <Window badge compact>
            Config
        </Window>
        <Window className="simulation-list-window simulation-config">
            <div className="simulation-options">
                <span className="mako-label">Window Color</span>
                <RadioGroup value={windowColor} onValueChange={onWindowColorChange} aria-label="Window Color">
                    {windowColors.map((color) => (
                        <RadioGroupItem key={color.name} value={color.name}>
                            {color.label}
                        </RadioGroupItem>
                    ))}
                </RadioGroup>
                <span className="mako-label">Sound</span>
                <Switch
                    aria-label="Sound"
                    offLabel="Off"
                    onLabel="On"
                    checked={soundOn}
                    onCheckedChange={onSoundChange}
                />
                <span className="mako-label">Music</span>
                <Switch
                    aria-label="Music"
                    offLabel="Off"
                    onLabel="On"
                    checked={musicOn}
                    onCheckedChange={onMusicChange}
                />
            </div>
        </Window>
    </div>
);
