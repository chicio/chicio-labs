import type { protos } from "@google-analytics/data";
import { anonymousPageViewContentType } from "@/types/configuration/anonymous-page-view";
import { productionHosts } from "@/types/configuration/production-hosts";

export type FilterExpression = protos.google.analytics.data.v1beta.IFilterExpression;

export const exactMatch = (fieldName: string, value: string): FilterExpression => ({
    filter: { fieldName, stringFilter: { matchType: "EXACT", value } },
});

export const withoutAnonymousPageViews: FilterExpression = {
    notExpression: exactMatch("contentType", anonymousPageViewContentType),
};

export const onProductionHosts: FilterExpression = {
    filter: { fieldName: "hostName", inListFilter: { values: productionHosts } },
};

export const allOf = (...expressions: FilterExpression[]): FilterExpression => ({ andGroup: { expressions } });
