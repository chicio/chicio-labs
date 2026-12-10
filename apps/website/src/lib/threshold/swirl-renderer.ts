import { copyFragmentSource, swirlFragmentSource, vertexShaderSource } from "./shaders";
import { swirlSizeFor } from "./swirl-size";

export interface SwirlFrame {
    /** From 0 (the rain as it falls) to 1 (fully wound). */
    strength: number;
    /** From 0 (nothing) to 1 (all black). */
    cover: number;
}

export interface SwirlRenderer {
    /**
     * Draws one frame. The first call freezes the rain canvas as it is then, and every later call twists
     * that frozen frame: render only from the moment the swirl should start.
     */
    render: (frame: SwirlFrame) => void;
    dispose: () => void;
}

interface Target {
    texture: WebGLTexture;
    framebuffer: WebGLFramebuffer;
}

const compile = (gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null => {
    const shader = gl.createShader(type);

    if (!shader) {
        return null;
    }

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
};

const link = (gl: WebGL2RenderingContext, fragmentSource: string): WebGLProgram | null => {
    const vertex = compile(gl, gl.VERTEX_SHADER, vertexShaderSource);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();

    if (!vertex || !fragment || !program) {
        return null;
    }

    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);

    return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
};

const createTexture = (gl: WebGL2RenderingContext): WebGLTexture | null => {
    const texture = gl.createTexture();

    if (!texture) {
        return null;
    }

    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);

    return texture;
};

const createTarget = (gl: WebGL2RenderingContext, width: number, height: number): Target | null => {
    const texture = createTexture(gl);
    const framebuffer = gl.createFramebuffer();

    if (!texture || !framebuffer) {
        return null;
    }

    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    return { texture, framebuffer };
};

const deleteTarget = (gl: WebGL2RenderingContext, target: Target) => {
    gl.deleteTexture(target.texture);
    gl.deleteFramebuffer(target.framebuffer);
};

/**
 * The Threshold's swirl on a WebGL2 canvas: the rain canvas is uploaded as a texture once, a frozen frame
 * (on the first `render`), and every frame that frame is twisted into one of two textures that
 * take turns (ping-pong), the other holding the previous frame for the trails, then the result is copied
 * to the screen under the black cover. Everything is drawn at half the device-pixel size of the viewport
 * and scaled up by CSS.
 * Returns null where WebGL2 or the shaders are unavailable, so the caller falls back to a crossfade.
 */
export const createSwirlRenderer = (canvas: HTMLCanvasElement, rain: HTMLCanvasElement): SwirlRenderer | null => {
    const gl = canvas.getContext("webgl2");

    if (!gl) {
        return null;
    }

    const swirlProgram = link(gl, swirlFragmentSource);
    const copyProgram = link(gl, copyFragmentSource);
    const rainTexture = createTexture(gl);

    if (!swirlProgram || !copyProgram || !rainTexture) {
        return null;
    }

    const swirlUniforms = {
        rain: gl.getUniformLocation(swirlProgram, "uRain"),
        previous: gl.getUniformLocation(swirlProgram, "uPrevious"),
        resolution: gl.getUniformLocation(swirlProgram, "uResolution"),
        strength: gl.getUniformLocation(swirlProgram, "uStrength"),
    };
    const copyUniforms = {
        source: gl.getUniformLocation(copyProgram, "uSource"),
        cover: gl.getUniformLocation(copyProgram, "uCover"),
    };

    let targets: [Target, Target] | null = null;
    let width = 0;
    let height = 0;
    let current = 0;
    let captured = false;

    const releaseTargets = () => {
        if (targets) {
            deleteTarget(gl, targets[0]);
            deleteTarget(gl, targets[1]);
            targets = null;
        }
    };

    const fit = (): boolean => {
        if (rain.width === 0 || rain.height === 0) {
            return false;
        }

        const size = swirlSizeFor(rain, globalThis.devicePixelRatio);

        if (targets && size.width === width && size.height === height) {
            return true;
        }

        releaseTargets();
        width = size.width;
        height = size.height;
        canvas.width = width;
        canvas.height = height;

        const first = createTarget(gl, width, height);
        const second = createTarget(gl, width, height);

        if (!first || !second) {
            return false;
        }

        targets = [first, second];
        current = 0;

        return true;
    };

    const render = ({ strength, cover }: SwirlFrame) => {
        if (!fit() || !targets) {
            return;
        }

        if (!captured) {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, rainTexture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, rain);
            captured = true;
        }

        const previous = targets[current];
        const next = targets[1 - current];

        gl.viewport(0, 0, width, height);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, rainTexture);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, previous.texture);

        gl.bindFramebuffer(gl.FRAMEBUFFER, next.framebuffer);
        gl.useProgram(swirlProgram);
        gl.uniform1i(swirlUniforms.rain, 0);
        gl.uniform1i(swirlUniforms.previous, 1);
        gl.uniform2f(swirlUniforms.resolution, width, height);
        gl.uniform1f(swirlUniforms.strength, strength);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, next.texture);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.useProgram(copyProgram);
        gl.uniform1i(copyUniforms.source, 0);
        gl.uniform1f(copyUniforms.cover, cover);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        current = 1 - current;
    };

    const dispose = () => {
        releaseTargets();
        gl.deleteTexture(rainTexture);
        gl.deleteProgram(swirlProgram);
        gl.deleteProgram(copyProgram);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
    };

    return { render, dispose };
};
