"use client";

import "@bruceblay/materia-ui/styles.css";
import "./simulation-screens.css";
import { FC } from "react";
import { SoundProvider } from "@bruceblay/materia-ui";
import { SimulationConfig } from "./simulation-config";
import { SimulationItems } from "./simulation-items";
import { SimulationLocation } from "./simulation-location";
import { SimulationMainMenu } from "./simulation-main-menu";
import { SimulationMateria } from "./simulation-materia";
import { SimulationMenu } from "./simulation-menu";
import { SimulationStatus } from "./simulation-status";
import { useSimulationScreensStore, type SimulationScreensProps } from "./use-simulation-screens-store";

export type { SimulationScreensProps };

export const SimulationScreens: FC<SimulationScreensProps> = (props) => {
    const { state, effects } = useSimulationScreensStore(props);
    const { name, data, closing } = props;
    const {
        rootClassName,
        rootStyle,
        screen,
        screenKey,
        section,
        motionEnabled,
        path,
        cards,
        stats,
        game,
        windowColor,
        soundOn,
        musicOn,
        soundLabel,
    } = state;
    const {
        setScreenEl,
        setMenuEl,
        handleCommand,
        handleEnterContent,
        handleScreenKeyDown,
        handlePointerMove,
        handleConsoleChoose,
        handleGameChoose,
        handleOpenPage,
        handleCancel,
        handleBackTo,
        handleWindowColorChange,
        handleSoundChange,
        handleMusicChange,
        handleSoundCycle,
    } = effects;

    return (
        <SoundProvider enabled={soundOn}>
            <div role="dialog" aria-modal="true" aria-label={name} className={rootClassName} style={rootStyle}>
                <div className="simulation-frame">
                    <div className="simulation-stage" data-closing={closing} inert={closing}>
                        <SimulationLocation
                            path={path}
                            soundLabel={soundLabel}
                            onBack={handleCancel}
                            onNavigate={handleBackTo}
                            onSoundCycle={handleSoundCycle}
                        />
                        <div className="simulation-body" data-screen={screen.kind} onPointerMove={handlePointerMove}>
                            <div
                                key={screenKey}
                                ref={setScreenEl}
                                className="simulation-screen"
                                data-screen={screen.kind}
                                onKeyDown={handleScreenKeyDown}
                            >
                                {screen.kind === "main" && (
                                    <SimulationMainMenu
                                        cards={cards}
                                        pulse={motionEnabled}
                                        onConsoleChoose={handleConsoleChoose}
                                    />
                                )}
                                {screen.kind === "items" && (
                                    <SimulationItems
                                        games={data.games}
                                        consoleName={screen.consoleName}
                                        onChoose={handleGameChoose}
                                    />
                                )}
                                {screen.kind === "status" && (
                                    <SimulationStatus game={game} onOpenPage={handleOpenPage} />
                                )}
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
                            <div ref={setMenuEl} className="simulation-side">
                                <SimulationMenu
                                    section={section}
                                    stats={stats}
                                    onCommand={handleCommand}
                                    onEnterContent={handleEnterContent}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </SoundProvider>
    );
};
