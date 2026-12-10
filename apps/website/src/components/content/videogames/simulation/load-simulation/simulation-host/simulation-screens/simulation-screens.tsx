"use client";

import "@bruceblay/materia-ui/styles.css";
import "./simulation-screens.css";
import { FC } from "react";
import { SoundProvider } from "@bruceblay/materia-ui";
import { SimulationConfig } from "./simulation-config";
import { SimulationConsoles } from "./simulation-consoles";
import { SimulationFooter } from "./simulation-footer";
import { SimulationItems } from "./simulation-items";
import { SimulationMainMenu } from "./simulation-main-menu";
import { SimulationMateria } from "./simulation-materia";
import { SimulationStatus } from "./simulation-status";
import { useSimulationScreensStore, type SimulationScreensProps } from "./use-simulation-screens-store";

export type { SimulationScreensProps };

export const SimulationScreens: FC<SimulationScreensProps> = (props) => {
    const { state, effects } = useSimulationScreensStore(props);
    const { name, data, closing } = props;
    const { rootClassName, rootStyle, screen, screenKey, party, gil, game, windowColor, soundOn, musicOn, soundLabel } =
        state;
    const {
        setScreenEl,
        handleMainCommand,
        handleConsoleChoose,
        handleGameChoose,
        handleOpenPage,
        handleCancel,
        handleWindowColorChange,
        handleSoundChange,
        handleMusicChange,
        handleSoundCycle,
    } = effects;

    return (
        <SoundProvider enabled={soundOn}>
            <div role="dialog" aria-modal="true" aria-label={name} className={rootClassName} style={rootStyle}>
                <div className="simulation-stage" data-closing={closing} inert={closing}>
                    <div key={screenKey} ref={setScreenEl} className="simulation-screen">
                        {screen.kind === "main" && (
                            <SimulationMainMenu party={party} gil={gil} onCommand={handleMainCommand} />
                        )}
                        {screen.kind === "consoles" && (
                            <SimulationConsoles party={party} onChoose={handleConsoleChoose} />
                        )}
                        {screen.kind === "items" && (
                            <SimulationItems
                                games={data.games}
                                consoleName={screen.consoleName}
                                onChoose={handleGameChoose}
                            />
                        )}
                        {screen.kind === "status" && <SimulationStatus game={game} onOpenPage={handleOpenPage} />}
                        {screen.kind === "materia" && (
                            <SimulationMateria games={data.games} onChoose={handleGameChoose} />
                        )}
                        {screen.kind === "config" && (
                            <SimulationConfig
                                windowColor={windowColor}
                                soundOn={soundOn}
                                musicOn={musicOn}
                                onWindowColorChange={handleWindowColorChange}
                                onSoundChange={handleSoundChange}
                                onMusicChange={handleMusicChange}
                            />
                        )}
                    </div>
                    <SimulationFooter soundLabel={soundLabel} onCancel={handleCancel} onSoundCycle={handleSoundCycle} />
                </div>
            </div>
        </SoundProvider>
    );
};
