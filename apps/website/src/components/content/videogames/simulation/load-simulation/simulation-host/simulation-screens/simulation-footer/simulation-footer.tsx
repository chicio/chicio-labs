import { FC } from "react";
import { Button } from "@bruceblay/materia-ui";

export interface SimulationFooterProps {
    soundLabel: string;
    onCancel: () => void;
    onSoundCycle: () => void;
}

export const SimulationFooter: FC<SimulationFooterProps> = ({ soundLabel, onCancel, onSoundCycle }) => (
    <div className="simulation-footer">
        <Button size="sm" className="simulation-cancel" onClick={onCancel}>
            Cancel
        </Button>
        <Button size="sm" variant="ghost" aria-label={`Sound: ${soundLabel}. Change sound`} onClick={onSoundCycle}>
            Sound: {soundLabel}
        </Button>
    </div>
);
