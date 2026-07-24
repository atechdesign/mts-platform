-- Add employee_id column to system_users (links to hr_employees.id)
-- The Drizzle schema declared `employeeId: integer("employee_id")` but no
-- prior migration created the column, so the runtime SQL `su.employee_id`
-- in /api/system-users fails with "column su.employee_id does not exist".

ALTER TABLE "system_users" ADD COLUMN IF NOT EXISTS "employee_id" integer;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_system_users_employee_id"
  ON "system_users" ("employee_id");
