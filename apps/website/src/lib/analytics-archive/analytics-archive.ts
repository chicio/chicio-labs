import path from "node:path";
import { createAnalyticsClient } from "@/lib/blog-stats/analytics-client";
import { assertAnalyticsCredentials } from "./archive-config";
import type { RunReport } from "./archive-month";
import { runAnalyticsArchive } from "./archive-runner";

const ARCHIVE_DIR = path.join(process.cwd(), "docs/analytics");

const main = async (): Promise<void> => {
    assertAnalyticsCredentials(process.env);

    const { client, property } = createAnalyticsClient();
    const runReport: RunReport = async (request) => {
        const [response] = await client.runReport({ property, ...request });

        return response;
    };

    await runAnalyticsArchive({ runReport, dir: ARCHIVE_DIR, now: new Date(), log: console.log });
};

main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
