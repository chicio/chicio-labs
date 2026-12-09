import { createNodeEnvironment } from "./node-environment";
import { formatOutcome } from "./report";
import { runMutationTesting } from "./run";

const main = async (): Promise<void> => {
    try {
        const { output, exitCode } = await runMutationTesting(
            process.argv.slice(2),
            createNodeEnvironment(process.cwd()),
        );

        console.log(`\n${output}`);
        process.exitCode = exitCode;
    } catch (error) {
        console.log(
            `\n${formatOutcome({ status: "error", reason: error instanceof Error ? error.message : String(error) })}`,
        );
        process.exitCode = 1;
    }
};

await main();
