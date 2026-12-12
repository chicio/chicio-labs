import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aCollection } from "@/lib/simulation/simulation-fixtures";
import { loadSimulationAssets } from "./load-simulation-assets";

const { SimulationHost } = vi.hoisted(() => ({ SimulationHost: () => null }));

vi.mock("./simulation-host", () => ({ SimulationHost }));

describe("loadSimulationAssets", () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
        fetchMock.mockReset();
        vi.stubGlobal("fetch", fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("resolves with the host's code and the Collection read from the Simulation's data", async () => {
        const data = aCollection();
        fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve(data) });

        const assets = await loadSimulationAssets();

        expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/videogames/simulation.json");
        expect(assets.SimulationHost).toBe(SimulationHost);
        expect(assets.data).toEqual(data);
    });

    it("rejects, naming the status, on an error response", async () => {
        fetchMock.mockResolvedValue({ ok: false, status: 503, json: () => Promise.resolve({}) });

        await expect(loadSimulationAssets()).rejects.toThrow("Simulation data 503");
    });

    it("rejects when the request itself fails", async () => {
        fetchMock.mockRejectedValue(new Error("offline"));

        await expect(loadSimulationAssets()).rejects.toThrow("offline");
    });
});
