-- AI Knowledge Base tables for MTS Smart Assistant chatbot
-- Run via: cd packages/db && pnpm push    (drizzle-kit push)
-- Or apply directly via psql: psql "$DATABASE_URL" -f drizzle/0006_add_ai_knowledge.sql

CREATE TABLE IF NOT EXISTS "ai_knowledge_entries" (
  "id" serial PRIMARY KEY NOT NULL,
  "title" text NOT NULL,
  "title_en" text DEFAULT '',
  "category" text DEFAULT 'other' NOT NULL,
  "target_role" text DEFAULT 'all' NOT NULL,
  "content" text NOT NULL,
  "reference_route" text DEFAULT '',
  "reference_label" text DEFAULT '',
  "attached_files" jsonb DEFAULT '[]'::jsonb,
  "status" text DEFAULT 'draft' NOT NULL,
  "keywords" jsonb DEFAULT '[]'::jsonb,
  "created_by" text DEFAULT '',
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "idx_ai_kb_category" ON "ai_knowledge_entries" ("category");
CREATE INDEX IF NOT EXISTS "idx_ai_kb_role" ON "ai_knowledge_entries" ("target_role");
CREATE INDEX IF NOT EXISTS "idx_ai_kb_status" ON "ai_knowledge_entries" ("status");
CREATE INDEX IF NOT EXISTS "idx_ai_kb_created" ON "ai_knowledge_entries" ("created_at");

-- Full-text search on title + content (Phase 3 retrieval)
CREATE INDEX IF NOT EXISTS "idx_ai_kb_fts" ON "ai_knowledge_entries"
  USING gin (to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(title_en,'') || ' ' || coalesce(content,'')));

CREATE TABLE IF NOT EXISTS "ai_unanswered_questions" (
  "id" serial PRIMARY KEY NOT NULL,
  "question" text NOT NULL,
  "role" text DEFAULT '',
  "user_id" text DEFAULT '',
  "user_name" text DEFAULT '',
  "page" text DEFAULT '',
  "status" text DEFAULT 'pending' NOT NULL,
  "resolved_knowledge_id" text DEFAULT '',
  "asked_at" timestamp DEFAULT now() NOT NULL,
  "resolved_at" timestamp
);
CREATE INDEX IF NOT EXISTS "idx_ai_uq_status" ON "ai_unanswered_questions" ("status");
CREATE INDEX IF NOT EXISTS "idx_ai_uq_asked" ON "ai_unanswered_questions" ("asked_at");

CREATE TABLE IF NOT EXISTS "ai_chat_logs" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" text DEFAULT '',
  "user_name" text DEFAULT '',
  "role" text DEFAULT '',
  "page" text DEFAULT '',
  "user_message" text NOT NULL,
  "assistant_message" text DEFAULT '',
  "knowledge_used" jsonb DEFAULT '[]'::jsonb,
  "model" text DEFAULT '',
  "feedback" text DEFAULT '',
  "answered" boolean DEFAULT true,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "idx_ai_log_user" ON "ai_chat_logs" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_ai_log_created" ON "ai_chat_logs" ("created_at");
CREATE INDEX IF NOT EXISTS "idx_ai_log_answered" ON "ai_chat_logs" ("answered");

-- Seed default knowledge entries (matches old localStorage defaults)
INSERT INTO "ai_knowledge_entries"
  ("title", "title_en", "category", "target_role", "content", "reference_route", "reference_label", "status", "keywords")
VALUES
  ('ຂັ້ນຕອນການຍື່ນໃບຂໍໂຄຕ້າ', 'Quota Application Steps', 'quota', 'company',
   E'1. ເຂົ້າສູ່ເມນູ ''ຈັດການໂຄຕ້າ''\n2. ກົດປຸ່ມ ''ຍື່ນຄຳຮ້ອງໂຄຕ້າໃໝ່''\n3. ປ້ອນຂໍ້ມູນ: ປະເພດແຮ່, ປະລິມານທີ່ຕ້ອງການ, ໄລຍະເວລາ\n4. ແນບເອກະສານ: ໜັງສືຮ້ອງຂໍ, ລາຍງານການຂຸດຄົ້ນ\n5. ສົ່ງຄຳຮ້ອງ ແລ້ວລໍຖ້າການອະນຸມັດຈາກ DGM',
   '/quota-management', 'ໜ້າຈັດການໂຄຕ້າ', 'published',
   '["ໂຄຕ້າ","quota","ຍື່ນ","ຄຳຮ້ອງ","ຂໍ"]'::jsonb),
  ('ການສ້າງແຜນການຈຳໜ່າຍ', 'Sales Plan Creation Steps', 'sales', 'company',
   E'1. ຕ້ອງມີໂຄຕ້າທີ່ DGM ອະນຸມັດກ່ອນ\n2. ເຂົ້າຈັດການໂຄຕ້າ > Tab ''ແຜນການຈຳໜ່າຍ''\n3. ກົດ ''ສ້າງແຜນໃໝ່'' ແລ້ວຕື່ມຂໍ້ມູນ\n4. ລະບຸ: ປະລິມານ, ໄລຍະເວລາ, ຕະຫຼາດ/ປາຍທາງ\n5. ລໍຖ້າ DGM ກວດສອບ ແລ້ວອະນຸມັດ',
   '/quota-management', 'ໜ້າແຜນການຈຳໜ່າຍ', 'published',
   '["ຈຳໜ່າຍ","sales","ແຜນ","ຂາຍ"]'::jsonb),
  ('ການແຈ້ງການຂົນສົ່ງແຮ່ທາດ', 'Mineral Transport Declaration', 'transport', 'company',
   E'1. ຕ້ອງມີແຜນການຈຳໜ່າຍທີ່ອະນຸມັດ\n2. ເຂົ້າເມນູ ''ໃບກຳກັບຂົນສົ່ງ'' > ''ສ້າງ Manifest''\n3. ປ້ອນ: ທະບຽນລົດ, ຄົນຂັບ, ນ້ຳໜັກ, ປະເພດແຮ່\n4. ລະບຸດ່ານ WIM ທີ່ຜ່ານ\n5. ຢືນຢັນ ແລ້ວລໍຖ້າ QR Code ສົ່ງໃຫ້ຄົນຂັບ',
   '/transport-manifest', 'ໜ້າ Transport Manifest', 'published',
   '["ຂົນສົ່ງ","transport","manifest","ໃບກຳກັບ","ແຮ່"]'::jsonb),
  ('DGM ວິທີອະນຸມັດໂຄຕ້າ', 'DGM Quota Approval Process', 'quota', 'dgm',
   E'1. ເຂົ້າອະນຸມັດ > ''ຄຳຮ້ອງໂຄຕ້າທີ່ລໍຖ້າ''\n2. ກວດສອບຂໍ້ມູນບໍລິສັດ ແລະໃບອະນຸຍາດການຂຸດຄົ້ນ\n3. ກວດສອບແຮ່ທາດວ່າຕົງກັບປະເພດທີ່ອອກໃບອະນຸຍາດ\n4. ກົດ ''ອະນຸມັດ'' ຫຼື ''ປະຕິເສດ'' ພ້ອມເຫດຜົນ\n5. ລະບົບສົ່ງແຈ້ງຫາບໍລິສັດອັດຕະໂນມັດທັນທີ',
   '/quota-management', 'ໜ້າຈັດການໂຄຕ້າ', 'published',
   '["DGM","ອະນຸມັດ","ໂຄຕ້າ","quota","approval"]'::jsonb)
ON CONFLICT DO NOTHING;
