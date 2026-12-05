import { Content } from "@/types/content/content";
import { PublishDate } from "@/types/content/frontmatter";

const dateFrom = ({ year, month, day }: PublishDate): Date => new Date(Date.UTC(year, month - 1, day));

export const lastModifiedOf = ({ frontmatter }: Pick<Content, "frontmatter">): Date =>
    dateFrom(frontmatter.updated ?? frontmatter.date);

export const newestLastModified = (items: Pick<Content, "frontmatter">[]): Date | undefined => {
    if (items.length === 0) {
        return undefined;
    }

    return new Date(Math.max(...items.map((item) => lastModifiedOf(item).getTime())));
};
