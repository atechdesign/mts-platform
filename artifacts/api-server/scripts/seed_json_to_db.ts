import { runJsonImport } from "./import-json-to-db.ts";

runJsonImport().catch((error: unknown) => {
  if (error instanceof Error) {
    console.error("Seeding failed:", error.message);
  } else {
    console.error("Seeding failed:", error);
  }

  process.exit(1);
});
