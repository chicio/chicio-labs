import type { protos } from "@google-analytics/data";
import { anonymousPageViewContentType } from "@/types/configuration/anonymous-page-view";

export type FilterExpression = protos.google.analytics.data.v1beta.IFilterExpression;

export const exactMatch = (fieldName: string, value: string): FilterExpression => ({
    filter: { fieldName, stringFilter: { matchType: "EXACT", value } },
});

export const withoutAnonymousPageViews: FilterExpression = {
    notExpression: exactMatch("contentType", anonymousPageViewContentType),
};
