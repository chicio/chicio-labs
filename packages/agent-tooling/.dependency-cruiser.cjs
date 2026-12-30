function boundaries(name) {
    const root = "^src/" + name + "/";
    return [
        { name: name + "-pure-domain", from: { path: root + "domain/" }, to: { pathNot: root + "domain/" } },
        {
            name: name + "-application-depends-inward",
            from: { path: root + "application/" },
            to: { pathNot: root + "(domain|application)/" },
        },
        { name: name + "-isolated", from: { path: root }, to: { path: "^src/", pathNot: root } },
    ].map((rule) => ({ ...rule, severity: "error" }));
}

module.exports = {
    forbidden: [
        ...boundaries("generation"),
        ...boundaries("knowledge"),
        { name: "no-cycles", severity: "error", from: {}, to: { circular: true } },
        { name: "resolved-imports", severity: "error", from: {}, to: { couldNotResolve: true } },
    ],
    options: { tsPreCompilationDeps: true, doNotFollow: { path: "node_modules" } },
};
