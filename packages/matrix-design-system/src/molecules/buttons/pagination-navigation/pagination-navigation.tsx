import { FC } from "react";
import type { LinkComponent } from "../../../atoms/links/anchor-link";
import { BluePillLink, RedPillLink } from "../../links/pills-links";

export interface PageNavigationProps {
    previousPageUrl: string | undefined;
    onPreviousClick?: () => void;
    nextPageUrl: string | undefined;
    onNextClick?: () => void;
    linkComponent?: LinkComponent;
}

export const PaginationNavigation: FC<PageNavigationProps> = ({
    previousPageUrl,
    onPreviousClick,
    nextPageUrl,
    onNextClick,
    linkComponent,
}) => (
    <div className="flex justify-center gap-5 p-5">
        {previousPageUrl && (
            <BluePillLink to={previousPageUrl} onClick={onPreviousClick} linkComponent={linkComponent}>
                Previous
            </BluePillLink>
        )}
        {nextPageUrl && (
            <RedPillLink to={nextPageUrl} onClick={onNextClick} linkComponent={linkComponent}>
                Next
            </RedPillLink>
        )}
    </div>
);
