import { describe, expect, it, vi } from "vitest";
import { copyFragmentSource, swirlFragmentSource, vertexShaderSource } from "./shaders";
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
    /** Methods that hand back null, as a context does when it runs out of resources. */
    nulls?: string[];
    /** The 1-based call of createFramebuffer that hands back null. */
    nullFramebufferAt?: number;
    /** The 1-based call of createShader that hands back null. */
    nullShaderAt?: number;
    /** The 1-based call of getProgramParameter that reports a failed link. */
    failLinkAt?: number;
}

/**
 * jsdom has no WebGL2, so the context is a stand-in: constants are numbers, every method records its
 * calls, and objects the renderer asks for (shaders, textures, ...) are fresh tokens.
 */
const fakeGl = ({
    compiles = true,
    links = true,
    hasLoseContext = true,
    nulls = [],
    nullFramebufferAt,
    nullShaderAt,
    failLinkAt,
}: FakeGlOptions = {}): FakeGl => {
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

    let framebuffers = 0;
    let shaders = 0;
    let linkChecks = 0;
    if (nullShaderAt !== undefined) {
        behaviours.createShader = () => (++shaders === nullShaderAt ? null : token());
    }
    if (failLinkAt !== undefined) {
        behaviours.getProgramParameter = () => ++linkChecks !== failLinkAt;
    }
    for (const name of nulls) {
        behaviours[name] = () => null;
    }
    if (nullFramebufferAt !== undefined) {
        behaviours.createFramebuffer = () => (++framebuffers === nullFramebufferAt ? null : token());
    }

    const constants = new Map<string, number>();
    const constant = (name: string) => {
        if (!constants.has(name)) {
            constants.set(name, 1000 + constants.size);
        }

        return constants.get(name);
    };
    const spy = (name: string) => (spies[name] ??= vi.fn(behaviours[name]));
    const calls = new Proxy({} as Calls, { get: (_target, property: string) => spy(property) });

    const gl = new Proxy(
        {},
        {
            get: (_target, property: string) => {
                if (property === property.toUpperCase()) {
                    return constant(property);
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

        it.each([1, 2])("returns null when shader %i of a program cannot be created", (call) => {
            expect(createSwirlRenderer(canvasWith(fakeGl({ nullShaderAt: call }).gl), rainCanvas(10, 10))).toBeNull();
        });

        it.each([1, 2])("returns null when program %i does not link", (call) => {
            expect(createSwirlRenderer(canvasWith(fakeGl({ failLinkAt: call }).gl), rainCanvas(10, 10))).toBeNull();
        });

        it("does not touch a shader that was never created", () => {
            const { gl, calls } = fakeGl({ nulls: ["createShader"] });

            createSwirlRenderer(canvasWith(gl), rainCanvas(10, 10));

            expect(calls.shaderSource).not.toHaveBeenCalled();
            expect(calls.compileShader).not.toHaveBeenCalled();
        });

        it("does not configure a texture that was never created", () => {
            const { gl, calls } = fakeGl({ nulls: ["createTexture"] });

            createSwirlRenderer(canvasWith(gl), rainCanvas(10, 10));

            expect(calls.bindTexture).not.toHaveBeenCalled();
            expect(calls.texParameteri).not.toHaveBeenCalled();
        });

        it("filters the textures linearly and wraps them mirrored", () => {
            const { gl, calls } = fakeGl();

            createSwirlRenderer(canvasWith(gl), rainCanvas(10, 10));

            const parameters = calls.texParameteri.mock.calls.map(([, name, value]) => [name, value]);

            expect(calls.bindTexture).toHaveBeenCalledWith(gl.TEXTURE_2D, expect.anything());
            expect(parameters).toEqual([
                [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
                [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
                [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT],
                [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT],
            ]);
        });

        it.each(["createShader", "createProgram", "createTexture"])(
            "returns null when %s hands back nothing",
            (name) => {
                expect(createSwirlRenderer(canvasWith(fakeGl({ nulls: [name] }).gl), rainCanvas(10, 10))).toBeNull();
            },
        );

        it("builds both programs from the shader sources and links them", () => {
            const { gl, calls } = fakeGl();

            createSwirlRenderer(canvasWith(gl), rainCanvas(10, 10));

            const sources = calls.shaderSource.mock.calls.map(([, source]) => source);

            expect(sources).toEqual([vertexShaderSource, swirlFragmentSource, vertexShaderSource, copyFragmentSource]);
            expect(calls.compileShader).toHaveBeenCalledTimes(4);
            expect(calls.attachShader).toHaveBeenCalledTimes(4);
            expect(calls.linkProgram).toHaveBeenCalledTimes(2);
        });

        it("looks up the uniforms by the names the shaders declare", () => {
            const { gl, calls } = fakeGl();

            createSwirlRenderer(canvasWith(gl), rainCanvas(10, 10));

            const names = calls.getUniformLocation.mock.calls.map(([, name]) => name as string);

            expect(names).toEqual(["uRain", "uPrevious", "uResolution", "uStrength", "uSource", "uCover"]);
            for (const name of names.slice(0, 4)) {
                expect(swirlFragmentSource).toContain(` ${name};`);
            }
            for (const name of names.slice(4)) {
                expect(copyFragmentSource).toContain(` ${name};`);
            }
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
            expect(calls.texImage2D).toHaveBeenCalledTimes(3);
            expect(calls.uniform1f).toHaveBeenCalledWith(expect.anything(), 0.5);
            expect(calls.uniform1f).toHaveBeenCalledWith(expect.anything(), 0.25);
            expect(calls.uniform2f).toHaveBeenCalledWith(expect.anything(), 320, 180);
            expect(calls.bindFramebuffer).toHaveBeenLastCalledWith(expect.anything(), null);
        });

        it("starts each render target as an empty black texture attached to its own framebuffer", () => {
            const { gl, calls } = fakeGl();
            const renderer = createSwirlRenderer(canvasWith(gl), rainCanvas(640, 360))!;

            renderer.render({ strength: 0, cover: 0 });

            expect(calls.texImage2D).toHaveBeenCalledWith(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                320,
                180,
                0,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                null,
            );
            expect(calls.framebufferTexture2D).toHaveBeenCalledTimes(2);
            expect(calls.framebufferTexture2D).toHaveBeenCalledWith(
                gl.FRAMEBUFFER,
                gl.COLOR_ATTACHMENT0,
                gl.TEXTURE_2D,
                expect.anything(),
                0,
            );
            expect(calls.bindFramebuffer).toHaveBeenCalledTimes(4);
            expect(calls.bindFramebuffer).toHaveBeenCalledWith(gl.FRAMEBUFFER, expect.anything());
            expect(calls.clearColor).toHaveBeenCalledTimes(2);
            expect(calls.clearColor).toHaveBeenCalledWith(0, 0, 0, 1);
            expect(calls.clear).toHaveBeenCalledTimes(2);
            expect(calls.clear).toHaveBeenCalledWith(gl.COLOR_BUFFER_BIT);
        });

        it("sizes its canvas to half the device-pixel size of the viewport the rain was drawn for", () => {
            const canvas = canvasWith(fakeGl().gl);
            const renderer = createSwirlRenderer(canvas, rainCanvas(640, 360))!;

            renderer.render({ strength: 0, cover: 0 });

            expect(canvas.width).toBe(320);
            expect(canvas.height).toBe(180);
        });

        it.each([
            [1, 640, 360, 320, 180],
            [2, 1280, 720, 640, 360],
            [3, 1920, 1080, 640, 360],
        ])("at a device pixel ratio of %s, draws at min(ratio, 2) / 2 of the CSS size", (ratio, rainW, rainH, w, h) => {
            vi.stubGlobal("devicePixelRatio", ratio);
            const { gl, calls } = fakeGl();
            const canvas = canvasWith(gl);
            const renderer = createSwirlRenderer(canvas, rainCanvas(rainW, rainH))!;

            renderer.render({ strength: 0, cover: 0 });

            expect(canvas.width).toBe(w);
            expect(canvas.height).toBe(h);
            expect(calls.viewport).toHaveBeenCalledWith(0, 0, w, h);
            expect(calls.texImage2D).toHaveBeenCalledWith(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                w,
                h,
                0,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                null,
            );

            vi.unstubAllGlobals();
        });

        it("uploads the rain canvas once, the first time it draws, however many frames follow", () => {
            const { gl, calls } = fakeGl();
            const rain = rainCanvas(640, 360);
            const renderer = createSwirlRenderer(canvasWith(gl), rain)!;
            const uploads = () => calls.texImage2D.mock.calls.filter(([, , , , , source]) => source === rain);

            expect(uploads()).toHaveLength(0);

            for (let frame = 0; frame < 60; frame++) {
                renderer.render({ strength: frame / 60, cover: 0 });
            }

            expect(uploads()).toHaveLength(1);
        });

        it("uploads the frozen frame into the rain texture on unit 0, not into whatever was bound last", () => {
            const { gl, calls } = fakeGl();
            const rain = rainCanvas(640, 360);
            const renderer = createSwirlRenderer(canvasWith(gl), rain)!;
            const order: string[] = [];

            const rainTexture = calls.createTexture.mock.results[0].value;
            calls.bindTexture.mockImplementation((_target: unknown, texture: unknown) => {
                order.push(texture === rainTexture ? "bind-rain-texture" : "bind-other");
            });
            calls.activeTexture.mockImplementation((unit: unknown) => {
                order.push(unit === gl.TEXTURE0 ? "unit-0" : "unit-other");
            });
            calls.texImage2D.mockImplementation((...args: unknown[]) => {
                if (args.includes(rain)) {
                    order.push("upload-rain");
                }
            });

            renderer.render({ strength: 0, cover: 0 });

            const upload = order.indexOf("upload-rain");

            expect(upload).toBeGreaterThan(1);
            expect(order.slice(upload - 2, upload)).toEqual(["unit-0", "bind-rain-texture"]);
        });

        it("keeps the frozen frame when the rain canvas changes size", () => {
            const { gl, calls } = fakeGl();
            const rain = rainCanvas(640, 360);
            const renderer = createSwirlRenderer(canvasWith(gl), rain)!;
            const uploads = () => calls.texImage2D.mock.calls.filter(([, , , , , source]) => source === rain);

            renderer.render({ strength: 0, cover: 0 });
            rain.width = 800;
            renderer.render({ strength: 0.5, cover: 0 });

            expect(uploads()).toHaveLength(1);
        });

        it("does not freeze a rain canvas that has no size yet, and freezes it once it has", () => {
            const { gl, calls } = fakeGl();
            const rain = rainCanvas(0, 0);
            const renderer = createSwirlRenderer(canvasWith(gl), rain)!;
            const uploads = () => calls.texImage2D.mock.calls.filter(([, , , , , source]) => source === rain);

            renderer.render({ strength: 0, cover: 0 });

            expect(uploads()).toHaveLength(0);

            Object.assign(rain, { width: 10, height: 10 });
            renderer.render({ strength: 0, cover: 0 });

            expect(uploads()).toHaveLength(1);
        });

        it.each([
            [0, 0],
            [0, 10],
            [10, 0],
        ])("draws nothing while the rain canvas is %i by %i", (width, height) => {
            const { gl, calls } = fakeGl();
            const renderer = createSwirlRenderer(canvasWith(gl), rainCanvas(width, height))!;

            renderer.render({ strength: 1, cover: 0 });

            expect(calls.drawArrays).not.toHaveBeenCalled();
        });

        it("stops drawing when the rain canvas loses its size after it has drawn", () => {
            const { gl, calls } = fakeGl();
            const rain = rainCanvas(10, 10);
            const renderer = createSwirlRenderer(canvasWith(gl), rain)!;

            renderer.render({ strength: 0, cover: 0 });
            const draws = calls.drawArrays.mock.calls.length;
            rain.width = 0;
            renderer.render({ strength: 0, cover: 0 });

            expect(calls.drawArrays).toHaveBeenCalledTimes(draws);
        });

        it("uses the viewport of the swirl's own size and the two programs in turn, with textures 0 and 1", () => {
            const { gl, calls } = fakeGl();
            const renderer = createSwirlRenderer(canvasWith(gl), rainCanvas(640, 360))!;

            renderer.render({ strength: 0.5, cover: 0.25 });

            const programs = calls.useProgram.mock.calls.map(([program]) => program);

            expect(calls.viewport).toHaveBeenCalledWith(0, 0, 320, 180);
            expect(programs).toHaveLength(2);
            expect(programs[0]).not.toBe(programs[1]);
            expect(calls.uniform1i.mock.calls.map(([, unit]) => unit)).toEqual([0, 1, 0]);
        });

        it("freezes the rain on the first frame only, then draws: bind it, swirl into the next texture, copy it", () => {
            const { gl, calls } = fakeGl();
            const renderer = createSwirlRenderer(canvasWith(gl), rainCanvas(10, 10))!;
            const order: string[] = [];

            renderer.render({ strength: 0, cover: 0 });

            for (const name of [
                "viewport",
                "activeTexture",
                "bindTexture",
                "texImage2D",
                "bindFramebuffer",
                "useProgram",
                "drawArrays",
            ]) {
                calls[name].mockImplementation(() => {
                    order.push(name);
                });
            }

            renderer.render({ strength: 0.5, cover: 0.25 });

            expect(order).toEqual([
                "viewport",
                "activeTexture",
                "bindTexture",
                "activeTexture",
                "bindTexture",
                "bindFramebuffer",
                "useProgram",
                "drawArrays",
                "activeTexture",
                "bindTexture",
                "bindFramebuffer",
                "useProgram",
                "drawArrays",
            ]);
        });

        it.each([1, 2])("draws nothing when render target %i cannot be created", (call) => {
            const { gl, calls } = fakeGl({ nullFramebufferAt: call });
            const renderer = createSwirlRenderer(canvasWith(gl), rainCanvas(10, 10))!;

            renderer.render({ strength: 0, cover: 0 });

            expect(calls.drawArrays).not.toHaveBeenCalled();
        });

        it("rebuilds its textures when only the height of the rain canvas changes", () => {
            const { gl, calls } = fakeGl();
            const rain = rainCanvas(10, 10);
            const renderer = createSwirlRenderer(canvasWith(gl), rain)!;

            renderer.render({ strength: 0, cover: 0 });
            rain.height = 20;
            renderer.render({ strength: 0, cover: 0 });

            expect(calls.deleteTexture).toHaveBeenCalledTimes(2);
            expect(calls.uniform2f).toHaveBeenLastCalledWith(expect.anything(), 5, 10);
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
            expect(calls.uniform2f).toHaveBeenLastCalledWith(expect.anything(), 10, 5);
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
            expect(calls.getExtension).toHaveBeenCalledWith("WEBGL_lose_context");
        });

        it("copes with a context that cannot be lost", () => {
            const { gl } = fakeGl({ hasLoseContext: false });
            const renderer = createSwirlRenderer(canvasWith(gl), rainCanvas(10, 10))!;

            expect(() => renderer.dispose()).not.toThrow();
        });
    });
});
