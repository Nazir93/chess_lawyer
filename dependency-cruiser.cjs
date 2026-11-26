/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "modules-only-via-index",
      comment: "A module may import another module only through its public index.ts",
      severity: "error",
      from: { path: "^apps/server/src/modules/([^/]+)/.+" },
      to: {
        path: "^apps/server/src/modules/([^/]+)/(?!index\\.ts$).+",
        pathNot: "^apps/server/src/modules/$1/",
      },
    },
    {
      name: "domain-no-nestjs-or-db",
      severity: "error",
      from: { path: "^apps/server/src/modules/[^/]+/domain/" },
      to: {
        path: "(node_modules/@nestjs|node_modules/pg|node_modules/drizzle|/infra/)",
      },
    },
    {
      name: "no-server-in-clients",
      severity: "error",
      from: { path: "^apps/(web|admin|site)/" },
      to: { path: "^apps/server/" },
    },
    {
      name: "no-clients-in-server",
      severity: "error",
      from: { path: "^apps/server/" },
      to: { path: "^apps/(web|admin|site)/" },
    },
    {
      name: "packages-no-apps",
      severity: "error",
      from: { path: "^packages/" },
      to: { path: "^apps/" },
    },
  ],
  options: {
    doNotFollow: {
      path: "node_modules",
    },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default"],
    },
  },
};
