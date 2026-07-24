import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import CommitmentNoticeViewer from "./CommitmentNoticeViewer";
import type { SavedCalculation } from "@/lib/calculationStore";

const calc = {
  id: "MTS-63570",
  company: "ບໍລິສັດ AIDC ຊຸກຍູ້ແຮ່ທາດ ຈຳກັດ",
  companyTin: "9990000001",
  companyAddress: "ນະຄອນຫຼວງວຽງຈັນ",
  companyPhone: "02000000001",
  companyNameEn: "AIDC Minerals Co., Ltd.",
  mineral: "ແຮ່ເຫຼັກ",
  quantity: "10",
  totalValue: "1071.18",
  grandTotalNumeric: 107.12,
  dueDate: "2026-06-30",
  status: "approved",
  statusLabel: "ອະນຸມັດແລ້ວ",
  risk: "low",
  riskColor: "",
  riskBg: "",
  riskBorder: "",
  riskDot: "",
  createdAt: "2026-06-14T09:00:00+07:00",
  documentNumber: "MTS-63570",
  taxrisStatus: "paid",
  taxrisPaymentRef: "TEST-CD000",
  taxrisBarcode: "N261090000595",
  taxrisTrackingNumber: "TRK-2026-0001",
  taxrisPaidAt: "2026-06-14T00:00:00+07:00",
  items: [],
  workflowSteps: [],
} satisfies SavedCalculation;

const html = renderToStaticMarkup(<CommitmentNoticeViewer calc={calc} />);

assert.match(
  html,
  /ສາທາລະນະລັດ/,
  "official TaxRIS proof should render the Lao government heading",
);
assert.match(
  html,
  /ໃບຢັ້ງຢືນຫຼັກຖານການຊຳລະ TaxRIS/,
  "official TaxRIS proof should have a centered formal title",
);
assert.match(
  html,
  /ບໍລິສັດ AIDC ຊຸກຍູ້ແຮ່ທາດ ຈຳກັດ/,
  "official TaxRIS proof should carry company data from the calculation",
);
assert.match(
  html,
  /N261090000595/,
  "official TaxRIS proof should show the TaxRIS barcode",
);
assert.match(
  html,
  /TEST-CD000/,
  "official TaxRIS proof should show the TaxRIS payment reference",
);
assert.match(
  html,
  /ຜູ້ກວດສອບ/,
  "official TaxRIS proof should include officer signature space",
);
assert.match(
  html,
  /ຜູ້ອະນຸມັດ/,
  "official TaxRIS proof should include approver signature space",
);
assert.match(
  html,
  /ປະທັບຕາ/,
  "official TaxRIS proof should include an official stamp area",
);

