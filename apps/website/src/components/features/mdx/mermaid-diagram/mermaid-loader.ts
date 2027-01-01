import type { Mermaid } from "mermaid";

let instance: Promise<Mermaid> | null = null;
let renderCounter = 0;

export const nextMermaidId = (): string => `mermaid-${++renderCounter}`;

export const loadMermaid = (): Promise<Mermaid> => {
    if (!instance) {
        instance = Promise.all([import("mermaid"), import("@mermaid-js/plugin-html-labels")]).then(async (modules) => {
            const [{ default: mermaid }, { htmlLabels }] = modules;
            mermaid.initialize({
                startOnLoad: false,
                theme: "base",
                themeVariables: {
                    fontFamily: '"trebuchet ms", verdana, arial, sans-serif',
                    primaryColor: "#002a00",
                    primaryTextColor: "#E8FFE8",
                    primaryBorderColor: "#00FF41",
                    lineColor: "#00CC33",
                    secondaryColor: "#003300",
                    tertiaryColor: "#001a00",
                    background: "transparent",
                    mainBkg: "#002a00",
                    nodeBorder: "#00FF41",
                    clusterBkg: "#052e05",
                    clusterBorder: "#00CC33",
                    titleColor: "#00FF41",
                    edgeLabelBackground: "#001100",
                    attributeBackgroundColorEven: "#002a00",
                    attributeBackgroundColorOdd: "#003300",
                },
            });
            // Mermaid 13 draws labels as SVG text and prints most HTML tags as written: the Posts' labels need the plugin.
            await mermaid.registerPlugins([htmlLabels]);
            return mermaid;
        });
    }
    return instance;
};
