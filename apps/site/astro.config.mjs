import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

const indexing =
  process.env.PUBLIC_SITE_INDEXING === "1" ||
  process.env.PUBLIC_SITE_INDEXING === "true";
const site = process.env.PUBLIC_SITE_ORIGIN || "http://localhost:4321";

export default defineConfig({
  site,
  output: "static",
  integrations: indexing ? [sitemap()] : [],
  server: {
    host: true,
    port: 4321,
  },
});
