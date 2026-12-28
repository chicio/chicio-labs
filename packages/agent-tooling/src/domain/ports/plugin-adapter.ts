import type { Plugin, PluginTarget } from "../models/plugin.ts";
import type { AgentRenderer } from "./agent-renderer.ts";

export interface PluginAdapter {
    configure(plugin: Plugin, config: unknown): PluginTarget;
    renderAgent(plugin: string, bindings: Record<string, string>): AgentRenderer;
}
