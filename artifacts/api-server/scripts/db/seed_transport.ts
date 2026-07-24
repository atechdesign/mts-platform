import pg from "pg";
import dotenv from "dotenv";

dotenv.config({ path: ".env" });

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const CHECKPOINTS = [
  { id: "CP-SVK", name: "ດ່ານສະຫວັນນະເຂດ", name_en: "Savannakhet Border Gate", country: "ລາວ-ຫວຽດນາມ", region: "ພາກໃຕ້", officers: 4 },
  { id: "CP-NPN", name: "ດ່ານນາເພົ້າ", name_en: "Na Phao Border Gate", country: "ລາວ-ຫວຽດນາມ", region: "ພາກໃຕ້", officers: 3 },
  { id: "CP-LBW", name: "ດ່ານລາວບາວ", name_en: "Lao Bao Border Gate", country: "ລາວ-ຫວຽດນາມ", region: "ພາກໃຕ້", officers: 3 },
  { id: "CP-BTN", name: "ດ່ານບໍ່ເຕັນ", name_en: "Boten Border Gate", country: "ລາວ-ຈີນ", region: "ພາກເໜືອ", officers: 2 },
  { id: "CP-NPW", name: "ດ່ານນ້ຳພາວ", name_en: "Nam Phao Gate", country: "ລາວ-ຈີນ", region: "ພາກເໜືອ", officers: 2 },
  { id: "CP-HXY", name: "ດ່ານຫ້ວຍຊາຍ", name_en: "Houay Xay Border Gate", country: "ລາວ-ໄທ", region: "ພາກເໜືອ", officers: 4 },
  { id: "CP-VNT", name: "ດ່ານວັງເຕົ່າ", name_en: "Vang Tao Border Gate", country: "ລາວ-ໄທ", region: "ພາກໃຕ້", officers: 2 },
  { id: "CP-TXK", name: "ດ່ານທ່າແຂກ", name_en: "Thakhek Port Gate", country: "ລາວ-ຫວຽດນາມ", region: "ພາກກາງ", officers: 3 },
];

const INITIAL_PERMITS = [
  { permit_no: "MM-2026-001", company_name: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ", mineral_type: "ທອງຄຳ", mineral_type_en: "Gold", quantity: 28.5, plate: "1ກ 8801", driver_name: "ທ. ບຸນມີ", driver_license: "DL-20210045", origin: "ບໍ່ທອງ ສະຫວັນນະເຂດ", destination_checkpoint_id: "CP-SVK", status: "in_transit", permit_date: "2026-03-12", concession: "ສຳປະທານ ບ/ກ 001", unit: "ໂຕນ" },
  { permit_no: "MM-2026-002", company_name: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ", mineral_type: "ທອງແດງ", mineral_type_en: "Copper", quantity: 42.0, plate: "2ກ 3312", driver_name: "ທ. ສົມສັກ", driver_license: "DL-20190112", origin: "ບໍ່ພູເຂົາ ຄຳມ່ວນ", destination_checkpoint_id: "CP-NPN", status: "in_transit", permit_date: "2026-03-09", concession: "ສຳປະທານ ລ/ຊ 012", unit: "ໂຕນ" },
  { permit_no: "MM-2026-004", company_name: "ບໍລິສັດ ສະຫວັນ ມາຍນິ້ງ", mineral_type: "ທອງຄຳ", mineral_type_en: "Gold", quantity: 25.8, plate: "1ກ 4422", driver_name: "ທ. ວັນນະ", driver_license: "DL-20200156", origin: "ບໍ່ທອງສະຫວັນ", destination_checkpoint_id: "CP-LBW", status: "in_transit", permit_date: "2026-03-13", concession: "ສຳປະທານ ສ/ວ 010", unit: "ໂຕນ" },
  { permit_no: "MM-2026-007", company_name: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ", mineral_type: "ທອງຄຳ", mineral_type_en: "Gold", quantity: 30.0, plate: "1ກ 9902", driver_name: "ທ. ວິລະ", driver_license: "DL-20230012", origin: "ບໍ່ທອງ ສະຫວັນນະເຂດ", destination_checkpoint_id: "CP-BTN", status: "arrived_checkpoint", permit_date: "2026-03-14", arrival_time: "09:45", concession: "ສຳປະທານ ບ/ກ 001", unit: "ໂຕນ" },
  { permit_no: "MM-2026-009", company_name: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ", mineral_type: "ແຮ່ເຫຼັກ", mineral_type_en: "Iron Ore", quantity: 80.0, plate: "7ກ 1100", driver_name: "ທ. ໄຊ", driver_license: "DL-20240001", origin: "ບໍ່ແຮ່ ສາລະວັນ", destination_checkpoint_id: "CP-SVK", status: "arrived_checkpoint", permit_date: "2026-03-16", arrival_time: "11:20", concession: "ສຳປະທານ ລ/ທ 022", unit: "ໂຕນ" },
  { permit_no: "MM-2026-010", company_name: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ", mineral_type: "ຖ່ານຫີນ", mineral_type_en: "Coal", quantity: 55.0, plate: "4ກ 9988", driver_name: "ທ. ຄຳຜອງ", driver_license: "DL-20220045", origin: "ບໍ່ຖ່ານຫີນ ໄຊຍະບູລີ", destination_checkpoint_id: "CP-HXY", status: "in_transit", permit_date: "2026-03-15", concession: "ສຳປະທານ ຊ/ລ 008", unit: "ໂຕນ" },
  { permit_no: "MM-2026-011", company_name: "ບໍລິສັດ ເອໄອດີຊີ", mineral_type: "ແຮ່ດີບຸກ", mineral_type_en: "Tin", quantity: 18.5, plate: "5ກ 7766", driver_name: "ທ. ແກ້ວ", driver_license: "DL-20170089", origin: "ບໍ່ແຮ່ ຄຳມ່ວນ", destination_checkpoint_id: "CP-LBW", status: "exported", permit_date: "2026-03-10", arrival_time: "14:30", concession: "ສຳປະທານ ອ/ດ 005", unit: "ໂຕນ" },
  { permit_no: "MM-2026-003", company_name: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ", mineral_type: "ທອງຄຳ", mineral_type_en: "Gold", quantity: 31.2, plate: "3ກ 5567", driver_name: "ທ. ຄຳແສງ", driver_license: "DL-20220078", origin: "ບໍ່ແດນ ຊຽງຂວາງ", destination_checkpoint_id: "CP-SVK", status: "waiting", permit_date: "2026-03-13", concession: "ສຳປະທານ ພ/ບ 003", unit: "ໂຕນ" },
];

async function main() {
  const client = await pool.connect();
  try {
    console.log("Seeding transport data...");

    for (const cp of CHECKPOINTS) {
      await client.query(
        `INSERT INTO "transport_checkpoints" (id, name, name_en, country, region, officers) 
         VALUES ($1, $2, $3, $4, $5, $6) 
         ON CONFLICT (id) DO UPDATE SET 
         name = EXCLUDED.name, name_en = EXCLUDED.name_en, country = EXCLUDED.country, 
         region = EXCLUDED.region, officers = EXCLUDED.officers`,
        [cp.id, cp.name, cp.name_en, cp.country, cp.region, cp.officers]
      );
    }
    console.log("Seeded checkpoints");

    for (const p of INITIAL_PERMITS) {
      // check if permit exists
      const res = await client.query(`SELECT id FROM "transport_permits" WHERE permit_no = $1`, [p.permit_no]);
      if (res.rowCount === 0) {
        await client.query(
          `INSERT INTO "transport_permits" (permit_no, company_name, mineral_type, mineral_type_en, quantity, plate, driver_name, driver_license, origin, destination_checkpoint_id, status, permit_date, arrival_time, concession, unit) 
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
          [p.permit_no, p.company_name, p.mineral_type, p.mineral_type_en, p.quantity, p.plate, p.driver_name, p.driver_license, p.origin, p.destination_checkpoint_id, p.status, p.permit_date, p.arrival_time, p.concession, p.unit]
        );
      }
    }
    console.log("Seeded permits");

  } catch (err) {
    console.error("Seed error:", err);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
