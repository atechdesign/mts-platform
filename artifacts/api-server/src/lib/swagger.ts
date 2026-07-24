import fs from "fs";
import path from "path";
import {
  Router,
  type IRouter,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import swaggerUi from "swagger-ui-express";
import YAML from "yaml";

// __PROD_API_SPEC_PATH__ is injected by esbuild at build time with the
// absolute path to artifacts/api-server/api-spec/openapi.yaml. The bundled
// prod entrypoint (dist/index.cjs) is run with the repo root as cwd, so a
// process.cwd()-relative lookup resolves to the wrong directory in
// production; falls back to process.cwd()/api-spec for development, where
// the dev script's cwd is artifacts/api-server.
declare const __PROD_API_SPEC_PATH__: string | undefined;
const SPEC_PATH =
  typeof __PROD_API_SPEC_PATH__ !== "undefined"
    ? __PROD_API_SPEC_PATH__
    : path.resolve(process.cwd(), "api-spec", "openapi.yaml");

function loadSpec(): Record<string, unknown> {
  const raw = fs.readFileSync(SPEC_PATH, "utf-8");
  return YAML.parse(raw) as Record<string, unknown>;
}

export function createSwaggerRouter(): IRouter {
  const router = Router();

  // In dev, reload the spec on every request so edits to openapi.yaml show up
  // without restarting the server. In prod, load once at boot.
  const isDev = process.env["NODE_ENV"] !== "production";
  const cachedSpec = isDev ? null : loadSpec();
  const getSpec = (): Record<string, unknown> => cachedSpec ?? loadSpec();

  router.get("/api-docs.json", (_req, res) => {
    res.json(getSpec());
  });

  router.get("/api-docs.yaml", (_req, res) => {
    res.type("text/yaml").send(fs.readFileSync(SPEC_PATH, "utf-8"));
  });

  router.use(
    "/api-docs",
    swaggerUi.serve,
    // swaggerUi.setup accepts a function-style spec via `swaggerOptions.url`
    // only for hosted specs; for inline reload we pass a fresh object each
    // request by wrapping setup in middleware.
    (req: Request, res: Response, next: NextFunction) => {
      const handler = swaggerUi.setup(getSpec(), {
        explorer: true,
        customSiteTitle: "MTS API Docs",
      });
      return handler(req, res, next);
    },
  );

  return router;
}
