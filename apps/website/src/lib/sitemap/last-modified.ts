import { PublishDate } from "@/types/content/frontmatter";

type Dated = { frontmatter: { date: PublishDate; updated?: PublishDate } };

const dateFrom = ({ year, month, day }: PublishDate): Date => new Date(Date.UTC(year, month - 1, day));

export const lastModifiedOf = ({ frontmatter }: Dated): Date => dateFrom(frontmatter.updated ?? frontmatter.date);

export const newestLastModified = (items: Dated[]): Date | undefined => {
    if (items.length === 0) {
        return undefined;
    }

    return new Date(Math.max(...items.map((item) => lastModifiedOf(item).getTime())));
};
