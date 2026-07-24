import fs from "fs";
import path from "path";

// __PROD_DATA_DIR__ is injected by esbuild at build time with the absolute path
// to artifacts/api-server/data/. Falls back to process.cwd()/data for development.
declare const __PROD_DATA_DIR__: string | undefined;
const DATA_DIR = (() => {
  if (process.env.DATA_DIR)
    return path.resolve(process.cwd(), process.env.DATA_DIR);
  if (typeof __PROD_DATA_DIR__ !== "undefined") return __PROD_DATA_DIR__;
  return path.resolve(process.cwd(), "data");
})();

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readJson<T>(filename: string, defaultValue: T): T {
  ensureDir();
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) {
    return defaultValue;
  }

  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw) as T;
  } catch (err) {
    throw new Error(
      `Failed to read JSON file "${filename}": ${(err as Error).message}`,
    );
  }
}

export function writeJson<T>(filename: string, data: T): void {
  ensureDir();
  const filePath = path.join(DATA_DIR, filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}
