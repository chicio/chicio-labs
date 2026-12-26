module.exports = {
    forbidden: [
        { name: "pure-domain", severity: "error", from: { path: "^src/domain/" }, to: { pathNot: "^src/domain/" } },
        {
            name: "application-depends-inward",
            severity: "error",
            from: { path: "^src/application/" },
            to: { pathNot: "^src/(application|domain)/" },
        },
        { name: "no-cycles", severity: "error", from: {}, to: { circular: true } },
        { name: "resolved-imports", severity: "error", from: {}, to: { couldNotResolve: true } },
    ],
    options: { tsPreCompilationDeps: true, doNotFollow: { path: "node_modules" } },
};
