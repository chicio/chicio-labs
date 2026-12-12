import { FC } from "react";
import Image from "next/image";
import { Gauge } from "@bruceblay/materia-ui";
import type { ConsoleCardFacts } from "@/types/simulation/simulation";

export interface SimulationConsoleCardProps {
    card: ConsoleCardFacts;
    pulse: boolean;
}

const Fact: FC<{ label: string; value: number }> = ({ label, value }) => (
    <div className="simulation-console-fact">
        <span className="mako-label">{label}</span>
        <span className="mako-num">{value}</span>
    </div>
);

/**
 * A Console in the Simulation: its portrait, its name and four labelled facts. The Games bar is a Limit bar measured
 * against the Console with the most Games, which alone shows the Limit-ready pulse, and only while `pulse` allows
 * animation. The bar says nothing the Games fact does not, so it is hidden from assistive technology.
 */
export const SimulationConsoleCard: FC<SimulationConsoleCardProps> = ({ card, pulse }) => (
    <div className="simulation-console-card">
        <div className="mako-portrait simulation-console-portrait">
            <Image src={card.image} alt="" fill sizes="96px" />
        </div>
        <div className="simulation-console-facts">
            <div className="simulation-console-name">{card.name}</div>
            <Fact label="Gen" value={card.generation} />
            <Fact label="Games" value={card.games} />
            <div aria-hidden="true" className="simulation-console-bar">
                <Gauge variant="limit" value={card.gamesPercent} max={100} full={pulse && card.hasMostGames} />
            </div>
            <Fact label="Bits" value={card.bits} />
            <Fact label="Since" value={card.since} />
        </div>
    </div>
);
