import { consoles, games } from "@/lib/content/videogames/videogames";
import { buildSimulationData } from "@/lib/simulation/simulation-data";

export const dynamic = "force-static";

export async function GET() {
    return Response.json(buildSimulationData(consoles.list(), games.list()));
}
