import { Author, authors } from "@/types/content/author";
import matter from "gray-matter";
import fs from "fs";
import { Frontmatter } from "@/types/content/frontmatter";

const formatDate = (date: Date): string => {
    return new Intl.DateTimeFormat("en-US", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    }).format(date);
};

const generatePublishDate = (date: Date) => ({
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    formatted: formatDate(date),
});

const parseWithGrayMatter = (filePath: string): matter.GrayMatterFile<string> => {
    const fileContents = fs.readFileSync(filePath, "utf8");
    return matter(fileContents);
};

export const grayMatterContent = <TMeta = unknown>(
    filePath: string,
    metadataAdapter?: (raw: unknown) => TMeta,
): { frontmatter: Frontmatter<TMeta>; content: string } => {
    const fileParsed = parseWithGrayMatter(filePath);
    const metadata = metadataAdapter
        ? metadataAdapter(fileParsed.data?.metadata)
        : (fileParsed.data?.metadata as TMeta | undefined);

    return {
        frontmatter: {
            title: fileParsed.data.title,
            description: fileParsed.data.description,
            date: generatePublishDate(fileParsed.data.date),
            ...(fileParsed.data.updated && { updated: generatePublishDate(fileParsed.data.updated) }),
            tags: fileParsed.data.tags,
            authors: fileParsed.data.authors.map((authorId: string): Author => {
                const authorDefinition = authors[authorId];

                if (!authorDefinition) {
                    throw new Error(`Unknown author id "${authorId}" referenced in ${filePath}`);
                }

                return { ...authorDefinition, id: authorId };
            }),
            image: fileParsed.data.image,
            metadata,
        },
        content: fileParsed.content,
    };
};
