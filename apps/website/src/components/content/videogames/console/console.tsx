import { ReadingContentPage } from "@/components/features/content/reading-content-page";
import { BreadcrumbItem } from "@/components/features/design-system-next/breadcrumb";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { FC, PropsWithChildren } from "react";
import { JsonLd } from "@/components/features/seo/jsond-ld";
import { Content } from "@/types/content/content";
import { getAllGamesForConsole } from "@/lib/content/videogames/videogames";
import { ConsoleMetadata } from "@/types/content/videogames";
import { ConsoleTimeInformation } from "@/components/content/videogames/console-time-information";
import { IoGameControllerOutline } from "react-icons/io5";
import { slugs } from "@/types/configuration/slug";
import { GamesGrid } from "@/components/content/videogames/games-grid";
import { PreviousNextNavigation } from "@/components/features/design-system-next/previous-next-navigation";
import { ConsoleHeader } from "./console-header";

interface ConsoleProps {
    console: Content<ConsoleMetadata>;
    previous?: Content<ConsoleMetadata>;
    next?: Content<ConsoleMetadata>;
}

export const Console: FC<PropsWithChildren<ConsoleProps>> = async ({ console, previous, next }) => {
    const { contentFileRelativePath: contentPath } = console;
    const { default: ConsoleContent } = await import(`@/content/${contentPath}/content.mdx`);
    const games = getAllGamesForConsole(console.frontmatter.metadata!.name);
    const { metadata } = console.frontmatter;
    const mdxComponents = {
        ConsoleInformation: () => (
            <ConsoleTimeInformation
                releaseYear={metadata?.releaseYear}
                acquiredYear={metadata?.acquiredYear}
                bits={metadata?.bits}
                generation={metadata?.generation}
                className="mb-6"
            />
        ),
    };

    return (
        <ReadingContentPage
            author={siteMetadata.author}
            breadcrumbs={
                [
                    {
                        label: "Videogames",
                        href: slugs.videogames.home,
                        isCurrent: false,
                    },
                    { label: console.frontmatter.metadata!.name, href: console.slug.formatted, isCurrent: true },
                ] satisfies BreadcrumbItem[]
            }
        >
            <ConsoleHeader
                name={console.frontmatter.metadata!.name}
                manufacturer={console.frontmatter.metadata!.manufacturer}
                manufacturerLogo={console.frontmatter.metadata!.manufacturerLogo}
                logo={console.frontmatter.metadata!.logo}
            />
            <ConsoleContent components={mdxComponents} />
            <h2 className="mb-4 flex items-center">
                <IoGameControllerOutline className="text-primary mr-2 inline" />
                Games
            </h2>
            <GamesGrid games={games} />
            <PreviousNextNavigation
                previous={
                    previous ? { url: previous.slug.formatted, title: previous.frontmatter.metadata!.name } : undefined
                }
                next={next ? { url: next.slug.formatted, title: next.frontmatter.metadata!.name } : undefined}
            />
            <JsonLd
                type="WebPage"
                url={`${siteMetadata.siteUrl}${console.slug.formatted}`}
                imageUrl={console.frontmatter.image}
                title={console.frontmatter.title}
                description={console.frontmatter.description}
                keywords={console.frontmatter.tags}
            />
        </ReadingContentPage>
    );
};
