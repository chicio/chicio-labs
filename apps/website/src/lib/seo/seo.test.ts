import { describe, it, expect } from "vitest";
import { createMetadata, createStructuredData } from "./seo";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { authors } from "@/types/content/author";
import type { Author } from "@/types/content/author";

const baseArgs = {
    author: "Fabrizio Duroni",
    title: "Test Page",
    slug: "/test",
    imageUrl: "/test-image.jpg",
    ogPageType: "website" as const,
};

describe("seo", () => {
    describe("createMetadata", () => {
        it("sets the metadataBase to the site URL", () => {
            const meta = createMetadata(baseArgs);
            // URL.toString() may append a trailing slash — strip it for comparison
            expect(meta.metadataBase?.toString().replace(/\/$/, "")).toBe(siteMetadata.siteUrl);
        });

        it("sets title and description from the provided title when no description given", () => {
            const meta = createMetadata(baseArgs);
            expect(meta.title).toBe("Test Page");
            expect(meta.description).toBe("Test Page");
        });

        it("uses explicit description when provided", () => {
            const meta = createMetadata({ ...baseArgs, description: "Custom desc" });
            expect(meta.description).toBe("Custom desc");
        });

        it("sets OpenGraph fields correctly", () => {
            const meta = createMetadata(baseArgs);
            const og = meta.openGraph as Record<string, unknown>;
            expect(og.title).toBe("Test Page");
            expect(og.url).toBe("/test");
            expect(og.locale).toBe("en_US");
            expect(og.type).toBe("website");
        });

        it("sets Twitter card fields", () => {
            const meta = createMetadata(baseArgs);
            const twitter = meta.twitter as Record<string, unknown>;
            expect(twitter.card).toBe("summary_large_image");
            expect(twitter.site).toBe("@chicio86");
        });

        it("gives Twitter the same description as the page, falling back to the title", () => {
            const withDescription = createMetadata({ ...baseArgs, description: "Custom desc" });
            const withoutDescription = createMetadata(baseArgs);

            expect((withDescription.twitter as Record<string, unknown>).description).toBe("Custom desc");
            expect((withoutDescription.twitter as Record<string, unknown>).description).toBe("Test Page");
        });

        it("uses provided keywords over defaults", () => {
            const meta = createMetadata({ ...baseArgs, keywords: ["custom", "keywords"] });
            expect(meta.keywords).toEqual(["custom", "keywords"]);
        });

        it("sets canonical alternates URL to the slug", () => {
            const meta = createMetadata(baseArgs);
            const alternates = meta.alternates as Record<string, unknown>;
            expect(alternates.canonical).toBe("/test");
        });
    });

    describe("createStructuredData", () => {
        const links = {
            twitter: "https://twitter.com/chicio86",
            facebook: "https://www.facebook.com/fabrizio.duroni",
            linkedin: "https://www.linkedin.com/in/fabrizio-duroni/",
            github: "https://github.com/chicio",
            medium: "https://medium.com/@chicio",
            devto: "https://dev.to/chicio",
            instagram: "https://www.instagram.com/__chicio__/",
        };

        const structuredDataArgs = {
            type: "WebPage" as const,
            url: `${siteMetadata.siteUrl}/things/one`,
            imageUrl: "/test-image.jpg",
            author: "Fabrizio Duroni",
            title: "Test Page",
            links,
        };

        const owner: Author = { id: "fabrizio_duroni", ...authors.fabrizio_duroni };
        const guest: Author = { id: "davide_botti", ...authors.davide_botti };
        const date = { year: 2024, month: 3, day: 5, formatted: "Mar 05, 2024" };
        const personId = `${siteMetadata.siteUrl}/#person`;
        const websiteId = `${siteMetadata.siteUrl}/#website`;

        const build = (overrides: Partial<Parameters<typeof createStructuredData>[0]> = {}) =>
            createStructuredData({ ...structuredDataArgs, ...overrides }) as Record<string, any>;

        it("sets @context to schema.org", () => {
            expect(build()["@context"]).toBe("https://schema.org");
        });

        it("sets @type to the provided type", () => {
            expect(build({ type: "CollectionPage" })["@type"]).toBe("CollectionPage");
        });

        describe("@id and isPartOf", () => {
            it("gives the WebSite the website @id and no isPartOf", () => {
                const data = build({ type: "WebSite", url: siteMetadata.siteUrl });

                expect(data["@id"]).toBe(websiteId);
                expect(data.isPartOf).toBeUndefined();
            });

            it("gives the Blog the blog @id", () => {
                expect(build({ type: "Blog" })["@id"]).toBe(`${siteMetadata.siteUrl}/#blog`);
            });

            it("gives the Person the person @id and no isPartOf", () => {
                const data = build({ type: "Person" });

                expect(data["@id"]).toBe(personId);
                expect(data.isPartOf).toBeUndefined();
            });

            it.each(["Blog", "CollectionPage", "WebPage", "TechArticle", "BlogPosting"] as const)(
                "ties a %s to the WebSite",
                (type) => {
                    expect(build({ type }).isPartOf).toEqual({ "@id": websiteId });
                },
            );

            it.each(["CollectionPage", "WebPage", "TechArticle", "BlogPosting"] as const)(
                "uses its own url as the @id of a %s, so two pages never collide",
                (type) => {
                    const first = build({ type, url: `${siteMetadata.siteUrl}/a` });
                    const second = build({ type, url: `${siteMetadata.siteUrl}/b` });

                    expect(first["@id"]).toBe(`${siteMetadata.siteUrl}/a`);
                    expect(second["@id"]).toBe(`${siteMetadata.siteUrl}/b`);
                },
            );
        });

        describe("name", () => {
            it("is the page title for every type but Person", () => {
                expect(build()["name"]).toBe("Test Page");
                expect(build({ type: "WebSite" })["name"]).toBe("Test Page");
                expect(build({ type: "BlogPosting", date })["name"]).toBe("Test Page");
            });

            it("is the author for Person", () => {
                expect(build({ type: "Person" })["name"]).toBe("Fabrizio Duroni");
            });
        });

        describe("images", () => {
            it("prefixes a relative image with the site url", () => {
                expect(build().image).toBe(`${siteMetadata.siteUrl}/test-image.jpg`);
            });

            it("does not prefix an absolute image twice", () => {
                expect(build({ imageUrl: "https://cdn.example.com/a.jpg" }).image).toBe(
                    "https://cdn.example.com/a.jpg",
                );
            });

            it("makes the author and publisher images absolute", () => {
                const data = build();

                expect(data.author[0].image).toBe(`${siteMetadata.siteUrl}${authors.fabrizio_duroni.image}`);
                expect(data.publisher.image).toBe(`${siteMetadata.siteUrl}${authors.fabrizio_duroni.image}`);
            });
        });

        describe("authors", () => {
            it("credits the owner and publishes as the owner when the page names no authors", () => {
                const data = build({ type: "BlogPosting", date });

                expect(data.author).toEqual([
                    expect.objectContaining({ "@id": personId, "@type": "Person", name: "Fabrizio Duroni" }),
                ]);
                expect(data.publisher["@id"]).toBe(personId);
            });

            it("credits the Post's actual authors, guest included", () => {
                const data = build({ type: "BlogPosting", date, authors: [owner, guest] });

                expect(data.author).toHaveLength(2);
                expect(data.author[0]).toMatchObject({
                    "@id": personId,
                    name: "Fabrizio Duroni",
                    url: `${siteMetadata.siteUrl}/about-me`,
                });
                expect(data.author[1]).toMatchObject({
                    "@type": "Person",
                    name: "Davide Botti",
                    image: `${siteMetadata.siteUrl}${authors.davide_botti.image}`,
                    url: `${siteMetadata.siteUrl}/blog/author/davide-botti`,
                });
                expect(data.author[1]["@id"]).toBeUndefined();
            });

            it("keeps the owner as publisher when the Post is written by a guest", () => {
                const data = build({ type: "BlogPosting", date, authors: [guest] });

                expect(data.publisher["@id"]).toBe(personId);
                expect(data.publisher.name).toBe("Fabrizio Duroni");
            });
        });

        describe("dates", () => {
            it.each(["BlogPosting", "TechArticle"] as const)("formats the %s published date", (type) => {
                expect(build({ type, date }).datePublished).toBe("2024-03-05T00:00:00+00:00");
            });

            it("falls back to the published date for dateModified", () => {
                expect(build({ type: "BlogPosting", date }).dateModified).toBe("2024-03-05T00:00:00+00:00");
            });

            it("uses the updated date for dateModified when the frontmatter sets one", () => {
                const data = build({
                    type: "BlogPosting",
                    date,
                    updated: { year: 2025, month: 11, day: 2, formatted: "Nov 02, 2025" },
                });

                expect(data.datePublished).toBe("2024-03-05T00:00:00+00:00");
                expect(data.dateModified).toBe("2025-11-02T00:00:00+00:00");
            });

            it("emits no dates on a page that is not an article", () => {
                const data = build({ type: "WebPage", date });

                expect(data.datePublished).toBeUndefined();
                expect(data.dateModified).toBeUndefined();
            });
        });

        describe("articles", () => {
            it("truncates the headline to 110 chars", () => {
                const data = build({ type: "BlogPosting", title: "A".repeat(120), date });

                expect(data.headline).toHaveLength(110);
                expect(data.name).toHaveLength(120);
            });

            it("sets the main entity of the page", () => {
                expect(build({ type: "TechArticle", date }).mainEntityOfPage).toEqual({
                    "@type": "WebPage",
                    "@id": structuredDataArgs.url,
                });
            });

            it("adds no headline to a page that is not an article", () => {
                expect(build().headline).toBeUndefined();
            });
        });

        describe("Person", () => {
            const person = () => build({ type: "Person", description: "A real description", imageUrl: "/photo.jpg" });

            it("describes the owner with the profile facts", () => {
                const data = person();

                expect(data.jobTitle).toBe("Principal Software Engineer");
                expect(data.worksFor).toEqual({
                    "@type": "Organization",
                    name: "lastminute.com group",
                    url: "https://lmgroup.lastminute.com/",
                });
                expect(data.alumniOf).toEqual({ "@type": "CollegeOrUniversity", name: "Milano-Bicocca University" });
                expect(data.knowsAbout).toContain("Swift");
                expect(data.description).toBe("A real description");
            });

            it("lists the social links and the Labs Hub as sameAs", () => {
                const sameAs = person().sameAs as string[];

                expect(sameAs).toHaveLength(8);
                expect(sameAs).toContain(links.github);
                expect(sameAs).toContain("https://labs.fabrizioduroni.it/");
            });

            it("carries no author, publisher or keywords", () => {
                const data = person();

                expect(data.author).toBeUndefined();
                expect(data.publisher).toBeUndefined();
                expect(data.keywords).toBeUndefined();
            });
        });

        it("includes keywords for non-Person types, defaulting when none are given", () => {
            expect(build({ keywords: ["swift"] }).keywords).toEqual(["swift"]);
            expect(build().keywords).toContain("fabrizio duroni");
        });

        it("falls back to the title for the description", () => {
            expect(build().description).toBe("Test Page");
        });
    });
});
