export const owners = [
    { name: "Website", color: "#15ee76" },
    { name: "Labs Catalog", color: "#13ceff" },
    { name: "Mutation Testing", color: "#ff2545" },
    { name: "Agent Tooling", color: "#3166ff" },
    { name: "Labs Hub", color: "#ffce18" },
    { name: "Matrix Design System", color: "#bd52ff" },
    { name: "Chicio Labs", color: "#15ebbc" },
];

export function position(index: number) {
    const angle = (2 * Math.PI * index) / owners.length;
    return { x: Math.sin(angle) * 3, y: Math.cos(angle) * 3 };
}

export function framingDistance(aspect: number) {
    return Math.max(12.7, 10.4 / aspect);
}
