import { Content } from "@/types/content/content";
import { ConsoleMetadata, GameMetadata } from "@/types/content/videogames";
import { SimulationConsole, SimulationData, SimulationGame } from "@/types/simulation/simulation";

const simulationConsoleOf = (console: Content<ConsoleMetadata>): SimulationConsole => {
    const { frontmatter, slug } = console;
    const metadata = frontmatter.metadata!;

    return {
        name: metadata.name,
        path: slug.formatted,
        image: frontmatter.image,
        description: frontmatter.description,
        generation: metadata.generation,
        bits: metadata.bits,
        releaseYear: metadata.releaseYear,
        acquiredYear: metadata.acquiredYear,
    };
};

const simulationGameOf = (game: Content<GameMetadata>): SimulationGame => {
    const { frontmatter, slug } = game;
    const metadata = frontmatter.metadata!;

    return {
        title: frontmatter.title,
        path: slug.formatted,
        image: frontmatter.image,
        description: frontmatter.description,
        console: metadata.console,
        releaseYear: metadata.releaseYear,
        acquiredYear: metadata.acquiredYear,
        developer: metadata.developer,
        publisher: metadata.publisher,
        genre: metadata.genre,
        pegiRating: metadata.pegiRating,
        region: metadata.region,
        formats: metadata.formats,
    };
};

export const buildSimulationData = (
    consoles: Content<ConsoleMetadata>[],
    games: Content<GameMetadata>[],
): SimulationData => ({
    consoles: consoles.map(simulationConsoleOf),
    games: games.map(simulationGameOf),
});
