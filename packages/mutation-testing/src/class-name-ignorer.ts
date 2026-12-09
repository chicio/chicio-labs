import type { Ignorer } from "@stryker-mutator/api/ignore";
import { declareValuePlugin, PluginKind } from "@stryker-mutator/api/plugin";
import type { NodePath } from "@babel/traverse";

export const CLASS_NAME_IGNORER_NAME = "className";

const IGNORE_REASON = "Tailwind class lists are styling, not behaviour: a surviving mutant there says nothing.";

const isClassNameAttribute = (path: NodePath): boolean =>
    path.isJSXAttribute() && path.node.name.type === "JSXIdentifier" && path.node.name.name === "className";

/**
 * Ignores every node inside a JSX `className` attribute (string literals, template literals, the conditionals of
 * an expression container). Stryker's bookkeeper skips the whole subtree of the first node that gets a reason, so
 * the attribute itself is enough, but the ancestors are walked too to answer for any node the same way.
 */
export const classNameIgnorer: Ignorer = {
    shouldIgnore: (path) => ((path as unknown as NodePath).find(isClassNameAttribute) ? IGNORE_REASON : undefined),
};

export const strykerPlugins = [declareValuePlugin(PluginKind.Ignore, CLASS_NAME_IGNORER_NAME, classNameIgnorer)];
