import { Content } from "@/types/content/content";
import { ConsoleMetadata, GameFormat, GameMetadata } from "@/types/content/videogames";

export const aConsoleContent = (): Content<ConsoleMetadata> =>
    ({
        slug: { params: { console: "playstation1" }, formatted: "/videogames/console/playstation1" },
        frontmatter: {
            title: "Playstation 1",
            description: "The original PlayStation",
            image: "/media/ps1.jpeg",
            tags: [],
            authors: [],
            date: { year: 2025, month: 9, day: 30, formatted: "2025-09-30" },
            metadata: {
                logo: "/logo.png",
                releaseYear: "1994",
                acquiredYear: "1997",
                bits: "32 bit",
                generation: "5th",
                manufacturer: "Sony",
                manufacturerLogo: "/sony.png",
                name: "PlayStation 1",
                sku: "SCPH-5502",
            },
        },
    }) as unknown as Content<ConsoleMetadata>;

export const aGameContent = (): Content<GameMetadata> =>
    ({
        slug: {
            params: { console: "playstation1", game: "final-fantasy-7" },
            formatted: "/videogames/console/playstation1/game/final-fantasy-7",
        },
        frontmatter: {
            title: "Final Fantasy VII",
            description: "A role-playing game",
            image: "/media/ff7.jpg",
            tags: [],
            authors: [],
            date: { year: 2026, month: 2, day: 21, formatted: "2026-02-21" },
            metadata: {
                formats: [GameFormat.Physical],
                releaseYear: "1997",
                acquiredYear: "1997",
                developer: "SquareSoft",
                publisher: "SquareSoft",
                console: "PlayStation 1",
                genre: "RPG",
                pegiRating: "8",
                region: "PAL",
            },
        },
    }) as unknown as Content<GameMetadata>;
