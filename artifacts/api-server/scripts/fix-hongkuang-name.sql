-- Align the company name for TIN 834163368900 (companyId 108) across quota
-- tables to the canonical registry name held in companies.name_lao.
--
-- Why: this company exists under two name spellings —
--   "ບໍລິສັດ ຮົງກ້ວງ ຈຳກັດ"        (quota_sales)  ← what /quota-management showed
--   "ບໍລິສັດ ຮົງກວາງ ແຮ່ທາດ ຈຳກັດ" (companies #108, used by the resource-calc
--                                  + e-permit)
-- The admin /quota-management page merges display rows by company NAME, so the
-- approved calc/permit (declared 20,000 / transport 20,000) — recorded under
-- "ຮົງກວາງ ແຮ່ທາດ" — never combined with the sales plan (86,000) shown under
-- "ຮົງກ້ວງ". Aligning the names collapses them into one row.
--
-- Decision (user, 2026-06-02): canonical = the registry name on companies #108.
-- We COPY companies.name_lao verbatim so the strings are byte-identical.
--
-- Safe by construction: single company scope, runs in a transaction, guarded
-- against an unexpected master name, prints BEFORE/AFTER.

\set ON_ERROR_STOP on
BEGIN;

\echo '=== BEFORE ==='
SELECT 'quota_sales' AS src, id, company_id, tin, company_name
  FROM quota_sales  WHERE tin = '834163368900' OR company_id = 108
UNION ALL
SELECT 'quota_plans', id, company_id, tin, company_name
  FROM quota_plans  WHERE tin = '834163368900' OR company_id = 108
ORDER BY 1, 2;

\echo '=== target = companies.name_lao for id 108 ==='
SELECT id, name_lao FROM companies WHERE id = 108;

-- Guard: abort if the master name is not the expected ຮົງກວາງ registry name.
DO $$
DECLARE m text;
BEGIN
  SELECT name_lao INTO m FROM companies WHERE id = 108;
  IF m IS NULL OR m NOT LIKE '%ຮົງກວາງ%' THEN
    RAISE EXCEPTION 'Master #108 name unexpected (%). Aborting — verify before running.', m;
  END IF;
END $$;

UPDATE quota_sales qs
   SET company_name = c.name_lao
  FROM companies c
 WHERE c.id = 108
   AND (qs.tin = '834163368900' OR qs.company_id = 108)
   AND qs.company_name IS DISTINCT FROM c.name_lao;

UPDATE quota_plans qp
   SET company_name = c.name_lao
  FROM companies c
 WHERE c.id = 108
   AND (qp.tin = '834163368900' OR qp.company_id = 108)
   AND qp.company_name IS DISTINCT FROM c.name_lao;

\echo '=== AFTER ==='
SELECT 'quota_sales' AS src, id, company_id, tin, company_name
  FROM quota_sales  WHERE tin = '834163368900' OR company_id = 108
UNION ALL
SELECT 'quota_plans', id, company_id, tin, company_name
  FROM quota_plans  WHERE tin = '834163368900' OR company_id = 108
ORDER BY 1, 2;

COMMIT;
