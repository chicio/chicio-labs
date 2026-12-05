import type { AnalyticsEnv } from "@/lib/blog-stats/analytics-config";

const REQUIRED_VARIABLES = [
    "GOOGLE_ANALYTICS_PROPERTY_ID",
    "GOOGLE_ANALYTICS_SA_CLIENT_EMAIL",
    "GOOGLE_ANALYTICS_SA_PRIVATE_KEY",
] as const;

export const assertAnalyticsCredentials = (env: AnalyticsEnv | NodeJS.ProcessEnv): void => {
    const variables = env as AnalyticsEnv;
    const missing = REQUIRED_VARIABLES.filter((name) => !variables[name]);

    if (missing.length > 0) {
        throw new Error(
            `Missing GA4 credentials: ${missing.join(", ")}. The Analytics Archive cannot run without them.`,
        );
    }
};
