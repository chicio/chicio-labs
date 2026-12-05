import { ReadingContentPage } from "@/components/features/content/reading-content-page";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { FC, PropsWithChildren } from "react";
import { JsonLd } from "@/components/features/seo/jsond-ld";
import { Content } from "@/types/content/content";
import { ConsoleMetadata, GameMetadata } from "@/types/content/videogames";
import { PreviousNextNavigation } from "@/components/features/design-system-next/previous-next-navigation";
import { PageTitle } from "matrix-design-system";
import { ConsoleLogos } from "@/components/content/videogames/console-logos";
import { GameFormatIcon } from "@/components/content/videogames/game-format-icon";
import { GameBreadcrumb } from "./game-breadcrumb";
import { GameInformation } from "./game-information";

interface GameProps {
    game: Content<GameMetadata>;
    console: Content<ConsoleMetadata>;
    previous?: Content<GameMetadata>;
    next?: Content<GameMetadata>;
}

export const Game: FC<PropsWithChildren<GameProps>> = async ({ game, console, previous, next }) => {
    const { contentFileRelativePath: contentPath } = game;
    const { default: GameContent } = await import(`@/content/${contentPath}/content.mdx`);
    const { metadata } = game.frontmatter;
    const mdxComponents = {
        GameInformation: () => (
            <GameInformation
                releaseYear={metadata?.releaseYear}
                acquiredYear={metadata?.acquiredYear}
                developer={metadata?.developer}
                publisher={metadata?.publisher}
                genre={metadata?.genre}
                pegiRating={metadata?.pegiRating}
                region={metadata?.region}
                console={metadata?.console}
                className="mb-6"
            />
        ),
    };

    return (
        <ReadingContentPage
            author={siteMetadata.author}
            beforeContent={
                <GameBreadcrumb
                    gameTitle={game.frontmatter.title}
                    gameSlug={game.slug.formatted}
                    consoleName={console.frontmatter.metadata!.name}
                    consoleSlug={console.slug.formatted}
                />
            }
        >
            <PageTitle>{game.frontmatter.title}</PageTitle>
            <div className="mb-6 flex flex-row gap-2">
                <ConsoleLogos
                    manufacturer={console.frontmatter.metadata!.manufacturer}
                    manufacturerLogo={console.frontmatter.metadata!.manufacturerLogo}
                    logo={console.frontmatter.metadata!.logo}
                    url={console.slug.formatted}
                />
                {game.frontmatter.metadata?.formats.map((format) => (
                    <span
                        key={format}
                        className="glow-container bg-general-background text-primary flex h-14 flex-col items-center justify-center px-2 py-2 font-mono text-base text-shadow-sm"
                    >
                        <GameFormatIcon format={format} />
                        <span>{format}</span>
                    </span>
                ))}
            </div>
            <GameContent components={mdxComponents} />
            <PreviousNextNavigation
                previous={previous ? { url: previous.slug.formatted, title: previous.frontmatter.title } : undefined}
                next={next ? { url: next.slug.formatted, title: next.frontmatter.title } : undefined}
            />
            <JsonLd
                type="WebPage"
                url={`${siteMetadata.siteUrl}${game.slug.formatted}`}
                imageUrl={game.frontmatter.image}
                title={game.frontmatter.title}
                description={game.frontmatter.description}
                keywords={game.frontmatter.tags}
            />
        </ReadingContentPage>
    );
};
