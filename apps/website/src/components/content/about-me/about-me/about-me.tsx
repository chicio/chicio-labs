import AboutMeContent from "../../../../content/about-me/content.mdx";
import { aboutMe } from "@/lib/content/about-me/about-me";
import { personProfile } from "@/types/configuration/person-profile";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";
import { tracking } from "@/types/configuration/tracking";
import { ReadingContentPage } from "@/components/features/content/reading-content-page";
import { JsonLd } from "@/components/features/seo/jsond-ld";
import { AboutMeTableOfContents } from "./about-me-table-of-contents";

export const AboutMe: React.FC = () => {
    const { frontmatter } = aboutMe.single()!;

    return (
        <ReadingContentPage author={siteMetadata.author} trackingCategory={tracking.category.about_me}>
            <AboutMeTableOfContents />
            <AboutMeContent />
            <JsonLd
                type="Person"
                url={`${siteMetadata.siteUrl}${slugs.aboutMe}`}
                imageUrl={personProfile.image}
                title={frontmatter.title}
                description={frontmatter.description}
            />
        </ReadingContentPage>
    );
};
