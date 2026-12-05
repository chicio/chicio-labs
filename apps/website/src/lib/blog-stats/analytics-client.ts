import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { readAnalyticsConfig } from "./analytics-config";

export const LIFETIME_START_DATE = "2015-08-14";
export const TODAY = "today";

export const createAnalyticsClient = () => {
    const config = readAnalyticsConfig();
    const client = new BetaAnalyticsDataClient({
        credentials: {
            client_email: config?.clientEmail,
            private_key: config?.privateKey,
        },
    });

    return { client, property: `properties/${config?.propertyId}` };
};

export type AnalyticsClient = ReturnType<typeof createAnalyticsClient>["client"];
