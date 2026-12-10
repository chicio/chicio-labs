import { FC } from "react";
import { StatCard } from "matrix-design-system";
import { collectionStatsOf } from "@/lib/content/videogames/collection-stats";
import { consoles, games } from "@/lib/content/videogames/videogames";

/**
 * The collection's headline numbers. Counted from the content rather than written down, so they cannot
 * fall behind the collection. Placed by `src/content/videogames/content.mdx`.
 */
export const VideogamesStats: FC = () => {
    const stats = collectionStatsOf(
        consoles.list().map(({ frontmatter }) => frontmatter.metadata!),
        games.list(),
        new Date(),
    );

    return (
        <div className="mt-10 mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
            <StatCard value={stats.consoles} label="Consoles" />
            <StatCard value={stats.games} label="Games" />
            <StatCard value={stats.generations} label="Generations" />
            <StatCard value={stats.years} label="Years" />
        </div>
    );
};
