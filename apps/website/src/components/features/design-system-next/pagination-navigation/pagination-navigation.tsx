import { FC } from "react";
import {
    PaginationNavigation as DesignSystemPaginationNavigation,
    type PageNavigationProps,
} from "matrix-design-system";
import { NextLink } from "@/components/features/design-system-next/next-link";

export type { PageNavigationProps };

/** PaginationNavigation bound to next/link. See design-system-next/next-link for the prefetch mapping. */
export const PaginationNavigation: FC<Omit<PageNavigationProps, "linkComponent">> = (props) => (
    <DesignSystemPaginationNavigation {...props} linkComponent={NextLink} />
);
