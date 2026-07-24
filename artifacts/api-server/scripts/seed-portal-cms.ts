/**
 * Seed portal_info + portal_news with sample landing-page content.
 *
 * Idempotent: uses CREATE TABLE IF NOT EXISTS and ON CONFLICT upserts so it
 * can run safely before or after `pnpm db:push`. Table shapes match the
 * Drizzle definitions in src/db/schema/portal-cms.ts.
 *
 * Run with:
 *   cd mts-api-v3 && tsx --env-file=.env scripts/seed-portal-cms.ts
 */
import pg from "pg";

const { Pool } = pg;

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL not set — abort.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });

  console.log("[seed-portal-cms] Ensuring tables exist...");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS portal_info (
      id SERIAL PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      value JSONB,
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS portal_news (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      title_en TEXT,
      summary TEXT,
      body TEXT,
      cover_image TEXT,
      publish BOOLEAN NOT NULL DEFAULT FALSE,
      publish_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);

  console.log("[seed-portal-cms] Upserting portal_info...");
  const portalInfo: Array<{ key: string; value: Record<string, unknown> | string }> = [
    // Scalar keys consumed by the landing <About /> component as flat fields.
    { key: "client_count", value: { value: "175" } },
    { key: "service_count", value: { value: "12" } },
    { key: "online_support", value: { value: "24/7 Available" } },
    {
      key: "hero",
      value: {
        title_lo: "ລະບົບ MTS — ຕິດຕາມການຂຸດຄົ້ນແຮ່ທາດ ສປປ ລາວ",
        title_en: "MTS — Mineral Tracking System of Lao PDR",
        subtitle_lo:
          "ຄຸ້ມຄອງສຳປະທານ, ໂຄຕາ, ການເຄື່ອນຍ້າຍ, ການເກັບອາກອນ ໃນລະບົບດຽວ",
        subtitle_en:
          "End-to-end management of concessions, quotas, transport, and tax collection",
        cta_lo: "ລົງທະບຽນຜູ້ປະກອບການ",
        cta_en: "Register your company",
        cta_link: "/register",
      },
    },
    {
      key: "about",
      value: {
        title_lo: "ກ່ຽວກັບລະບົບ MTS",
        title_en: "About MTS",
        body_lo:
          "ລະບົບ MTS (Mineral Tracking System) ຖືກພັດທະນາໂດຍ AIDC ສຳລັບກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່, ກະຊວງການເງິນ, ແລະ ກະຊວງອຸດສາຫະກຳ ແລະ ການຄ້າ ເພື່ອຕິດຕາມການຂຸດຄົ້ນແຮ່ທາດທັງໝົດໃນ ສປປ ລາວ ໃນແບບ real-time.",
        body_en:
          "MTS is an end-to-end mineral resource management platform built by AIDC for the Lao Ministries of Energy & Mines, Finance, and Industry & Commerce. It tracks concessions, royalties, taxes, transport, and exports across all licensed operators.",
        features: [
          { lo: "ສຳປະທານ ແລະ ໃບອະນຸຍາດ", en: "Concessions & licenses" },
          { lo: "ໂຄຕາ ແລະ ການແຈ້ງຈໍາໜ່າຍ", en: "Quotas & sales declarations" },
          { lo: "ໃບອະນຸຍາດເຄື່ອນຍ້າຍ + ດ່ານກວດ", en: "Movement permits + checkpoints" },
          { lo: "ການເກັບອາກອນ + ຄ່າພາກຫຼວງ", en: "Tax + royalty collection" },
          { lo: "AI Assistant + OCR", en: "AI Assistant + OCR" },
          { lo: "ເຊື່ອມຕໍ່ TAXRIS / LAOFIDA / BCEL", en: "TAXRIS / LAOFIDA / BCEL integrations" },
        ],
      },
    },
    {
      key: "contact",
      value: {
        org_lo: "ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່",
        org_en: "Ministry of Energy and Mines",
        address_lo: "ນະຄອນຫຼວງວຽງຈັນ, ສປປ ລາວ",
        address_en: "Vientiane Capital, Lao PDR",
        phone: "+856 21 000 000",
        email: "contact@mts.gov.la",
        hours: "ຈັນ–ສຸກ 08:00–16:00",
      },
    },
    {
      key: "social",
      value: {
        facebook: "https://facebook.com/aidc.tech.la",
        line: "@aidctech",
        youtube: "",
      },
    },
    {
      key: "stats",
      value: {
        companies_count: 175,
        active_permits: 542,
        annual_revenue_kip: 14075548517052,
        provinces_covered: 18,
      },
    },
  ];

  for (const item of portalInfo) {
    await pool.query(
      `INSERT INTO portal_info (key, value, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [item.key, JSON.stringify(item.value)],
    );
    console.log(`  upserted: ${item.key}`);
  }

  console.log("[seed-portal-cms] Upserting portal_news...");
  const news: Array<{
    title: string;
    title_en: string;
    summary: string;
    body: string;
    cover_image: string;
    publish: boolean;
    publish_at: string;
  }> = [
    {
      title: "ເປີດໃຊ້ລະບົບ MTS v3 ຢ່າງເປັນທາງການ",
      title_en: "MTS v3 launched officially",
      summary:
        "ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່ ເປີດໃຊ້ລະບົບ MTS v3 ສຳລັບຕິດຕາມການຂຸດຄົ້ນ ແລະ ການເຄື່ອນຍ້າຍແຮ່ທາດທົ່ວປະເທດ.",
      body:
        "ລະບົບໃໝ່ປະກອບດ້ວຍ: dashboard real-time, ການອອກໃບອະນຸຍາດເຄື່ອນຍ້າຍແບບອັດຕະໂນມັດ, ການເຊື່ອມຕໍ່ TAXRIS ສຳລັບການເກັບອາກອນ, ແລະ AI Assistant ສຳລັບການກວດສອບເອກະສານ.",
      cover_image: "",
      publish: true,
      publish_at: "2026-05-01T08:00:00Z",
    },
    {
      title: "ປະກາດແຜນໂຄຕາແຮ່ທາດປະຈຳປີ 2026",
      title_en: "2026 annual quota plan announced",
      summary:
        "ກະຊວງປະກາດໂຄຕາການຈໍາໜ່າຍແຮ່ທາດ 2026 — ບໍລິສັດທີ່ມີສຳປະທານສາມາດຍື່ນຄຳຮ້ອງຜ່ານລະບົບ MTS.",
      body:
        "ບໍລິສັດທີ່ມີສຳປະທານທີ່ຍັງມີຜົນບັງຄັບໃຊ້ ສາມາດເຂົ້າຫາ MTS Portal ເພື່ອຍື່ນຄຳຮ້ອງໂຄຕາ 2026 ໄດ້ຈົນຮອດວັນທີ 30 ມິຖຸນາ 2026.",
      cover_image: "",
      publish: true,
      publish_at: "2026-04-15T09:00:00Z",
    },
    {
      title: "ການເຊື່ອມຕໍ່ TAXRIS ສຳເລັດ",
      title_en: "TAXRIS integration completed",
      summary:
        "MTS ສາມາດສົ່ງໃບແຈ້ງຄ່າອາກອນເຂົ້າສູ່ TAXRIS ໂດຍກົງ ແລະ ໄດ້ຮັບການຢືນຢັນການຊຳລະອັດຕະໂນມັດ.",
      body:
        "ບໍລິສັດທີ່ສ້າງໃບຄິດໄລ່ໃນ MTS ຈະເຫັນ tracking number ຈາກ TAXRIS ທັນທີ ແລະ ໃບອະນຸຍາດເຄື່ອນຍ້າຍຈະຖືກອອກອັດຕະໂນມັດເມື່ອການຊຳລະສຳເລັດ.",
      cover_image: "",
      publish: true,
      publish_at: "2026-03-20T10:30:00Z",
    },
    {
      title: "AI Assistant — ຊ່ວຍຕອບຄຳຖາມ 24/7",
      title_en: "AI Assistant — 24/7 question answering",
      summary:
        "ຄຸນສົມບັດໃໝ່: AI Assistant ສາມາດຕອບຄຳຖາມກ່ຽວກັບລະບຽບການ, ການກອກແບບຟອມ, ແລະ ການຍື່ນເອກະສານໄດ້ໃນພາສາລາວ.",
      body:
        "ກົດສັນຍາລັກ chat ມຸມຂວາລຸ່ມໃນທຸກໜ້າເພື່ອເລີ່ມສົນທະນາ. AI ໄດ້ຮັບການຝຶກສອນຈາກກົດໝາຍ, ລະບຽບການ, ແລະ ຄຳຖາມ-ຄຳຕອບຫຼາຍກວ່າ 200 ຫົວຂໍ້.",
      cover_image: "",
      publish: true,
      publish_at: "2026-02-10T14:00:00Z",
    },
    {
      title: "ດ່ານກວດ Smart Checkpoint ໃໝ່ 3 ດ່ານ",
      title_en: "3 new Smart Checkpoints deployed",
      summary:
        "ດ່ານ Smart Checkpoint ໃໝ່ທີ່ ບໍ່ເຕັນ, ໄຊບູລີ, ແລະ ສະຫວັນນະເຂດ — ຮອງຮັບການສະແກນ QR ໃບອະນຸຍາດເຄື່ອນຍ້າຍ.",
      body:
        "ດ່ານໃໝ່ໃຊ້ tablet + scanner ສຳລັບການກວດໃບອະນຸຍາດ. ໂດຍສະເລ່ຍ ໃຊ້ເວລາ < 30 ວິນາທີ ຕໍ່ການກວດ 1 ລົດ.",
      cover_image: "",
      publish: true,
      publish_at: "2026-01-25T11:15:00Z",
    },
  ];

  for (const n of news) {
    await pool.query(
      `INSERT INTO portal_news
         (title, title_en, summary, body, cover_image, publish, publish_at, created_at, updated_at)
       SELECT $1, $2, $3, $4, $5, $6, $7::timestamp, NOW(), NOW()
       WHERE NOT EXISTS (
         SELECT 1 FROM portal_news WHERE title = $1 AND publish_at = $7::timestamp
       )`,
      [
        n.title,
        n.title_en,
        n.summary,
        n.body,
        n.cover_image,
        n.publish,
        n.publish_at,
      ],
    );
    console.log(`  upserted: ${n.title.slice(0, 40)}...`);
  }

  const counts = await pool.query(
    `SELECT
       (SELECT count(*) FROM portal_info)::int AS portal_info_count,
       (SELECT count(*) FROM portal_news)::int AS portal_news_count`,
  );
  console.log("[seed-portal-cms] Final counts:", counts.rows[0]);

  await pool.end();
}

main().catch((err) => {
  console.error("[seed-portal-cms] FAILED:", err);
  process.exit(1);
});
