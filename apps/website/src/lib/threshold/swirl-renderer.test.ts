import { describe, expect, it, vi } from "vitest";
import { createSwirlRenderer } from "./swirl-renderer";

type Calls = Record<string, ReturnType<typeof vi.fn>>;

interface FakeGl {
    gl: WebGL2RenderingContext;
    calls: Calls;
    loseContext: ReturnType<typeof vi.fn>;
}

interface FakeGlOptions {
    compiles?: boolean;
    links?: boolean;
    hasLoseContext?: boolean;
}

/**
 * jsdom has no WebGL2, so the context is a stand-in: constants are numbers, every method records its
 * calls, and objects the renderer asks for (shaders, textures, ...) are fresh tokens.
 */
const fakeGl = ({ compiles = true, links = true, hasLoseContext = true }: FakeGlOptions = {}): FakeGl => {
    const spies: Calls = {};
    const loseContext = vi.fn();
    let serial = 0;
    const token = () => ({ id: ++serial });
    const behaviours: Record<string, (...args: unknown[]) => unknown> = {
        createShader: token,
        createProgram: token,
        createTexture: token,
        createFramebuffer: token,
        getUniformLocation: token,
        getShaderParameter: () => compiles,
        getProgramParameter: () => links,
        getExtension: () => (hasLoseContext ? { loseContext } : null),
    };

    const spy = (name: string) => (spies[name] ??= vi.fn(behaviours[name]));
    const calls = new Proxy({} as Calls, { get: (_target, property: string) => spy(property) });

    const gl = new Proxy(
        {},
        {
            get: (_target, property: string) => {
                if (property === property.toUpperCase()) {
                    return property.length;
                }

                return spy(property);
            },
        },
    ) as unknown as WebGL2RenderingContext;

    return { gl, calls, loseContext };
};

const canvasWith = (gl: WebGL2RenderingContext | null, size?: { width: number; height: number }) => {
    const canvas = { width: 0, height: 0, getContext: vi.fn(() => gl) };

    if (size) {
        Object.assign(canvas, size);
    }

    return canvas as unknown as HTMLCanvasElement & { getContext: ReturnType<typeof vi.fn> };
};

const rainCanvas = (width: number, height: number) => ({ width, height }) as HTMLCanvasElement;

describe("swirl-renderer", () => {
    describe("createSwirlRenderer", () => {
        it("asks the canvas for a WebGL2 context", () => {
            const canvas = canvasWith(fakeGl().gl);

            createSwirlRenderer(canvas, rainCanvas(10, 10));

            expect(canvas.getContext).toHaveBeenCalledWith("webgl2");
        });

        it("returns null without WebGL2", () => {
            expect(createSwirlRenderer(canvasWith(null), rainCanvas(10, 10))).toBeNull();
        });

        it("returns null when a shader does not compile", () => {
            expect(createSwirlRenderer(canvasWith(fakeGl({ compiles: false }).gl), rainCanvas(10, 10))).toBeNull();
        });

        it("returns null when a program does not link", () => {
            expect(createSwirlRenderer(canvasWith(fakeGl({ links: false }).gl), rainCanvas(10, 10))).toBeNull();
        });
    });

    describe("render", () => {
        it("draws the swirl into a texture, then copies it to the screen", () => {
            const { gl, calls } = fakeGl();
            const rain = rainCanvas(640, 360);
            const canvas = canvasWith(gl);
            const renderer = createSwirlRenderer(canvas, rain)!;

            renderer.render({ strength: 0.5, cover: 0.25 });

            expect(calls.drawArrays).toHaveBeenCalledTimes(2);
            expect(calls.texImage2D).toHaveBeenCalledWith(
                expect.anything(),
                0,
                expect.anything(),
                expect.anything(),
                expect.anything(),
                rain,
            );
            expect(calls.uniform1f).toHaveBeenCalledWith(expect.anything(), 0.5);
            expect(calls.uniform1f).toHaveBeenCalledWith(expect.anything(), 0.25);
            expect(calls.uniform2f).toHaveBeenCalledWith(expect.anything(), 640, 360);
            expect(calls.bindFramebuffer).toHaveBeenLastCalledWith(expect.anything(), null);
        });

        it("sizes its canvas to the rain's", () => {
            const canvas = canvasWith(fakeGl().gl);
            const renderer = createSwirlRenderer(canvas, rainCanvas(640, 360))!;

            renderer.render({ strength: 0, cover: 0 });

            expect(canvas.width).toBe(640);
            expect(canvas.height).toBe(360);
        });

        it("draws nothing while the rain canvas has no size", () => {
            const { gl, calls } = fakeGl();
            const renderer = createSwirlRenderer(canvasWith(gl), rainCanvas(0, 0))!;

            renderer.render({ strength: 1, cover: 0 });

            expect(calls.drawArrays).not.toHaveBeenCalled();
        });

        it("swaps which texture is written and which is read on every frame", () => {
            const { gl, calls } = fakeGl();
            const renderer = createSwirlRenderer(canvasWith(gl), rainCanvas(10, 10))!;

            renderer.render({ strength: 0.1, cover: 0 });
            renderer.render({ strength: 0.2, cover: 0 });
            renderer.render({ strength: 0.3, cover: 0 });

            const written = calls.bindFramebuffer.mock.calls
                .map(([, framebuffer]) => framebuffer)
                .filter((framebuffer) => framebuffer !== null);
            const frames = written.slice(-3);

            expect(frames[0]).not.toBe(frames[1]);
            expect(frames[1]).not.toBe(frames[2]);
            expect(frames[0]).toBe(frames[2]);
        });

        it("rebuilds its textures when the rain canvas changes size, and not otherwise", () => {
            const { gl, calls } = fakeGl();
            const rain = rainCanvas(10, 10);
            const renderer = createSwirlRenderer(canvasWith(gl), rain)!;

            renderer.render({ strength: 0, cover: 0 });
            renderer.render({ strength: 0, cover: 0 });

            expect(calls.deleteTexture).not.toHaveBeenCalled();

            rain.width = 20;
            renderer.render({ strength: 0, cover: 0 });

            expect(calls.deleteTexture).toHaveBeenCalledTimes(2);
            expect(calls.uniform2f).toHaveBeenLastCalledWith(expect.anything(), 20, 10);
        });

        it("draws nothing when it cannot create a render target", () => {
            const { gl, calls } = fakeGl();
            const renderer = createSwirlRenderer(canvasWith(gl), rainCanvas(10, 10))!;

            calls.createFramebuffer.mockReturnValue(null);
            renderer.render({ strength: 0, cover: 0 });

            expect(calls.drawArrays).not.toHaveBeenCalled();
        });
    });

    describe("dispose", () => {
        it("releases its textures, programs and the context", () => {
            const { gl, calls, loseContext } = fakeGl();
            const renderer = createSwirlRenderer(canvasWith(gl), rainCanvas(10, 10))!;

            renderer.render({ strength: 0, cover: 0 });
            renderer.dispose();

            expect(calls.deleteTexture).toHaveBeenCalledTimes(3);
            expect(calls.deleteFramebuffer).toHaveBeenCalledTimes(2);
            expect(calls.deleteProgram).toHaveBeenCalledTimes(2);
            expect(loseContext).toHaveBeenCalledTimes(1);
        });

        it("copes with a context that cannot be lost", () => {
            const { gl } = fakeGl({ hasLoseContext: false });
            const renderer = createSwirlRenderer(canvasWith(gl), rainCanvas(10, 10))!;

            expect(() => renderer.dispose()).not.toThrow();
        });
    });
});
