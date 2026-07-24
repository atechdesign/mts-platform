const { Client } = require("../node_modules/.pnpm/pg@8.20.0/node_modules/pg");

const connectionString =
  process.env.DATABASE_URL ||
  "postgresql://postgres:1234@localhost:5433/mts_replit_db";

function range(count) {
  return Array.from({ length: count }, (_, index) => index);
}

function pad(value, width = 3) {
  return String(value).padStart(width, "0");
}

function numberString(value) {
  return value.toLocaleString("en-US");
}

async function getCount(client, table) {
  const { rows } = await client.query(`select count(*)::int as count from ${table}`);
  return rows[0].count;
}

async function upsertSystemConfig(client, key, data) {
  await client.query(
    `
      insert into system_config (key, data, updated_at)
      values ($1, $2::jsonb, now())
      on conflict (key) do update
      set data = excluded.data,
          updated_at = now()
    `,
    [key, JSON.stringify(data)],
  );
}

function buildBorderGateConfig() {
  const gates = [
    "Savannakhet Border Gate",
    "Thakhek Border Gate",
    "Na Phao Border Gate",
    "Nam Phao Border Gate",
    "Lao Bao Border Gate",
    "Boten Border Gate",
    "Houay Xay Border Gate",
    "Vang Tao Border Gate",
  ].map((name, index) => ({
    id: `BG-${pad(index + 1)}`,
    name,
    province: ["Savannakhet", "Khammouane", "Bolikhamxay", "Luang Prabang", "Savannakhet", "Luang Namtha", "Bokeo", "Champasak"][index],
    country: ["Laos-Vietnam", "Laos-Vietnam", "Laos-Vietnam", "Laos-China", "Laos-Vietnam", "Laos-China", "Laos-Thailand", "Laos-Thailand"][index],
    status: index === 3 ? "offline" : "online",
    todayPassed: 8 + index * 3,
    todayRejected: index % 3,
    todayUnlocked: 7 + index * 2,
    pendingUnlock: index % 2,
    lastCheck: `10:${pad(20 + index, 2)}`,
    officers: 2 + (index % 3),
  }));

  const recentActivities = range(12).map((index) => ({
    time: `10:${pad(10 + index, 2)}`,
    gate: gates[index % gates.length].name,
    truck: `${index + 1}A-${1200 + index}`,
    action: ["unlocked", "rejected", "pending"][index % 3],
    mineral: `${["Copper", "Gold", "Coal", "Iron"][index % 4]} ${12 + index} tons`,
    officer: `Officer ${index + 1}`,
    reason: index % 3 === 1 ? "Document mismatch" : index % 3 === 2 ? "Pending review" : "",
  }));

  return { gates, recentActivities };
}

function buildAlertConfig() {
  return {
    alerts: range(12).map((index) => ({
      id: `AL-${pad(index + 1)}`,
      type: ["contract", "quota", "license"][index % 3],
      title: `Seed alert ${index + 1}`,
      detail: `Automated alert generated from DB seed batch ${index + 1}`,
      severity: ["warning", "critical", "info"][index % 3],
      date: `2026-04-${pad((index % 20) + 1, 2)}`,
      read: index % 4 === 0,
    })),
  };
}

function buildPrepaidTaxConfig(companies) {
  return {
    records: range(12).map((index) => {
      const quantity = 100 + index * 20;
      const rate = 500000 + index * 100000;
      const total = quantity * rate;
      return {
        id: `PPT-${pad(index + 1)}`,
        company: companies[index % companies.length] || `Company ${index + 1}`,
        mineral: ["Gold", "Copper", "Iron", "Coal"][index % 4],
        rate: `${numberString(rate)} LAK/ton`,
        qty: `${numberString(quantity)} tons`,
        total: `${numberString(total)} LAK`,
        status: ["paid", "paid", "pending", "overdue"][index % 4],
        date: `2026-04-${pad((index % 20) + 1, 2)}`,
      };
    }),
  };
}

function buildInvoicingConfig(companies) {
  return {
    invoices: range(14).map((index) => ({
      id: `INV-2026-${pad(index + 1)}`,
      company: companies[index % companies.length] || `Company ${index + 1}`,
      amount: numberString(150000000 + index * 45000000),
      currency: "LAK",
      type: ["Resource Fee", "Concession Fee", "Environmental Fee"][index % 3],
      typeEn: ["Resource Fee", "Concession Fee", "Environmental Fee"][index % 3],
      status: ["paid", "sent", "draft", "overdue"][index % 4],
      issued: `2026-04-${pad((index % 20) + 1, 2)}`,
      dueDate: `2026-05-${pad((index % 20) + 1, 2)}`,
      taxris: index % 4 === 2 ? "-" : `TX-${89000 + index}`,
      paymentMethod: index % 4 === 0 ? "e-wallet" : index % 4 === 1 ? "bank-transfer" : "-",
      bank: index % 4 === 0 ? "BCEL" : index % 4 === 1 ? "LDB" : "-",
    })),
  };
}

function buildRouteConfig(companies) {
  return {
    routes: range(10).map((index) => ({
      id: `RT-${pad(index + 1)}`,
      name: `${companies[index % companies.length] || `Company ${index + 1}`} Route ${index + 1}`,
      origin: `Mine Site ${index + 1}`,
      destination: `Border Gate ${1 + (index % 8)}`,
      checkpoints: 2 + (index % 5),
      distance: `${120 + index * 18} km`,
      status: index % 4 === 0 ? "locked" : "active",
      vehicles: 3 + (index % 7),
      managedBy: "State Asset Department",
      costFormula: "distance * weight * rate",
      lastGpsUpdate: index % 4 === 0 ? "-" : `10:${pad(10 + index, 2)}`,
    })),
  };
}

function buildFundConfig(companies) {
  return {
    funds: range(10).map((index) => ({
      company: companies[index % companies.length] || `Company ${index + 1}`,
      mineral: ["Gold", "Copper", "Iron", "Coal"][index % 4],
      contribution: numberString(25000000 + index * 5000000),
      balance: numberString(300000000 + index * 80000000),
      rate: "0.1%",
      status: index % 5 === 0 ? "closed" : "active",
    })),
  };
}

function buildDiscrepancyConfig(companies) {
  return {
    records: range(12).map((index) => {
      const source = 500 + index * 25;
      const destination = source - (index % 5) * 4;
      const diff = destination - source;
      const pct = source === 0 ? 0 : (diff / source) * 100;
      return {
        id: `DR-${pad(index + 1)}`,
        company: companies[index % companies.length] || `Company ${index + 1}`,
        mineral: ["Gold", "Copper", "Iron", "Coal"][index % 4],
        source: `${source} tons`,
        destination: `${destination} tons`,
        diff: `${diff} tons`,
        pct: `${pct.toFixed(1)}%`,
        severity: Math.abs(pct) >= 3 ? "critical" : Math.abs(pct) >= 1 ? "high" : diff === 0 ? "ok" : "low",
      };
    }),
  };
}

function buildHeavyMachineryConfig(companies) {
  const machines = range(8).map((index) => ({
    machine_id: `HM-${pad(index + 1)}`,
    serial_number: `SERIAL-${20260 + index}`,
    type: ["Excavator", "Dump Truck", "Crusher", "Drill Rig", "Bulldozer", "Grader"][index % 6],
    brand: ["Caterpillar", "Komatsu", "Sandvik", "Atlas Copco"][index % 4],
    model: `Model-${index + 1}`,
    owner_company: companies[index % companies.length] || `Company ${index + 1}`,
    site: `Site ${index + 1}`,
    siteEn: `Site ${index + 1}`,
    cert_file_url: "#",
    cert_expiry_date: `2026-${pad((index % 9) + 1, 2)}-15`,
    gps_status: index % 3 === 0 ? "Offline" : "Online",
    last_coordinates: `${16 + index / 10}N, ${102 + index / 10}E`,
    last_seen: index % 3 === 0 ? "3 hours" : "5 minutes",
    engine_hours: 2500 + index * 730,
    engine_hours_today: 4 + index,
    fuel_level: 18 + index * 9,
    status: ["Active", "Idle", "Maintenance", "Breakdown"][index % 4],
    assigned_operator: `Operator ${index + 1}`,
    lat: 16.5 + index * 0.1,
    lng: 102.5 + index * 0.1,
    out_of_boundary: index % 5 === 0,
  }));

  return {
    machines,
    aiAlerts: range(5).map((index) => ({
      id: machines[index % machines.length].machine_id,
      severity: ["warning", "critical", "info"][index % 3],
      lo: `Seed machinery alert ${index + 1}`,
      en: `Seed machinery alert ${index + 1}`,
    })),
    workflowSteps: range(5).map((index) => ({
      lo: `Inspection step ${index + 1}`,
      en: `Inspection step ${index + 1}`,
      done: index < 3,
      date: `2026-04-${pad(index + 1, 2)}`,
    })),
    tasks: range(8).map((index) => ({
      id: `T${pad(index + 1)}`,
      machine_id: machines[index % machines.length].machine_id,
      lo: `Seed task ${index + 1}`,
      en: `Seed task ${index + 1}`,
      assignee: `Inspector ${index + 1}`,
      due: `2026-04-${pad(index + 10, 2)}`,
      done: index % 3 === 0,
    })),
    issues: range(8).map((index) => ({
      id: `I${pad(index + 1)}`,
      machine_id: machines[index % machines.length].machine_id,
      severity: ["critical", "warning", "info"][index % 3],
      lo: `Seed issue ${index + 1}`,
      en: `Seed issue ${index + 1}`,
      date: `2026-04-${pad(index + 5, 2)}`,
      resolved: index % 2 === 0,
    })),
  };
}

function buildEPermitConfig(companies) {
  const paymentCertificates = range(10).map((index) => ({
    id: `pc-${pad(index + 1)}`,
    certNumber: `PC-2026-${pad(40 + index, 4)}`,
    company: companies[index % companies.length] || `Company ${index + 1}`,
    mineral: ["Gold", "Copper", "Iron", "Coal"][index % 4],
    maxQuotaTons: 80 + index * 20,
    isCalculated: true,
    hasPaymentCertificate: index % 4 !== 0,
    paymentDate: `2026-04-${pad(index + 1, 2)}`,
    concession: `Concession ${index + 1}`,
  }));

  return {
    issues: range(4).map((index) => ({
      id: `MM-2026-${pad(index + 1)}`,
      issue: {
        lo: `Seed permit issue ${index + 1}`,
        en: `Seed permit issue ${index + 1}`,
      },
    })),
    paymentCertificates,
    movementRequests: range(10).map((index) => ({
      id: `MR-2026-${pad(index + 1)}`,
      certId: paymentCertificates[index % paymentCertificates.length].id,
      certNumber: paymentCertificates[index % paymentCertificates.length].certNumber,
      company: paymentCertificates[index % paymentCertificates.length].company,
      mineral: paymentCertificates[index % paymentCertificates.length].mineral,
      maxQuotaTons: paymentCertificates[index % paymentCertificates.length].maxQuotaTons,
      requestedTons: 20 + index * 5,
      origin: `Origin ${index + 1}`,
      destination: `Destination ${index + 1}`,
      plate: `${index + 1}A ${2200 + index}`,
      driver: `Driver ${index + 1}`,
      remark: index % 2 === 0 ? "" : "Priority",
      status: ["draft", "pending_payment_verify", "approved", "issued"][index % 4],
      createdDate: `2026-04-${pad(index + 1, 2)}`,
      concession: `Concession ${index + 1}`,
    })),
  };
}

function buildTransportManifestConfig(companies) {
  const checkpoints = [
    { id: "CP-SVK", name: "Savannakhet Border Gate", nameEn: "Savannakhet Border Gate" },
    { id: "CP-NPN", name: "Na Phao Border Gate", nameEn: "Na Phao Border Gate" },
    { id: "CP-LBW", name: "Lao Bao Border Gate", nameEn: "Lao Bao Border Gate" },
    { id: "CP-BTN", name: "Boten Border Gate", nameEn: "Boten Border Gate" },
    { id: "CP-HXY", name: "Houay Xay Border Gate", nameEn: "Houay Xay Border Gate" },
    { id: "CP-VNT", name: "Vang Tao Border Gate", nameEn: "Vang Tao Border Gate" },
    { id: "CP-TXK", name: "Thakhek Port Gate", nameEn: "Thakhek Port Gate" },
  ];
  const wimStations = [
    { id: "WIM-VTE", name: "Vientiane WIM", nameEn: "Vientiane WIM" },
    { id: "WIM-SVK", name: "Savannakhet WIM", nameEn: "Savannakhet WIM" },
    { id: "WIM-LPB", name: "Luang Prabang WIM", nameEn: "Luang Prabang WIM" },
  ];
  const fleetVehicles = range(8).map((index) => ({
    plate: `${index + 1}A ${8800 + index}`,
    driver: `Driver ${index + 1}`,
    vehicleType: ["Container", "20 Ton Truck", "30 Ton Truck", "Trailer"][index % 4],
  }));
  const epermits = range(10).map((index) => ({
    id: `MM-2026-${pad(index + 1)}`,
    company: companies[index % companies.length] || `Company ${index + 1}`,
    mineral: ["Gold", "Copper", "Iron", "Coal"][index % 4],
    originMine: `Mine ${index + 1}`,
    salesRef: `MSD-2026-${pad(index + 1)}`,
    declaredWeight: 18 + index * 2,
    checkpointId: checkpoints[index % checkpoints.length].id,
  }));

  return {
    manifests: range(10).map((index) => ({
      id: `QTM-2026-${pad(index + 1)}`,
      company: companies[index % companies.length] || `Company ${index + 1}`,
      mineral: ["Gold", "Copper", "Iron", "Coal"][index % 4],
      plate: fleetVehicles[index % fleetVehicles.length].plate,
      driver: fleetVehicles[index % fleetVehicles.length].driver,
      vehicleType: fleetVehicles[index % fleetVehicles.length].vehicleType,
      declaredWeight: 18 + index * 2,
      actualWeight: index % 3 === 0 ? null : 18 + index * 2 + 0.5,
      wimStation: index % 3 === 0 ? null : wimStations[index % wimStations.length].id,
      wimTime: index % 3 === 0 ? null : `2026-04-${pad(index + 1, 2)} 08:30`,
      originMine: `Mine ${index + 1}`,
      checkpointId: checkpoints[index % checkpoints.length].id,
      status: ["draft", "active", "checkpoint", "completed", "flagged"][index % 5],
      ePermitRef: epermits[index % epermits.length].id,
      salesRef: epermits[index % epermits.length].salesRef,
      taxRisRef: `TRX-2026-${pad(index + 1)}`,
      createdAt: `2026-04-${pad(index + 1, 2)}`,
      notes: index % 5 === 4 ? "Variance detected" : "",
      issuedBy: `Officer ${index + 1}`,
      issuedAt: `2026-04-${pad(index + 1, 2)} 09:00`,
      customsRef: index % 2 === 0 ? `D41-2026-${pad(index + 1)}` : "",
    })),
    epermits,
    fleetVehicles,
    minerals: ["Gold", "Copper", "Iron", "Coal", "Tin", "Silver"],
    companies,
    checkpoints,
    wimStations,
  };
}

async function ensureApprovalWorkflows(client) {
  const count = await getCount(client, "approval_workflows");
  for (const index of range(Math.max(0, 50 - count))) {
    await client.query(
      `
        insert into approval_workflows (module_id, name_lao, name_en, steps, is_active, created_at, updated_at)
        values ($1, $2, $3, $4::jsonb, true, now(), now())
      `,
      [
        `seed_module_${pad(index + 1)}`,
        `Seed Workflow ${index + 1}`,
        `Seed Workflow ${index + 1}`,
        JSON.stringify([
          { step: 1, role: "reviewer", status: "pending" },
          { step: 2, role: "director", status: "waiting" },
        ]),
      ],
    );
  }
}

async function ensureFormulas(client) {
  const count = await getCount(client, "formulas");
  for (const index of range(Math.max(0, 50 - count))) {
    await client.query(
      `
        insert into formulas (code, name_lao, name_en, formula, variables, module_id, description, is_active, created_at, updated_at)
        values ($1, $2, $3, $4, $5::jsonb, $6, $7, true, now(), now())
        on conflict (code) do nothing
      `,
      [
        `SEED_FORMULA_${pad(index + 1)}`,
        `Seed Formula ${index + 1}`,
        `Seed Formula ${index + 1}`,
        "base_amount * rate",
        JSON.stringify(["base_amount", "rate"]),
        `seed_module_${(index % 10) + 1}`,
        `Generated seed formula ${index + 1}`,
      ],
    );
  }
}

async function ensureRolePermissions(client) {
  const count = await getCount(client, "role_permissions");
  for (const index of range(Math.max(0, 50 - count))) {
    await client.query(
      `
        insert into role_permissions (role_name, display_name_lao, display_name_en, module_access, menu_access, is_system, created_at, updated_at)
        values ($1, $2, $3, $4::jsonb, $5::jsonb, false, now(), now())
        on conflict (role_name) do nothing
      `,
      [
        `seed_role_${pad(index + 1)}`,
        `Seed Role ${index + 1}`,
        `Seed Role ${index + 1}`,
        JSON.stringify(["dashboard", "permits", "reports"]),
        JSON.stringify(["/dashboard", "/permits", "/reports"]),
      ],
    );
  }
}

async function ensureMineralResourceSummary(client) {
  const count = await getCount(client, "mineral_resource_summary");
  for (const index of range(Math.max(0, 50 - count))) {
    await client.query(
      `
        insert into mineral_resource_summary (mineral_type, total_amount, rate, total_fee, year)
        values ($1, $2, $3, $4, $5)
      `,
      [
        `Seed Mineral ${index + 1}`,
        1000 + index * 25,
        `${2 + (index % 5)}%`,
        250000 + index * 10000,
        2026,
      ],
    );
  }
}

async function ensureAuditLogs(client) {
  const count = await getCount(client, "audit_logs");
  for (const index of range(Math.max(0, 50 - count))) {
    await client.query(
      `
        insert into audit_logs (id, user_id, user_name, action, module_name, module_label, record_id, field_name, old_value, new_value, ip_address, timestamp)
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, now())
      `,
      [
        `audit-seed-${pad(index + 1)}`,
        `seed-user-${pad(index + 1)}`,
        `Seed User ${index + 1}`,
        "seed_update",
        "seed_module",
        "Seed Module",
        `record-${pad(index + 1)}`,
        "status",
        "old",
        "new",
        "127.0.0.1",
      ],
    );
  }
}

async function ensureInternalAttendance(client) {
  const count = await getCount(client, "internal_attendance");
  for (const index of range(Math.max(0, 50 - count))) {
    await client.query(
      `
        insert into internal_attendance (staff_id, staff_name, month, days_present, days_absent, days_leave, data, created_at)
        values ($1, $2, $3, $4, $5, $6, $7::jsonb, now())
      `,
      [
        `STAFF-${pad(index + 1)}`,
        `Staff ${index + 1}`,
        `2026-${pad((index % 12) + 1, 2)}`,
        20 + (index % 5),
        index % 3,
        index % 2,
        JSON.stringify({ shift: "office", source: "seed" }),
      ],
    );
  }
}

async function ensureInternalOtRequests(client) {
  const count = await getCount(client, "internal_ot_requests");
  for (const index of range(Math.max(0, 50 - count))) {
    await client.query(
      `
        insert into internal_ot_requests (staff_id, staff_name, date, hours, reason, status, approved_by, created_at)
        values ($1, $2, $3, $4, $5, $6, $7, now())
      `,
      [
        `STAFF-${pad(index + 1)}`,
        `Staff ${index + 1}`,
        `2026-04-${pad((index % 28) + 1, 2)}`,
        1 + (index % 4),
        `Seed OT request ${index + 1}`,
        ["pending", "approved", "rejected"][index % 3],
        `Manager ${1 + (index % 5)}`,
      ],
    );
  }
}

async function ensureInternalKpi(client) {
  const count = await getCount(client, "internal_kpi_data");
  for (const index of range(Math.max(0, 50 - count))) {
    await client.query(
      `
        insert into internal_kpi_data (staff_id, staff_name, quarter, score, target, data, approved, approved_at, created_at)
        values ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, now())
      `,
      [
        `STAFF-${pad(index + 1)}`,
        `Staff ${index + 1}`,
        `2026-Q${(index % 4) + 1}`,
        70 + (index % 25),
        90,
        JSON.stringify({ metric: "delivery", source: "seed" }),
        index % 2,
        index % 2 ? `2026-04-${pad((index % 28) + 1, 2)}` : null,
      ],
    );
  }
}

async function ensureTaxrisInvoices(client, companies) {
  const count = await getCount(client, "taxris_invoices");
  for (const index of range(Math.max(0, 50 - count))) {
    await client.query(
      `
        insert into taxris_invoices (tracking_number, calculation_id, company, company_tin, mineral, amount, currency, status, submitted_at, paid_at, payment_ref)
        values ($1, $2, $3, $4, $5, $6, 'LAK', $7, now(), $8, $9)
        on conflict (tracking_number) do nothing
      `,
      [
        `TRK-2026-${pad(index + 1, 4)}`,
        `#CALC-${pad(index + 1, 4)}`,
        companies[index % companies.length] || `Company ${index + 1}`,
        `TIN-${pad(index + 1, 5)}`,
        ["Gold", "Copper", "Iron", "Coal"][index % 4],
        25000000 + index * 1000000,
        index % 3 === 0 ? "pending" : "paid",
        index % 3 === 0 ? null : new Date(),
        index % 3 === 0 ? null : `PAY-${pad(index + 1, 4)}`,
      ],
    );
  }
}

async function ensureUserPasswords(client) {
  const count = await getCount(client, "user_passwords");
  for (const index of range(Math.max(0, 50 - count))) {
    await client.query(
      `
        insert into user_passwords (email, password_hash, updated_at)
        values ($1, $2, now())
      `,
      [`seed.user.${pad(index + 1)}@example.com`, `seed-hash-${pad(index + 1, 8)}`],
    );
  }
}

async function ensureSystemConfig(client, companies) {
  const configs = {
    border_gate_page: buildBorderGateConfig(),
    alert_system_page: buildAlertConfig(),
    prepaid_tax_page: buildPrepaidTaxConfig(companies),
    invoicing_page: buildInvoicingConfig(companies),
    route_locking_page: buildRouteConfig(companies),
    fund_management_page: buildFundConfig(companies),
    discrepancy_report_page: buildDiscrepancyConfig(companies),
    heavy_machinery_page: buildHeavyMachineryConfig(companies),
    epermit_page: buildEPermitConfig(companies),
    transport_manifest_page: buildTransportManifestConfig(companies),
  };

  for (const [key, value] of Object.entries(configs)) {
    await upsertSystemConfig(client, key, value);
  }

  const count = await getCount(client, "system_config");
  for (const index of range(Math.max(0, 50 - count))) {
    await upsertSystemConfig(client, `seed.extra.${pad(index + 1, 4)}`, {
      index: index + 1,
      seededAt: new Date().toISOString(),
      note: "Seed filler config to satisfy minimum record target",
    });
  }
}

async function main() {
  const client = new Client({ connectionString });
  await client.connect();

  try {
    const companyRows = await client.query(
      "select name_lao from companies where deleted is not true order by id asc limit 12",
    );
    const companies = companyRows.rows
      .map((row) => row.name_lao)
      .filter(Boolean);

    await ensureSystemConfig(client, companies);
    await ensureApprovalWorkflows(client);
    await ensureFormulas(client);
    await ensureRolePermissions(client);
    await ensureMineralResourceSummary(client);
    await ensureAuditLogs(client);
    await ensureInternalAttendance(client);
    await ensureInternalOtRequests(client);
    await ensureInternalKpi(client);
    await ensureTaxrisInvoices(client, companies);
    await ensureUserPasswords(client);

    console.log("Seed completed successfully.");
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
