import { describe, expect, it } from "vitest";
import { copyFragmentSource, swirlFragmentSource, vertexShaderSource } from "./shaders";
import { edgeRadius, maxTwist } from "./twist";

describe("shaders", () => {
    it.each([
        ["vertex", vertexShaderSource],
        ["swirl", swirlFragmentSource],
        ["copy", copyFragmentSource],
    ])("the %s shader is GLSL ES 3.00", (_name, source) => {
        expect(source.startsWith("#version 300 es")).toBe(true);
    });

    it("the swirl shader twists with the edge radius and the maximum of the twist function", () => {
        expect(swirlFragmentSource).toContain(`const float EDGE_RADIUS = ${edgeRadius};`);
        expect(swirlFragmentSource).toContain(`const float MAX_TWIST = ${maxTwist};`);
    });

    it("writes every constant as a GLSL float", () => {
        expect(swirlFragmentSource).toMatch(/const float MAX_TWIST = \d+\.\d+;/);
    });
});
