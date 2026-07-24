/**
 * Seed default role display labels for login roles.
 *
 * Safe to re-run:
 * - Inserts missing role_permissions rows with empty menu/module access.
 * - Preserves existing display labels and menu/module access.
 * - Fills only blank display_name_lao/display_name_en values on existing rows.
 *
 * Run: tsx --env-file=.env scripts/seed-role-display-labels.ts
 */
import { pool } from "../src/db";
import { DEFAULT_ROLE_DISPLAY_LABELS } from "../src/lib/roleDisplayDefaults";

async function main() {
  const client = await pool.connect();
  const stats = {
    inserted: 0,
    filled: 0,
    preserved: 0,
  };

  try {
    await client.query("BEGIN");

    for (const label of DEFAULT_ROLE_DISPLAY_LABELS) {
      const existing = await client.query<{
        role_name: string;
        display_name_lao: string | null;
        display_name_en: string | null;
      }>(
        `SELECT role_name, display_name_lao, display_name_en
           FROM role_permissions
          WHERE role_name = $1
          LIMIT 1`,
        [label.roleName],
      );

      if (existing.rowCount === 0) {
        await client.query(
          `INSERT INTO role_permissions
             (role_name, display_name_lao, display_name_en, module_access, menu_access, is_system)
           VALUES ($1, $2, $3, '[]'::jsonb, '[]'::jsonb, $4)`,
          [
            label.roleName,
            label.displayNameLao,
            label.displayNameEn,
            label.isSystem,
          ],
        );
        stats.inserted += 1;
        console.log(`[role-display] inserted ${label.roleName}`);
        continue;
      }

      const row = existing.rows[0];
      const nextLao =
        (row.display_name_lao || "").trim() || label.displayNameLao;
      const nextEn = (row.display_name_en || "").trim() || label.displayNameEn;

      if (
        nextLao !== row.display_name_lao ||
        nextEn !== row.display_name_en
      ) {
        await client.query(
          `UPDATE role_permissions
              SET display_name_lao = $2,
                  display_name_en = $3,
                  updated_at = NOW()
            WHERE role_name = $1`,
          [label.roleName, nextLao, nextEn],
        );
        stats.filled += 1;
        console.log(`[role-display] filled blank label for ${label.roleName}`);
      } else {
        stats.preserved += 1;
      }
    }

    await client.query("COMMIT");
    console.log(
      `[role-display] OK inserted=${stats.inserted} filled=${stats.filled} preserved=${stats.preserved}`,
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[role-display] FAILED", error);
  process.exit(1);
});
