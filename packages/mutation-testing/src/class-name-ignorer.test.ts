import { parse } from "@babel/parser";
import traverseModule, { type NodePath } from "@babel/traverse";
import { describe, expect, it } from "vitest";
import { classNameIgnorer, CLASS_NAME_IGNORER_NAME, strykerPlugins } from "./class-name-ignorer";

type Traverse = typeof traverseModule;

const traverse: Traverse = (traverseModule as unknown as { default?: Traverse }).default ?? traverseModule;

/**
 * Walks the code the way Stryker's instrumenter does (every node entered once) and reports, for each string literal,
 * template chunk and JSX text, whether the ignorer would skip it. Keyed by the node's text.
 */
const ignoredByText = (code: string): Record<string, boolean> => {
    const result: Record<string, boolean> = {};
    const record = (text: string, path: NodePath): void => {
        result[text] = classNameIgnorer.shouldIgnore(path as never) !== undefined;
    };

    traverse(parse(code, { sourceType: "module", plugins: ["jsx", "typescript"] }), {
        StringLiteral: (path) => record(path.node.value, path),
        TemplateElement: (path) => record(path.node.value.raw, path),
        JSXText: (path) => record(path.node.value.trim(), path),
    });

    return result;
};

describe("classNameIgnorer", () => {
    describe("inside a className attribute", () => {
        it("ignores a string literal value", () => {
            expect(ignoredByText(`const a = <div className="flex gap-2" />;`)).toEqual({ "flex gap-2": true });
        });

        it("ignores the chunks and the conditional of a template literal", () => {
            const code = 'const a = <div className={`base ${open ? "is-open" : "is-closed"} tail`} />;';

            expect(ignoredByText(code)).toEqual({
                "base ": true,
                "is-open": true,
                "is-closed": true,
                " tail": true,
            });
        });

        it("ignores a nested element's own className too", () => {
            expect(ignoredByText(`const a = <ul>{items.map(() => <li className="item" />)}</ul>;`)).toEqual({
                item: true,
            });
        });
    });

    describe("everything else", () => {
        it("does not ignore an aria-label, which is visible to assistive technology", () => {
            expect(ignoredByText(`const a = <button aria-label="Close menu" />;`)).toEqual({ "Close menu": false });
        });

        it("does not ignore JSX text", () => {
            expect(ignoredByText(`const a = <p>Hello there</p>;`)).toEqual({ "Hello there": false });
        });

        it("does not ignore a string in a store", () => {
            expect(ignoredByText(`const useStore = () => ({ status: "idle" });`)).toEqual({ idle: false });
        });

        it("does not ignore a model id in a config object", () => {
            expect(ignoredByText(`export const config = { model: "openai/gpt-oss-120b" };`)).toEqual({
                "openai/gpt-oss-120b": false,
            });
        });

        it("does not ignore another attribute whose name merely contains className", () => {
            expect(ignoredByText(`const a = <Panel panelClassName="p-4" />;`)).toEqual({ "p-4": false });
        });

        it("does not ignore a namespaced attribute", () => {
            expect(ignoredByText(`const a = <svg xlink:className="x" />;`)).toEqual({ x: false });
        });

        it("keeps mutating the code around a className", () => {
            const result = ignoredByText(`const a = <p className="x" title="Title">{open ? "shown" : "hidden"}</p>;`);

            expect(result).toEqual({ x: true, Title: false, shown: false, hidden: false });
        });
    });

    describe("the plugin", () => {
        it("registers the ignorer under the name the base config lists", () => {
            expect(strykerPlugins).toHaveLength(1);
            expect(strykerPlugins[0]?.name).toBe(CLASS_NAME_IGNORER_NAME);
            expect(strykerPlugins[0]?.value).toBe(classNameIgnorer);
        });
    });
});
