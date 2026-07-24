/**
 * Additive-only seed for the private Transport Company role.
 *
 * This script keeps the requested login `transport@mts.test`, but changes it
 * from a government transport authority into a company-scoped transport
 * provider account:
 *
 *   role     = transport_company
 *   category = transport
 *   company  = ສະບາຍດີ ຂົນສົ່ງ
 *
 * It only upserts:
 *   - role_permissions.transport_company
 *   - companies row for the sample transport company
 *   - system_users.transport@mts.test linked by company_id
 *   - sample company_vehicles + company_vehicle_documents rows for that company
 *
 * It does NOT touch the existing ministry department roles.
 *
 * Run: npx tsx --env-file=.env scripts/seed-transport-role.ts
 */
import { Pool } from "pg";
import crypto from "node:crypto";

function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

const TRANSPORT_COMPANY_FULL = new Set([
  "/fleet-management",
  "/transport-manifest",
]);
const TRANSPORT_COMPANY_VIEW = new Set([
  "/",
  "/checkpoint-officer",
  "/iot-monitoring",
]);

type MenuEntry = {
  route: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
};

type VehicleSeed = {
  category: string;
  name: string;
  brand: string;
  model: string;
  plate_number: string;
  registration_number: string;
  year: number;
  capacity: string;
  max_weight_ton: string;
  status: string;
  last_inspection: string;
  next_inspection: string;
  driver: string;
  driver_phone: string;
  driver_license: string;
  driver_license_expiry: string;
  gps_enabled: boolean;
  gps_imei: string;
  gps_provider: string;
  gps_status: string;
  current_lat: string;
  current_lng: string;
  speed_kph: string;
  note: string;
  documents: Array<{
    document_type: string;
    document_number: string;
    issued_date: string;
    expiry_date: string;
    status: string;
    notes: string;
  }>;
};

function entry(route: string): MenuEntry {
  if (TRANSPORT_COMPANY_FULL.has(route)) {
    return {
      route,
      canView: true,
      canCreate: true,
      canEdit: true,
      canDelete: false,
      canApprove: false,
      canExport: true,
    };
  }
  if (TRANSPORT_COMPANY_VIEW.has(route)) {
    return {
      route,
      canView: true,
      canCreate: false,
      canEdit: false,
      canDelete: false,
      canApprove: false,
      canExport: true,
    };
  }
  return {
    route,
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    canApprove: false,
    canExport: false,
  };
}

const SAMPLE_COMPANY = {
  tin: "TR-0001",
  business_reg_no: "BR-TR-2026-001",
  name_lao: "ສະບາຍດີ ຂົນສົ່ງ",
  name_english: "Sabaidee Transport Co., Ltd.",
  email: "transport@mts.test",
  director: "ທ້າວ ສົມພອນ ວົງໄຊ",
  phone: "02055558899",
  address: "ບ້ານ ໂພນທັນ, ເມືອງ ໄຊເສດຖາ, ນະຄອນຫຼວງວຽງຈັນ",
  stage: "transport_company",
  minerals: "logistics",
  status: "active",
  status_type: "active",
  note: "Sample private transport provider for large-truck mineral logistics.",
};

const VEHICLES: VehicleSeed[] = [
  {
    category: "truck",
    name: "ລົດບັນທຸກ 12 ລໍ້",
    brand: "Hino",
    model: "500",
    plate_number: "ກກ 8899",
    registration_number: "TRK-BL-001",
    year: 2024,
    capacity: "35 ໂຕນ",
    max_weight_ton: "35",
    status: "active",
    last_inspection: "2026-01-15",
    next_inspection: "2027-01-15",
    driver: "ທ້າວ ຄຳພູ ໄຊຍະວົງ",
    driver_phone: "02022447788",
    driver_license: "DL-B2-88991",
    driver_license_expiry: "2027-12-31",
    gps_enabled: true,
    gps_imei: "867648059001122",
    gps_provider: "Teltonika",
    gps_status: "moving",
    current_lat: "16.550000",
    current_lng: "104.750000",
    speed_kph: "48",
    note: "Primary heavy truck for Savannakhet mineral route.",
    documents: [
      {
        document_type: "registration",
        document_number: "REG-BL-001",
        issued_date: "2026-01-01",
        expiry_date: "2027-01-01",
        status: "active",
        notes: "Vehicle registration",
      },
      {
        document_type: "inspection",
        document_number: "INS-BL-001",
        issued_date: "2026-01-15",
        expiry_date: "2027-01-15",
        status: "active",
        notes: "Annual technical inspection",
      },
    ],
  },
  {
    category: "truck",
    name: "ລົດບັນທຸກ 10 ລໍ້",
    brand: "Isuzu",
    model: "Giga",
    plate_number: "ຂຂ 4512",
    registration_number: "TRK-BL-002",
    year: 2023,
    capacity: "28 ໂຕນ",
    max_weight_ton: "28",
    status: "active",
    last_inspection: "2026-03-10",
    next_inspection: "2027-03-10",
    driver: "ທ້າວ ສີວອນ ແກ້ວມະນີ",
    driver_phone: "02055667711",
    driver_license: "DL-B2-45120",
    driver_license_expiry: "2028-03-31",
    gps_enabled: true,
    gps_imei: "867648059001177",
    gps_provider: "Teltonika",
    gps_status: "stopped",
    current_lat: "17.975700",
    current_lng: "102.633100",
    speed_kph: "0",
    note: "Secondary truck for Vientiane staging and checkpoint booking.",
    documents: [
      {
        document_type: "registration",
        document_number: "REG-BL-002",
        issued_date: "2026-02-01",
        expiry_date: "2027-02-01",
        status: "active",
        notes: "Vehicle registration",
      },
      {
        document_type: "insurance",
        document_number: "INSURE-BL-002",
        issued_date: "2026-02-10",
        expiry_date: "2027-02-10",
        status: "active",
        notes: "Transport liability insurance",
      },
    ],
  },
  {
    category: "truck",
    name: "ລົດພ່ວງ 18 ລໍ້",
    brand: "Sinotruk",
    model: "Howo",
    plate_number: "ຄຄ 7305",
    registration_number: "TRK-BL-003",
    year: 2022,
    capacity: "42 ໂຕນ",
    max_weight_ton: "42",
    status: "active",
    last_inspection: "2026-04-05",
    next_inspection: "2027-04-05",
    driver: "ທ້າວ ບຸນມີ ວົງພະຈັນ",
    driver_phone: "02077889922",
    driver_license: "DL-B2-73050",
    driver_license_expiry: "2028-06-30",
    gps_enabled: true,
    gps_imei: "867648059001233",
    gps_provider: "Teltonika",
    gps_status: "moving",
    current_lat: "16.556300",
    current_lng: "104.742500",
    speed_kph: "52",
    note: "High-capacity trailer for long-haul mineral transport.",
    documents: [
      {
        document_type: "registration",
        document_number: "REG-BL-003",
        issued_date: "2026-03-01",
        expiry_date: "2027-03-01",
        status: "active",
        notes: "Vehicle registration",
      },
      {
        document_type: "inspection",
        document_number: "INS-BL-003",
        issued_date: "2026-04-05",
        expiry_date: "2027-04-05",
        status: "active",
        notes: "Annual technical inspection",
      },
    ],
  },
  {
    category: "truck",
    name: "ລົດບັນທຸກ 12 ລໍ້",
    brand: "Foton",
    model: "Auman",
    plate_number: "ງງ 6620",
    registration_number: "TRK-BL-004",
    year: 2025,
    capacity: "32 ໂຕນ",
    max_weight_ton: "32",
    status: "active",
    last_inspection: "2026-05-20",
    next_inspection: "2027-05-20",
    driver: "ທ້າວ ພູວຽງ ແສງດາລາ",
    driver_phone: "02099887744",
    driver_license: "DL-B2-66204",
    driver_license_expiry: "2029-01-15",
    gps_enabled: true,
    gps_imei: "867648059001344",
    gps_provider: "Teltonika",
    gps_status: "offline",
    current_lat: "17.139200",
    current_lng: "104.829400",
    speed_kph: "0",
    note: "Reserve truck staged near Thakhek route.",
    documents: [
      {
        document_type: "registration",
        document_number: "REG-BL-004",
        issued_date: "2026-05-01",
        expiry_date: "2027-05-01",
        status: "active",
        notes: "Vehicle registration",
      },
      {
        document_type: "insurance",
        document_number: "INSURE-BL-004",
        issued_date: "2026-05-20",
        expiry_date: "2027-05-20",
        status: "active",
        notes: "Transport liability insurance",
      },
    ],
  },
  {
    category: "truck",
    name: "ລົດບັນທຸກ 6 ລໍ້",
    brand: "Mitsubishi Fuso",
    model: "Fighter",
    plate_number: "ຈຈ 2148",
    registration_number: "TRK-BL-005",
    year: 2021,
    capacity: "18 ໂຕນ",
    max_weight_ton: "18",
    status: "maintenance",
    last_inspection: "2026-02-18",
    next_inspection: "2027-02-18",
    driver: "ທ້າວ ອຸດອນ ສີສະຫວັນ",
    driver_phone: "02044556633",
    driver_license: "DL-B1-21485",
    driver_license_expiry: "2027-09-30",
    gps_enabled: true,
    gps_imei: "867648059001455",
    gps_provider: "Teltonika",
    gps_status: "maintenance",
    current_lat: "17.975700",
    current_lng: "102.633100",
    speed_kph: "0",
    note: "Smaller support truck, currently marked for maintenance.",
    documents: [
      {
        document_type: "registration",
        document_number: "REG-BL-005",
        issued_date: "2026-02-01",
        expiry_date: "2027-02-01",
        status: "active",
        notes: "Vehicle registration",
      },
      {
        document_type: "inspection",
        document_number: "INS-BL-005",
        issued_date: "2026-02-18",
        expiry_date: "2027-02-18",
        status: "active",
        notes: "Annual technical inspection",
      },
    ],
  },
];

async function upsertTransportCompany(pool: Pool): Promise<number> {
  const existing = await pool.query(
    `SELECT id FROM companies WHERE tin = $1 ORDER BY id ASC LIMIT 1`,
    [SAMPLE_COMPANY.tin],
  );
  if (existing.rows[0]?.id) {
    const updated = await pool.query(
      `UPDATE companies
          SET business_reg_no = $2,
              name_lao = $3,
              name_english = $4,
              email = $5,
              director = $6,
              phone = $7,
              address = $8,
              stage = $9,
              minerals = $10,
              status = $11,
              status_type = $12,
              note = $13,
              deleted = false,
              updated_at = NOW()
        WHERE id = $1
        RETURNING id`,
      [
        Number(existing.rows[0].id),
        SAMPLE_COMPANY.business_reg_no,
        SAMPLE_COMPANY.name_lao,
        SAMPLE_COMPANY.name_english,
        SAMPLE_COMPANY.email,
        SAMPLE_COMPANY.director,
        SAMPLE_COMPANY.phone,
        SAMPLE_COMPANY.address,
        SAMPLE_COMPANY.stage,
        SAMPLE_COMPANY.minerals,
        SAMPLE_COMPANY.status,
        SAMPLE_COMPANY.status_type,
        SAMPLE_COMPANY.note,
      ],
    );
    return Number(updated.rows[0].id);
  }

  const inserted = await pool.query(
    `INSERT INTO companies
       (tin, business_reg_no, name_lao, name_english, email, director, phone,
        address, stage, minerals, status, status_type, note, deleted, created_at, updated_at)
     VALUES
       ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,false,NOW(),NOW())
     RETURNING id`,
    [
      SAMPLE_COMPANY.tin,
      SAMPLE_COMPANY.business_reg_no,
      SAMPLE_COMPANY.name_lao,
      SAMPLE_COMPANY.name_english,
      SAMPLE_COMPANY.email,
      SAMPLE_COMPANY.director,
      SAMPLE_COMPANY.phone,
      SAMPLE_COMPANY.address,
      SAMPLE_COMPANY.stage,
      SAMPLE_COMPANY.minerals,
      SAMPLE_COMPANY.status,
      SAMPLE_COMPANY.status_type,
      SAMPLE_COMPANY.note,
    ],
  );
  return Number(inserted.rows[0].id);
}

async function upsertVehicle(pool: Pool, companyId: number, vehicle: VehicleSeed) {
  const existing = await pool.query(
    `SELECT id
       FROM company_vehicles
      WHERE company_id = $1
        AND plate_number = $2
      ORDER BY id ASC
      LIMIT 1`,
    [companyId, vehicle.plate_number],
  );
  const values = [
    companyId,
    vehicle.category,
    vehicle.name,
    vehicle.brand,
    vehicle.model,
    vehicle.plate_number,
    vehicle.registration_number,
    vehicle.year,
    vehicle.capacity,
    vehicle.max_weight_ton,
    vehicle.status,
    vehicle.last_inspection,
    vehicle.next_inspection,
    vehicle.driver,
    vehicle.driver_phone,
    vehicle.driver_license,
    vehicle.driver_license_expiry,
    vehicle.gps_enabled,
    vehicle.gps_imei,
    vehicle.gps_provider,
    vehicle.gps_status,
    vehicle.current_lat,
    vehicle.current_lng,
    vehicle.speed_kph,
    vehicle.note,
  ];

  let vehicleId: number;
  if (existing.rows[0]?.id) {
    const updated = await pool.query(
      `UPDATE company_vehicles
          SET company_id = $1,
              category = $2,
              name = $3,
              brand = $4,
              model = $5,
              plate_number = $6,
              registration_number = $7,
              year = $8,
              capacity = $9,
              max_weight_ton = $10,
              status = $11,
              last_inspection = $12,
              next_inspection = $13,
              driver = $14,
              driver_phone = $15,
              driver_license = $16,
              driver_license_expiry = $17,
              gps_enabled = $18,
              gps_imei = $19,
              gps_provider = $20,
              gps_status = $21,
              current_lat = $22,
              current_lng = $23,
              speed_kph = $24,
              note = $25,
              last_seen = NOW(),
              updated_at = NOW()
        WHERE id = $26
        RETURNING id`,
      [...values, Number(existing.rows[0].id)],
    );
    vehicleId = Number(updated.rows[0].id);
  } else {
    const inserted = await pool.query(
      `INSERT INTO company_vehicles
         (company_id, category, name, brand, model, plate_number,
          registration_number, year, capacity, max_weight_ton, status,
          last_inspection, next_inspection, driver, driver_phone, driver_license,
          driver_license_expiry, gps_enabled, gps_imei, gps_provider, gps_status,
          current_lat, current_lng, speed_kph, note, last_seen, created_at, updated_at)
       VALUES
         ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,
          $19,$20,$21,$22,$23,$24,$25,NOW(),NOW(),NOW())
       RETURNING id`,
      values,
    );
    vehicleId = Number(inserted.rows[0].id);
  }

  for (const doc of vehicle.documents) {
    await upsertVehicleDocument(pool, vehicleId, doc);
  }
  return vehicleId;
}

async function upsertVehicleDocument(
  pool: Pool,
  vehicleId: number,
  doc: VehicleSeed["documents"][number],
) {
  const existing = await pool.query(
    `SELECT id
       FROM company_vehicle_documents
      WHERE company_vehicle_id = $1
        AND document_type = $2
      ORDER BY id ASC
      LIMIT 1`,
    [vehicleId, doc.document_type],
  );
  if (existing.rows[0]?.id) {
    await pool.query(
      `UPDATE company_vehicle_documents
          SET document_number = $2,
              issued_date = $3::date,
              expiry_date = $4::date,
              status = $5,
              notes = $6,
              updated_at = NOW()
        WHERE id = $1`,
      [
        Number(existing.rows[0].id),
        doc.document_number,
        doc.issued_date,
        doc.expiry_date,
        doc.status,
        doc.notes,
      ],
    );
    return;
  }
  await pool.query(
    `INSERT INTO company_vehicle_documents
       (company_vehicle_id, document_type, document_number, issued_date,
        expiry_date, status, notes, created_at, updated_at)
     VALUES ($1,$2,$3,$4::date,$5::date,$6,$7,NOW(),NOW())`,
    [
      vehicleId,
      doc.document_type,
      doc.document_number,
      doc.issued_date,
      doc.expiry_date,
      doc.status,
      doc.notes,
    ],
  );
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL not set");
  const pool = new Pool({ connectionString });
  const dbName = connectionString.replace(/.*\//, "").replace(/\?.*/, "");
  console.log(`\nConnected to ${dbName} (transport company seed)\n`);

  try {
    const { rows } = await pool.query(
      `SELECT menu_access FROM role_permissions WHERE role_name = 'admin' LIMIT 1`,
    );
    const adminMenu = (rows[0]?.menu_access ?? []) as Array<{ route: string }>;
    const routes = adminMenu.map((m) => m.route);
    for (const route of [...TRANSPORT_COMPANY_FULL, ...TRANSPORT_COMPANY_VIEW]) {
      if (!routes.includes(route)) routes.push(route);
    }
    const menu = routes.map(entry);
    const nVisible = menu.filter((m) => m.canView).length;

    await pool.query(
      `INSERT INTO role_permissions
         (role_name, display_name_lao, display_name_en, module_access, menu_access, is_system)
       VALUES ('transport_company','ບໍລິສັດຂົນສົ່ງ','Transport Company','[]'::jsonb,$1::jsonb,false)
       ON CONFLICT (role_name) DO UPDATE SET
         display_name_lao = EXCLUDED.display_name_lao,
         display_name_en = EXCLUDED.display_name_en,
         menu_access = EXCLUDED.menu_access,
         updated_at = NOW()`,
      [JSON.stringify(menu)],
    );
    console.log(`role transport_company: ${nVisible}/${menu.length} menus visible`);

    const companyId = await upsertTransportCompany(pool);
    console.log(`company ${SAMPLE_COMPANY.name_lao}: id=${companyId}`);

    await pool.query(
      `INSERT INTO system_users
         (name, email, role, department, category, status, approval_status,
          company_name, company_id, password_hash, registered_at, created_at, updated_at)
       VALUES
         ($1,'transport@mts.test','transport_company',$2,'transport','active','approved',
          $3,$4,$5,$6,NOW(),NOW())
       ON CONFLICT (email) DO UPDATE SET
         role = EXCLUDED.role,
         name = EXCLUDED.name,
         department = EXCLUDED.department,
         category = 'transport',
         status = 'active',
         approval_status = 'approved',
         company_name = EXCLUDED.company_name,
         company_id = EXCLUDED.company_id,
         password_hash = EXCLUDED.password_hash,
         updated_at = NOW()`,
      [
        SAMPLE_COMPANY.name_lao,
        "ບໍລິສັດຂົນສົ່ງ",
        SAMPLE_COMPANY.name_lao,
        companyId,
        hashPassword("transport123"),
        new Date().toISOString().slice(0, 10),
      ],
    );
    console.log(`user transport@mts.test: role=transport_company company_id=${companyId}`);

    for (const vehicle of VEHICLES) {
      const vehicleId = await upsertVehicle(pool, companyId, vehicle);
      console.log(
        `vehicle ${vehicle.plate_number}: id=${vehicleId} driver=${vehicle.driver}`,
      );
    }

    console.log("\nDone. Transport company sample data is ready.\n");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("seed failed:", err);
  process.exit(1);
});
