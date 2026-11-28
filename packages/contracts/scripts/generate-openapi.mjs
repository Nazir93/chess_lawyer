import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  ErrorBodySchema,
  HealthLiveResponseSchema,
  HealthReadyResponseSchema,
} from "../dist/index.js";

const root = dirname(fileURLToPath(import.meta.url));
const outPath = join(root, "../openapi.json");

function schema(name, zodSchema) {
  const json = z.toJSONSchema(zodSchema);
  delete json.$schema;
  return json;
}

const doc = {
  openapi: "3.1.0",
  info: {
    title: "Lawyer Chess Club API",
    version: "0.0.0",
  },
  paths: {
    "/live": {
      get: {
        summary: "Liveness probe",
        responses: {
          200: {
            description: "Process is up",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/HealthLiveResponse" },
              },
            },
          },
        },
      },
    },
    "/ready": {
      get: {
        summary: "Readiness probe",
        responses: {
          200: {
            description: "PostgreSQL is reachable",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/HealthReadyResponse" },
              },
            },
          },
          503: {
            description: "Dependency unavailable",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorBody" },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      HealthLiveResponse: schema("HealthLiveResponse", HealthLiveResponseSchema),
      HealthReadyResponse: schema("HealthReadyResponse", HealthReadyResponseSchema),
      ErrorBody: schema("ErrorBody", ErrorBodySchema),
    },
  },
};

writeFileSync(outPath, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
console.log(`wrote ${outPath}`);
