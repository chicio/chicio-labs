import { describe, it, expect } from "vitest";
import type { ComponentProps } from "react";
import { render } from "@/test-utils";
import { JsonLd } from "./index";
import type { Author } from "@/types/content/author";
import type { PublishDate } from "@/types/content/frontmatter";

const owner: Author = {
    id: "fabrizio_duroni",
    name: "Fabrizio Duroni",
    linkedinUrl: "https://www.linkedin.com/in/fabrizio-duroni/",
    image: "/media/authors/fabrizio-duroni-small.jpg",
    imageLarge: "/media/authors/fabrizio-duroni.jpg",
};

const guest: Author = {
    id: "francesco_bonfadelli",
    name: "Francesco Bonfadelli",
    linkedinUrl: "https://www.linkedin.com/in/fbonfadelli/",
    image: "/media/authors/francesco-bonfadelli-small.jpeg",
    imageLarge: "/media/authors/francesco-bonfadelli.jpeg",
};

const publishedOn: PublishDate = { year: 2024, month: 1, day: 2, formatted: "January 2, 2024" };
const updatedOn: PublishDate = { year: 2024, month: 5, day: 20, formatted: "May 20, 2024" };

const renderJsonLd = (props: Partial<ComponentProps<typeof JsonLd>> = {}) => {
    const { container } = render(
        <JsonLd
            type="BlogPosting"
            url="https://www.fabrizioduroni.it/blog/post/2024/01/02/a-post"
            imageUrl="/media/post.jpg"
            title="A Post"
            {...props}
        />,
    );
    return JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!);
};

describe("JsonLd", () => {
    describe("authors", () => {
        it("credits every Author of a Post, the owner by its person id and a guest by its Author page", () => {
            const jsonLd = renderJsonLd({
                date: publishedOn,
                authors: [owner, guest],
            });

            expect(jsonLd.author).toHaveLength(2);
            expect(jsonLd.author[0]["@id"]).toBe("https://www.fabrizioduroni.it/#person");
            expect(jsonLd.author[1]).toEqual({
                "@type": "Person",
                name: "Francesco Bonfadelli",
                image: "https://www.fabrizioduroni.it/media/authors/francesco-bonfadelli-small.jpeg",
                url: "https://www.fabrizioduroni.it/blog/author/francesco-bonfadelli",
            });
        });

        it("falls back to the owner when no Authors are passed", () => {
            const jsonLd = renderJsonLd();

            expect(jsonLd.author).toHaveLength(1);
            expect(jsonLd.author[0]["@id"]).toBe("https://www.fabrizioduroni.it/#person");
        });
    });

    describe("dates", () => {
        it("dates the modification from the updated date and keeps the publication date", () => {
            const jsonLd = renderJsonLd({
                date: publishedOn,
                updated: updatedOn,
            });

            expect(jsonLd.datePublished).toBe("2024-01-02T00:00:00+00:00");
            expect(jsonLd.dateModified).toBe("2024-05-20T00:00:00+00:00");
        });

        it("dates the modification from the publication date when the Post was never updated", () => {
            const jsonLd = renderJsonLd({ date: publishedOn });

            expect(jsonLd.dateModified).toBe("2024-01-02T00:00:00+00:00");
        });
    });
});
