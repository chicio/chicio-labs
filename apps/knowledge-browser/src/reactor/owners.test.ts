import { it, expect } from "vitest";
import { owners, framingDistance, position } from "./owners";

it("assigns a distinct stable socket to each owner, starting with Website at noon", () => {
    expect(owners.map((o) => o.name)).toEqual([
        "Website",
        "Labs Catalog",
        "Mutation Testing",
        "Agent Tooling",
        "Labs Hub",
        "Matrix Design System",
        "Chicio Labs",
    ]);
    expect(position(0)).toEqual({ x: 0, y: 3 });
    expect(position(1).x).toBeGreaterThan(0);
    expect(new Set(owners.map((o) => o.color)).size).toBe(7);
    for (let i = 0; i < owners.length; i++) {
        const a = position(i),
            b = position((i + 1) % owners.length);
        expect(Math.hypot(a.x, a.y)).toBeCloseTo(3);
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(6 * Math.sin(Math.PI / 7));
    }
});
it.each([16 / 9, 9 / 16, 1])("fits the entire ring in viewport aspect %s", (aspect) => {
    const halfHeight = Math.tan((21 * Math.PI) / 180) * (framingDistance(aspect) - 0.65);
    expect(Math.min(halfHeight, halfHeight * aspect)).toBeGreaterThan(3.68);
});
