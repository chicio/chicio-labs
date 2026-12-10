import { FC } from "react";
import Image from "next/image";
import { Gauge } from "@bruceblay/materia-ui";
import type { ConsoleCardFacts } from "@/types/simulation/simulation";

export interface SimulationConsoleCardProps {
    card: ConsoleCardFacts;
}

const Fact: FC<{ label: string; value: number }> = ({ label, value }) => (
    <div className="simulation-console-fact">
        <span className="mako-label">{label}</span>
        <span className="mako-num">{value}</span>
    </div>
);

/**
 * A Console in the Simulation: its portrait, its name and four labelled facts. The Games bar is measured against the
 * Console with the most Games and never signals danger.
 */
export const SimulationConsoleCard: FC<SimulationConsoleCardProps> = ({ card }) => (
    <div className="simulation-console-card">
        <div className="mako-portrait simulation-console-portrait">
            <Image src={card.image} alt="" fill sizes="96px" />
        </div>
        <div className="simulation-console-facts">
            <div className="simulation-console-name">{card.name}</div>
            <Fact label="Gen" value={card.generation} />
            <Fact label="Games" value={card.games} />
            <Gauge variant="mp" aria-label="Games" value={card.gamesPercent} max={100} showValues={false} />
            <Fact label="Bits" value={card.bits} />
            <Fact label="Since" value={card.since} />
        </div>
    </div>
);
