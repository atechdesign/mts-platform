const fs = require("fs");
const path = require("path");

const dataDir = path.join(__dirname, "../data");

// Load databases
const companies = JSON.parse(
  fs.readFileSync(path.join(dataDir, "companies.json")),
);
let quotas = [];
let calculations = [];
let permits = [];

// Pick top 20 valid companies with license
const selectedCompanies = companies.filter((c) => c.nameLao).slice(0, 20);

// Helpers
const statuses = {
  calc: [
    "draft",
    "pending",
    "pending_director",
    "pending_payment",
    "approved",
    "rejected",
  ],
  permit: [
    "waiting",
    "pending_review",
    "pending_permit",
    "rejected",
    "in_transit",
    "arrived_checkpoint",
    "exported",
  ],
};

function getRandomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Fixed unit mapping for realism
const mineralUnits = {
  ທອງ: "oz",
  ເຫຼັກ: "ton",
  ຖ່ານຫີນ: "ton",
  ບາຣິດ: "ton",
  ຄໍາ: "oz",
  ຊືນ: "ton",
};

// 1. Generate Quotas (20)
selectedCompanies.forEach((c, index) => {
  const mineral = c.minerals && c.minerals.length > 0 ? c.minerals[0] : "ທອງຄຳ";
  const unit = mineralUnits[mineral] || "ton";
  const annual = getRandomInt(1000, 50000);

  quotas.push({
    id: `QTA-2026-${String(index + 1).padStart(3, "0")}-Q1`,
    company: c.nameLao,
    companyEn: `${c.nameLao} Co., Ltd`,
    mineral: mineral,
    mineralEn: mineral,
    concession: c.licenseNo || `ສຳປະທານ 00${index + 1}`,
    annual: annual,
    used: 0,
    transported: 0,
    unit: unit,
    approval: "approved",
  });
});

// 2. Generate Calculations (20)
quotas.forEach((qta, index) => {
  const isApproved = index < 15; // 75% are approved to let us make permits
  const st = isApproved
    ? "approved"
    : statuses.calc[getRandomInt(0, statuses.calc.length - 1)];
  const qty = getRandomInt(100, Math.floor(qta.annual / 3)); // Consume portion of annual quota

  // Actually update quota used amount natively if approved
  if (isApproved) {
    qta.used += qty;
  }

  const totalVal = qty * getRandomInt(50, 2000);

  // Construct calc
  const calc = {
    id: `#MTS-${10000 + index + 1}`,
    company: qta.company,
    companyTin: String(10000000000 + index),
    companyAddress: "Vientiane, Laos",
    companyPhone: "020 5555 5555",
    companyNameEn: qta.companyEn,
    quotaRef: qta.id, // Our custom link back to Quota
    mineral: qta.mineral,
    quantity: qty.toLocaleString(),
    quantityUnit: qta.unit,
    totalValue: totalVal,
    grandTotalNumeric: totalVal,
    dueDate: new Date(Date.now() + 86400000 * getRandomInt(1, 30))
      .toISOString()
      .split("T")[0],
    status: st,
    statusLabel: st === "approved" ? "ສຳເລັດ" : "ລໍຖ້າ",
    province: "ຜົ້ງສາລີ",
    submitterName: "ທ. ສົມບັດ",
    createdAt: new Date(
      Date.now() - 86400000 * getRandomInt(1, 10),
    ).toISOString(),
    items: [
      {
        mineralType: qta.mineral,
        mineralLabel: qta.mineral,
        quantity: qty.toString(),
        quantityUnit: qta.unit,
        moisture: "12",
        quality: "98",
        marketPrice: "1500",
        contractNumber: `C${1000 + index}`,
        date: new Date().toISOString().split("T")[0],
        totalValue: totalVal,
        unitPrice: 1500,
        salesValue: totalVal * 2,
        rate: 3,
      },
    ],
  };

  calculations.push(calc);

  // 3. Generate Permits for Approved Calculations
  if (isApproved) {
    const permitSt =
      statuses.permit[getRandomInt(0, statuses.permit.length - 1)];

    if (permitSt === "exported") {
      qta.transported += qty;
    }

    permits.push({
      id: `MM-2026-${String(index + 1).padStart(3, "0")}`,
      calcRefId: calc.id,
      quotaRef: qta.id,
      company: calc.company,
      companyTin: calc.companyTin,
      companyEn: calc.companyNameEn,
      licenseNo: qta.concession,
      mineral: calc.mineral,
      quantity: calc.quantity,
      qtyUnit: qta.unit,
      trucks: getRandomInt(5, 50),
      checkpoint: "ດ່ານສາກົນ ບໍ່ເຕັນ (Luang Namtha)",
      requestDate: new Date(Date.now() - 86400000 * 2).toISOString(),
      amountTotal: calc.totalValue,
      status: permitSt,
      // Mock Reference Uploads
      uploadedDocs: [
        {
          id: "d1",
          name: "User Uploaded Reference.pdf",
          url: "/mock-user-doc.pdf",
          status: "ok",
        },
        {
          id: "d2",
          name: "Resource_Calculation_Letter.pdf",
          url: "/mock-calc-letter.pdf",
          status: "ok",
        },
        {
          id: "d3",
          name: "TaxRIS_Invoice.pdf",
          url: "/mock-invoice.pdf",
          status: "ok",
        },
      ],
    });
  }
});

// Final Validation ensuring Quota Math is not broken
quotas.forEach((q) => {
  if (q.used > q.annual) q.used = q.annual;
  if (q.transported > q.used) q.transported = q.used;
});

// Write to files
fs.writeFileSync(
  path.join(dataDir, "quotas.json"),
  JSON.stringify(quotas, null, 2),
);
fs.writeFileSync(
  path.join(dataDir, "calculations.json"),
  JSON.stringify(calculations, null, 2),
);
fs.writeFileSync(
  path.join(dataDir, "permit_requests.json"),
  JSON.stringify(permits, null, 2),
);

console.log(`✅ Successfully seeded:
 - ${quotas.length} Quotas
 - ${calculations.length} Resource Calculations
 - ${permits.length} Permit Requests`);
