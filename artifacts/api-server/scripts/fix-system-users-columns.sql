-- fix-system-users-columns.sql
-- ---------------------------------------------------------------------------
-- เติมคอลัมน์ที่ "ขาด" ในตาราง system_users ให้ตรงกับ schema ของโค้ด
-- โดยไม่ลบ/ไม่แตะข้อมูลหรือตารางอื่น ๆ เลย
--
-- ใช้แทน `pnpm db:push` (ซึ่งอันตราย เพราะมันจะ DROP ตาราง/คอลัมน์ที่ไม่มีใน
-- Drizzle schema ทิ้ง) ทุกคำสั่งเป็น IF NOT EXISTS จึงรันซ้ำได้ ปลอดภัย
--
-- รัน:
--   psql "postgresql://atechdesign:1234@127.0.0.1:5432/mts_prod_db" \
--        -f scripts/fix-system-users-columns.sql
-- ---------------------------------------------------------------------------

ALTER TABLE system_users ADD COLUMN IF NOT EXISTS staff_id          text;
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS employee_id       integer;
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS department        text DEFAULT '';
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS phone             text DEFAULT '';
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS status            text NOT NULL DEFAULT 'active';
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS last_login        text DEFAULT '-';
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS profile_image     text;
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS category          text NOT NULL DEFAULT 'government';
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS approval_status   text NOT NULL DEFAULT 'approved';
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS company_name      text DEFAULT '';
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS company_id        integer;
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS registered_at     text;
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS user_menu_access  jsonb;
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS password_hash     text;
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS created_at        timestamp DEFAULT now();
ALTER TABLE system_users ADD COLUMN IF NOT EXISTS updated_at        timestamp DEFAULT now();

-- FK company_id -> companies(id) (เพิ่มเฉพาะถ้ายังไม่มี — optional, ไม่จำเป็นต่อ login)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'companies' AND column_name = 'id'
  ) THEN
    RAISE NOTICE 'ข้าม FK: ไม่พบ companies.id';
  ELSIF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'system_users_company_id_companies_id_fk'
  ) THEN
    BEGIN
      ALTER TABLE system_users
        ADD CONSTRAINT system_users_company_id_companies_id_fk
        FOREIGN KEY (company_id) REFERENCES companies(id);
    EXCEPTION WHEN others THEN
      RAISE NOTICE 'ข้าม FK company_id (%).', SQLERRM;
    END;
  END IF;
END $$;

-- แสดงคอลัมน์ปัจจุบันเพื่อยืนยันผล
\d system_users
