// ການລົງທະບຽນ ແລະ ຢັ້ງຢືນບໍລິສັດ — TIN lookup → OTP → multipart submit →
// track REG-… → admin approval chain (registration_approvals) → companies +
// portal account → 8-section verification rounds with portal resubmit.
// Every endpoint/table/status verified against mts-api-v3:
//   routes/portal-register.ts, routes/admin-registrations.ts,
//   routes/admin-verifications.ts, routes/portal-company-verifications.ts,
//   services/registration-approval.service.ts,
//   services/company-verification-approval.service.ts,
//   db/schema/portal-register.ts, db/schema/portal-approvals.ts.

import type { FlowDefinition } from "../types";

export const registrationFlow: FlowDefinition = {
  id: "registration",
  title: {
    lo: "ການລົງທະບຽນ ແລະ ຢັ້ງຢືນບໍລິສັດ",
    en: "Company Registration & Verification",
  },
  description: {
    lo: "ເສັ້ນທາງເຕັມ: ຄົ້ນຫາ TIN → OTP → ສົ່ງຟອມ (REG-…) → ຕິດຕາມ → ຄິວອະນຸມັດຫຼາຍຂັ້ນ → ສ້າງບໍລິສັດ + ບັນຊີ Portal → ຮອບຢັ້ງຢືນ 8 ໝວດ",
    en: "Full path: TIN lookup → OTP → form submit (REG-…) → tracking → multi-step approval chain → company + portal account creation → 8-section verification rounds.",
  },
  category: "module",
  lanes: ["company", "officer", "director"],
  nodes: [
    {
      id: "rg-tin",
      label: { lo: "ຄົ້ນຫາຂໍ້ມູນດ້ວຍ TIN", en: "TIN Lookup" },
      description: {
        lo: "Portal ສົ່ງເລກ TIN ໄປຄົ້ນໃນຕາຕະລາງ companies — ຖ້າພົບ ລະບົບສົ່ງ ຊື່, ທີ່ຢູ່, ຜູ້ອຳນວຍການ ກັບມາ prefill ຟອມ (found=false ຖ້າບໍ່ພົບ)",
        en: "The portal posts the TIN, the API looks it up in companies — if found, name/address/director come back to prefill the form (found=false otherwise).",
      },
      actor: "company",
      app: "portal",
      step: 0,
      apiEndpoints: ["POST /api/business-detail"],
      dbTables: ["companies"],
    },
    {
      id: "rg-otp",
      label: { lo: "ຂໍ ແລະ ຢັ້ງຢືນ OTP", en: "Request & Verify OTP" },
      description: {
        lo: "ລະບົບອອກລະຫັດ 6 ໂຕ ອາຍຸ 10 ນາທີ ບັນທຶກໃສ່ otp_codes — ສົ່ງທາງອີເມວ (SMS ຍັງບໍ່ມີ provider) ແລ້ວຢັ້ງຢືນຄືນ → ໝາຍ used=true",
        en: "A 6-digit code (10-min TTL) is stored in otp_codes — delivered by email (no SMS provider yet), then verified and marked used=true.",
      },
      actor: "company",
      app: "portal",
      step: 1,
      apiEndpoints: ["POST /api/regis-requests/otp", "POST /api/regis-requests/verify"],
      dbTables: ["otp_codes"],
    },
    {
      id: "rg-submit",
      label: { lo: "ສົ່ງຟອມລົງທະບຽນ (REG-…)", en: "Submit Registration (REG-…)" },
      description: {
        lo: "ສົ່ງ multipart form (ຂໍ້ມູນທຸລະກິດ + ເຈົ້າຂອງ + admin + ໄຟລ໌ເອກະສານ) → ສ້າງແຖວ register_requests status=pending, ໄຟລ໌ເກັບໃສ່ /uploads, ແລ້ວ initApprovals ສ້າງສາຍຂັ້ນອະນຸມັດ",
        en: "Multipart submit (business + owner + admin data + document files) → creates register_requests row status=pending, stores files under /uploads, then initApprovals builds the approval chain.",
      },
      actor: "company",
      app: "portal",
      step: 2,
      apiEndpoints: ["POST /api/regis-requests"],
      dbTables: ["register_requests", "registration_approvals"],
    },
    {
      id: "rg-track",
      label: { lo: "ຕິດຕາມສະຖານະຄຳຮ້ອງ", en: "Track Application" },
      description: {
        lo: "ບໍລິສັດໃຊ້ Track ID REG-… ສອບຖາມສະຖານະ (pending / approved / rejected) ພ້ອມ reviewer_notes ເມື່ອຖືກປະຕິເສດ",
        en: "The company polls its REG-… track ID for status (pending / approved / rejected) plus reviewer_notes when rejected.",
      },
      actor: "company",
      app: "portal",
      step: 3,
      apiEndpoints: ["GET /api/regis-requests/track/:trackId"],
      dbTables: ["register_requests"],
    },
    {
      id: "rg-inbox",
      label: { lo: "ການອະນຸມັດ", en: "Approval Management" },
      description: {
        lo: "ຄິວຄຳຮ້ອງລົງທະບຽນຝັ່ງ admin — ສະແດງລາຍການ, ຈຳນວນລໍຖ້າ ແລະ ສະຖິຕິ ເພື່ອແບ່ງວຽກກວດສອບ",
        en: "The admin-side registration queue — list, pending count and statistics for triaging review work.",
      },
      actor: "officer",
      app: "admin",
      step: 3,
      pageRoute: "/approval-management",
      apiEndpoints: [
        "GET /api/admin/regis-requests",
        "GET /api/admin/regis-requests/pending-count",
      ],
      dbTables: ["register_requests"],
      liveStat: {
        source: "regisPendingCount",
        count: (rows) => Number(rows[0]?.count ?? 0),
        label: { lo: "ຄຳຮ້ອງລໍຖ້າກວດ", en: "registrations pending" },
        thresholds: { warnAt: 5, criticalAt: 15 },
      },
    },
    {
      id: "rg-review",
      label: { lo: "ກວດເອກະສານ ແລະ ອະນຸມັດ/ປະຕິເສດ", en: "Review & Approve/Reject" },
      description: {
        lo: "ເຈົ້າໜ້າທີ່ກວດເອກະສານ ແລ້ວອະນຸມັດຂັ້ນປັດຈຸບັນ (ຕາມ stepOrder ໃນ registration_approvals) ຫຼື ປະຕິເສດ — ມີ bulk-approve/bulk-reject ສຳລັບຫຼາຍລາຍການ",
        en: "Officers review documents and approve the current step (by stepOrder in registration_approvals) or reject — bulk-approve/bulk-reject handle batches.",
      },
      actor: "officer",
      app: "admin",
      step: 4,
      pageRoute: "/approval-management",
      apiEndpoints: [
        "PATCH /api/admin/regis-requests/:id/approve",
        "PATCH /api/admin/regis-requests/:id/reject",
        "POST /api/admin/regis-requests/bulk-approve",
        "POST /api/admin/regis-requests/bulk-reject",
      ],
      dbTables: ["registration_approvals", "register_requests"],
      gates: [
        {
          lo: "ປະຕິເສດຕ້ອງມີເຫດຜົນຢ່າງໜ້ອຍ 10 ຕົວອັກສອນ (REASON_TOO_SHORT)",
          en: "Rejection requires a reason of at least 10 characters (REASON_TOO_SHORT)",
        },
        {
          lo: "ບໍ່ມີຂັ້ນ pending ເຫຼືອ → 409 ALREADY_TERMINAL",
          en: "No pending step left → 409 ALREADY_TERMINAL",
        },
      ],
    },
    {
      id: "rg-final",
      label: { lo: "ອະນຸມັດຂັ້ນສຸດທ້າຍ (ສ້າງບໍລິສັດ + ບັນຊີ)", en: "Terminal Approval (Create Company + Account)" },
      description: {
        lo: "ເມື່ອຂັ້ນ terminal ຖືກອະນຸມັດ — ໃນ transaction ດຽວ: upsert companies (ຈັບຄູ່ TIN), ສ້າງ system_users role=operator_admin ຜູກ companyId, ແລ້ວສົ່ງອີເມວ registration_approved ພ້ອມລະຫັດຜ່ານຊົ່ວຄາວ",
        en: "On terminal approval — in one transaction: upsert companies (matched by TIN), create a system_users row role=operator_admin linked by companyId, then email registration_approved with a temporary password.",
      },
      actor: "director",
      app: "admin",
      step: 5,
      pageRoute: "/approval-management",
      apiEndpoints: ["PATCH /api/admin/regis-requests/:id/approve"],
      dbTables: ["register_requests", "registration_approvals", "companies", "system_users"],
      gates: [
        {
          lo: "ອີເມວ admin ຕ້ອງບໍ່ຊ້ຳໃນ system_users (409 EMAIL_TAKEN)",
          en: "Admin email must not already exist in system_users (409 EMAIL_TAKEN)",
        },
      ],
    },
    {
      id: "rg-company",
      label: { lo: "ຂໍ້ມູນບໍລິສັດ", en: "Company Data" },
      description: {
        lo: "ບໍລິສັດໃໝ່ປະກົດໃນໜ້າຂໍ້ມູນບໍລິສັດ — ເລີ່ມຕົ້ນ statusType=pending_verification ຈົນກວ່າຈະຜ່ານຮອບຢັ້ງຢືນ",
        en: "The new company appears on the company-data page — initially statusType=pending_verification until it passes verification.",
      },
      actor: "officer",
      app: "admin",
      step: 6,
      pageRoute: "/company-management",
      apiEndpoints: ["GET /api/companies"],
      dbTables: ["companies"],
    },
    {
      id: "rg-verify-submit",
      label: { lo: "ຍື່ນຂໍ້ມູນຢັ້ງຢືນ 8 ໝວດ", en: "Submit 8-Section Verification" },
      description: {
        lo: "ຜູ້ປະກອບການກອກຂໍ້ມູນ 8 ໝວດ (step1_company_type … step8_labor) ສົ່ງເຂົ້າ company_verifications status=pending — ຕິດຕາມຂອງຕົນຜ່ານ my-company-verifications",
        en: "The operator fills 8 sections (step1_company_type … step8_labor) into company_verifications status=pending — tracking their own via my-company-verifications.",
      },
      actor: "company",
      app: "portal",
      step: 7,
      apiEndpoints: [
        "POST /api/admin/company-verifications",
        "GET /api/my-company-verifications",
      ],
      dbTables: ["company_verifications"],
    },
    {
      id: "rg-verify-review",
      label: { lo: "ກວດຢັ້ງຢືນແຍກຕາມໝວດ", en: "Per-Section Verification Review" },
      description: {
        lo: "ເຈົ້າໜ້າທີ່ອະນຸມັດ/ປະຕິເສດແຕ່ລະໝວດ — ຜົນແຕ່ລະໝວດບັນທຶກໃສ່ company_verification_approvals ເປັນຖານຂອງ gate ອະນຸມັດສຸດທ້າຍ",
        en: "Officers approve/reject each section — per-section results land in company_verification_approvals and feed the final-approval gate.",
      },
      actor: "officer",
      app: "admin",
      step: 8,
      pageRoute: "/approval-management",
      apiEndpoints: [
        "PATCH /api/admin/company-verifications/:id/sections/approve",
        "PATCH /api/admin/company-verifications/:id/sections/reject",
      ],
      dbTables: ["company_verification_approvals", "company_verifications"],
    },
    {
      id: "rg-resubmit",
      label: { lo: "ແກ້ໄຂ ແລະ ສົ່ງໝວດຄືນ", en: "Fix & Resubmit Section" },
      description: {
        lo: "ໝວດທີ່ຖືກປະຕິເສດ ບໍລິສັດແກ້ໄຂແລ້ວສົ່ງຄືນ — ລະບົບ merge ໃສ່ sections jsonb, ຕັ້ງ status=section_in_review ແລະ reset ແຖວອະນຸມັດຂອງໝວດນັ້ນເປັນ pending ໂດຍບໍ່ແຕະໝວດອື່ນ",
        en: "Rejected sections are fixed and resubmitted — merged into the sections jsonb, status set to section_in_review, and that section's approval row reset to pending without touching siblings.",
      },
      actor: "company",
      app: "portal",
      step: 8,
      apiEndpoints: ["PATCH /api/company-verifications/:id/sections/resubmit"],
      dbTables: ["company_verifications", "company_verification_approvals"],
      gates: [
        {
          lo: "ຕ້ອງເປັນເຈົ້າຂອງ record (user_id ກົງ JWT) ຫຼື role ໃນກຸ່ມ approver",
          en: "Caller must own the record (user_id matches JWT) or hold an approver role",
        },
      ],
    },
    {
      id: "rg-verify-final",
      label: { lo: "ອະນຸມັດຢັ້ງຢືນສຸດທ້າຍ", en: "Final Verification Approval" },
      description: {
        lo: "ເມື່ອທຸກໝວດ approved ຄົບ — ຫົວໜ້າອະນຸມັດສຸດທ້າຍ → company_verifications status=approved ແລະ companies.statusType ກາຍເປັນ verified",
        en: "Once every section is approved — the director gives final approval → company_verifications status=approved and companies.statusType flips to verified.",
      },
      actor: "director",
      app: "admin",
      step: 9,
      pageRoute: "/approval-management",
      apiEndpoints: [
        "PATCH /api/admin/company-verifications/:id/approve",
        "POST /api/admin/company-verifications/bulk-approve",
      ],
      dbTables: ["company_verifications", "company_verification_approvals", "companies"],
      gates: [
        {
          lo: "ທຸກໝວດຕ້ອງ approved ກ່ອນ (SECTIONS_NOT_ALL_APPROVED)",
          en: "Every section must be approved first (SECTIONS_NOT_ALL_APPROVED)",
        },
      ],
    },
  ],
  edges: [
    {
      source: "rg-tin",
      target: "rg-otp",
      label: { lo: "ຂໍ້ມູນບໍລິສັດຈາກ TIN ຖືກ prefill ໄປໃສ່ຟອມລົງທະບຽນ", en: "TIN company data prefills the registration form" },
      kind: "data",
    },
    {
      source: "rg-otp",
      target: "rg-submit",
      label: {
        lo: "OTP ຖືກຢັ້ງຢືນ (used=true) ຈຶ່ງໄປຂັ້ນສົ່ງຟອມ — ກວດຢູ່ຝັ່ງ Portal",
        en: "OTP verified (used=true) before submit — enforced portal-side",
      },
      kind: "status",
    },
    {
      source: "rg-submit",
      target: "rg-track",
      label: { lo: "track_id REG-… ຖືກສົ່ງຄືນ ໄປໃຊ້ຕິດຕາມຄຳຮ້ອງ", en: "track_id REG-… returned for tracking" },
      kind: "data",
    },
    {
      source: "rg-submit",
      target: "rg-inbox",
      label: {
        lo: "ຄຳຮ້ອງ + ເອກະສານ ຖືກສົ່ງເຂົ້າຄິວກວດສອບ (status=pending)",
        en: "Application + documents enter the review queue (status=pending)",
      },
      kind: "data",
    },
    {
      source: "rg-inbox",
      target: "rg-review",
      label: {
        lo: "ລາຍລະອຽດຄຳຮ້ອງ + ປະຫວັດຂັ້ນອະນຸມັດ ຖືກເປີດໄປກວດເອກະສານ",
        en: "Application detail + approval history opened for review",
      },
      kind: "data",
    },
    {
      source: "rg-review",
      target: "rg-final",
      label: {
        lo: "ຂັ້ນກ່ອນໜ້າ approved ຄົບ → ຂັ້ນ terminal ຖືກສົ່ງໄປຫາຫົວໜ້າ",
        en: "Earlier steps approved → terminal step reaches the director",
      },
      kind: "status",
    },
    {
      source: "rg-review",
      target: "rg-track",
      label: {
        lo: "ປະຕິເສດ → status=rejected + reviewer_notes ຖືກສະແດງໄປໜ້າຕິດຕາມ",
        en: "Rejected → status=rejected + reviewer_notes shown on tracking",
      },
      kind: "status",
    },
    {
      source: "rg-final",
      target: "rg-company",
      label: {
        lo: "ອະນຸມັດ terminal → companies + ບັນຊີ system_users (operator_admin) ຖືກສ້າງອັດຕະໂນມັດ",
        en: "Terminal approval auto-creates companies + system_users (operator_admin) account",
      },
      kind: "trigger",
    },
    {
      source: "rg-company",
      target: "rg-verify-submit",
      label: {
        lo: "ບໍລິສັດ statusType=pending_verification ໄປຕໍ່ຮອບຢັ້ງຢືນ",
        en: "Company with statusType=pending_verification proceeds to verification",
      },
      kind: "status",
    },
    {
      source: "rg-verify-submit",
      target: "rg-verify-review",
      label: {
        lo: "ຂໍ້ມູນ 8 ໝວດ ຖືກສົ່ງເຂົ້າຄິວກວດຢັ້ງຢືນ (status=pending)",
        en: "8 sections enter the verification review queue (status=pending)",
      },
      kind: "data",
    },
    {
      source: "rg-verify-review",
      target: "rg-resubmit",
      label: {
        lo: "ໝວດທີ່ rejected ຖືກສົ່ງຄືນ ໄປໃຫ້ບໍລິສັດແກ້ໄຂ",
        en: "Rejected sections go back to the company for fixes",
      },
      kind: "status",
    },
    {
      source: "rg-resubmit",
      target: "rg-verify-review",
      label: {
        lo: "ໝວດທີ່ແກ້ແລ້ວ ຖືກ merge ໄປ sections + reset ເປັນ pending (status=section_in_review)",
        en: "Fixed section merged into sections + approval reset to pending (status=section_in_review)",
      },
      kind: "data",
    },
    {
      source: "rg-verify-review",
      target: "rg-verify-final",
      label: {
        lo: "ທຸກໝວດ approved ຄົບ → ສົ່ງຕໍ່ໄປອະນຸມັດສຸດທ້າຍ",
        en: "All sections approved → forwarded for final approval",
      },
      kind: "status",
    },
    {
      source: "rg-verify-final",
      target: "rg-company",
      label: {
        lo: "ອະນຸມັດສຸດທ້າຍ → companies.statusType ຖືກປ່ຽນເປັນ verified",
        en: "Final approval flips companies.statusType to verified",
      },
      kind: "trigger",
    },
  ],
};
