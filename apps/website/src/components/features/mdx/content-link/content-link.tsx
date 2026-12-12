import { type AnchorHTMLAttributes, FC } from "react";
import { NextLink } from "@/components/features/design-system-next/next-link";
import { isInternalHref } from "@/lib/links/internal-href";

/**
 * The `a` of MDX content. A link to a path inside the site goes through next/link, so it navigates
 * without loading a document and the Matrix Background Music carries on; the hover Prefetch Strategy
 * keeps link-dense Posts from prefetching everything they point to. Every other link stays a plain
 * `<a>`: heading anchors, `mailto:`, `tel:`, absolute URLs (the site's own included) and anything
 * with a `target`.
 */
export const ContentLink: FC<AnchorHTMLAttributes<HTMLAnchorElement>> = ({ href, children, ...rest }) => {
    if (isInternalHref(href) && rest.target === undefined) {
        return (
            <NextLink href={href} prefetch="hover" {...rest}>
                {children}
            </NextLink>
        );
    }

    return (
        <a href={href} {...rest}>
            {children}
        </a>
    );
};
