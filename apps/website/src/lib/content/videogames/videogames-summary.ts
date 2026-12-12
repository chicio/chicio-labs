import { Content } from "@/types/content/content";
import { ConsoleMetadata, ConsoleSummary, GameMetadata, GameSummary } from "@/types/content/videogames";

export const consoleSummaryOf = (console: Content<ConsoleMetadata>): ConsoleSummary => {
    const metadata = console.frontmatter.metadata!;

    return {
        name: metadata.name,
        manufacturer: metadata.manufacturer,
        generation: metadata.generation,
        bits: metadata.bits,
        releaseYear: metadata.releaseYear,
        acquiredYear: metadata.acquiredYear,
    };
};

export const gameSummaryOf = (game: Content<GameMetadata>): GameSummary => {
    const { frontmatter } = game;
    const metadata = frontmatter.metadata!;

    return {
        title: frontmatter.title,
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
