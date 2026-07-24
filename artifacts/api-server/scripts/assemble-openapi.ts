import fs from "fs";
import path from "path";
import YAML from "yaml";

const root = path.resolve(import.meta.dirname, "..");
const specDir = path.join(root, "api-spec");
const fragmentsDir = path.join(specDir, "fragments");
const mainPath = path.join(specDir, "openapi.yaml");

type AnyObj = Record<string, any>;

function loadYaml(p: string): AnyObj {
  return YAML.parse(fs.readFileSync(p, "utf-8")) as AnyObj;
}

const main = loadYaml(mainPath);
main.paths ??= {};
main.components ??= {};
main.components.schemas ??= {};

const seenOps = new Map<string, string>(); // operationId → fragment
const seenPaths = new Map<string, string>();
const seenSchemas = new Map<string, string>();
const seenResponses = new Map<string, string>();
const seenParameters = new Map<string, string>();
const collisions: string[] = [];

// seed seenOps / seenPaths / seenSchemas with main's existing entries
for (const [pth, methods] of Object.entries(main.paths as AnyObj)) {
  seenPaths.set(pth, "main");
  for (const [m, op] of Object.entries(methods as AnyObj)) {
    if (
      ["get", "post", "put", "patch", "delete", "head", "options"].includes(m)
    ) {
      const opId = (op as AnyObj).operationId as string | undefined;
      if (opId) seenOps.set(opId, "main");
    }
  }
}
for (const name of Object.keys(main.components.schemas as AnyObj)) {
  seenSchemas.set(name, "main");
}
for (const name of Object.keys(
  (main.components.responses ?? {}) as AnyObj,
)) {
  seenResponses.set(name, "main");
}
for (const name of Object.keys(
  (main.components.parameters ?? {}) as AnyObj,
)) {
  seenParameters.set(name, "main");
}

const fragmentFiles = fs
  .readdirSync(fragmentsDir)
  .filter((f) => f.endsWith(".yaml"))
  .sort();

let totalPaths = 0;
let totalOps = 0;
let totalSchemas = 0;

for (const file of fragmentFiles) {
  const frag = loadYaml(path.join(fragmentsDir, file));
  const label = file.replace(/\.yaml$/, "");

  // paths: merge per-path. Duplicate methods on same path are real collisions.
  if (frag.paths) {
    for (const [pth, methods] of Object.entries(frag.paths as AnyObj)) {
      totalPaths++;
      if (!main.paths[pth]) {
        main.paths[pth] = methods;
      } else {
        // merge method-by-method
        for (const [m, op] of Object.entries(methods as AnyObj)) {
          if (main.paths[pth][m]) {
            collisions.push(
              `PATH COLLISION: ${m.toUpperCase()} ${pth} already defined in ${seenPaths.get(
                pth,
              )}, skipping copy from ${label}`,
            );
          } else {
            main.paths[pth][m] = op;
          }
        }
      }
      seenPaths.set(pth, seenPaths.get(pth) ?? label);
      for (const [m, op] of Object.entries(methods as AnyObj)) {
        if (
          ["get", "post", "put", "patch", "delete", "head", "options"].includes(
            m,
          )
        ) {
          totalOps++;
          const opId = (op as AnyObj).operationId as string | undefined;
          if (opId) {
            if (seenOps.has(opId)) {
              const orig = seenOps.get(opId)!;
              if (orig !== label) {
                // rename in fragment by suffixing with label slug
                const safe = label.replace(/[^a-z0-9]/gi, "");
                const newId = `${opId}_${safe}`;
                (op as AnyObj).operationId = newId;
                collisions.push(
                  `OPID COLLISION: ${opId} from ${label} duplicates ${orig}; renamed to ${newId}`,
                );
                seenOps.set(newId, label);
              }
            } else {
              seenOps.set(opId, label);
            }
          }
        }
      }
    }
  }

  // schemas
  if (frag.schemas) {
    for (const [name, schema] of Object.entries(frag.schemas as AnyObj)) {
      totalSchemas++;
      if (seenSchemas.has(name)) {
        const orig = seenSchemas.get(name)!;
        if (orig !== label) {
          collisions.push(
            `SCHEMA COLLISION: ${name} from ${label} duplicates ${orig}; keeping ${orig} version`,
          );
        }
      } else {
        main.components.schemas[name] = schema;
        seenSchemas.set(name, label);
      }
    }
  }

  // responses (fragments rarely have these but support it)
  if (frag.responses) {
    main.components.responses ??= {};
    for (const [name, resp] of Object.entries(frag.responses as AnyObj)) {
      if (seenResponses.has(name)) {
        collisions.push(
          `RESPONSE COLLISION: ${name} from ${label} duplicates ${seenResponses.get(
            name,
          )}; keeping original`,
        );
      } else {
        main.components.responses[name] = resp;
        seenResponses.set(name, label);
      }
    }
  }

  if (frag.parameters) {
    main.components.parameters ??= {};
    for (const [name, p] of Object.entries(frag.parameters as AnyObj)) {
      if (seenParameters.has(name)) {
        collisions.push(
          `PARAMETER COLLISION: ${name} from ${label} duplicates ${seenParameters.get(
            name,
          )}; keeping original`,
        );
      } else {
        main.components.parameters[name] = p;
        seenParameters.set(name, label);
      }
    }
  }
}

// sort paths for stability
const sortedPaths: AnyObj = {};
for (const k of Object.keys(main.paths as AnyObj).sort()) {
  sortedPaths[k] = (main.paths as AnyObj)[k];
}
main.paths = sortedPaths;

// sort schemas alphabetically (keep shared ones at top by re-ordering)
const sortedSchemas: AnyObj = {};
for (const k of Object.keys(main.components.schemas as AnyObj).sort()) {
  sortedSchemas[k] = (main.components.schemas as AnyObj)[k];
}
main.components.schemas = sortedSchemas;

fs.writeFileSync(mainPath, YAML.stringify(main, { lineWidth: 0 }));

console.log(`Fragments processed: ${fragmentFiles.length}`);
console.log(`Total paths merged: ${totalPaths}`);
console.log(`Total operations merged: ${totalOps}`);
console.log(`Total schema defs encountered: ${totalSchemas}`);
console.log(
  `Final spec: ${Object.keys(main.paths).length} paths, ${
    Object.keys(main.components.schemas).length
  } schemas`,
);
if (collisions.length) {
  console.log(`\nCollisions (${collisions.length}):`);
  for (const c of collisions) console.log(`  - ${c}`);
} else {
  console.log("\nNo collisions");
}
