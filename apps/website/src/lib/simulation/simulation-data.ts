import { Content } from "@/types/content/content";
import { ConsoleMetadata, GameMetadata } from "@/types/content/videogames";
import { consoleSummaryOf, gameSummaryOf } from "@/lib/content/videogames/videogames-summary";
import { SimulationData, SimulationPage } from "@/types/simulation/simulation";

const pageOf = <Metadata>(content: Content<Metadata>): SimulationPage => ({
    path: content.slug.formatted,
    image: content.frontmatter.image,
});

export const buildSimulationData = (
    consoles: Content<ConsoleMetadata>[],
    games: Content<GameMetadata>[],
): SimulationData => ({
    consoles: consoles.map((console) => ({ ...consoleSummaryOf(console), ...pageOf(console) })),
    games: games.map((game) => ({ ...gameSummaryOf(game), ...pageOf(game) })),
});
