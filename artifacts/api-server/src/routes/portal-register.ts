import { Router } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { and, desc, eq, gt } from "drizzle-orm";
import crypto from "crypto";
import { db } from "../db";
import {
  registerRequestsTable,
  otpCodesTable,
  companiesTable,
} from "../db/schema";
import { requireAuth } from "../middlewares/require-auth";
import { requireRole } from "../middlewares/require-role";
import { registrationApprovalService } from "../services/registration-approval.service";
import { emailService } from "../services/email.service";
import { smsService } from "../services/sms.service";
import { uploadMiddleware } from "../middlewares/upload.middleware";
import { notifyApprovers } from "../lib/notify";

const router = Router();

const OTP_TTL_MS = 10 * 60 * 1000;

// TEMP DISABLED — rate limiting fully bypassed via skip: () => true.
// Re-enable by removing the skip line.
const otpLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 3,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => true,
  message: {
    error: "ສົ່ງລະຫັດ OTP ຖີ່ເກີນໄປ ກະລຸນາລໍຖ້າ 5 ນາທີແລ້ວລອງໃໝ່",
  },
});

function generateOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

function generateTrackId(): string {
  return `REG-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;
}

// ─── POST /api/business-detail ───────────────────────────────────────────────
// Look up basic company info by business registration / TIN so the portal can
// pre-fill the registration form. Falls back to an empty record if unknown.

const businessDetailSchema = z.object({
  business_id: z.string().min(1),
});

router.post("/business-detail", async (req, res) => {
  const parsed = businessDetailSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  const businessId = parsed.data.business_id.trim();

  try {
    const [company] = await db
      .select()
      .from(companiesTable)
      .where(eq(companiesTable.tin, businessId))
      .limit(1);

    if (!company) {
      res.json({
        data: {
          GetEnterpriseRecordResult: {
            found: false,
            business_id: businessId,
          },
        },
      });
      return;
    }

    res.json({
      data: {
        GetEnterpriseRecordResult: {
          found: true,
          business_id: businessId,
          tin: company.tin,
          name_lao: company.nameLao,
          name_english: company.nameEnglish,
          address: company.address,
          phone: company.phone,
          email: company.email,
          director: company.director,
          business_reg_no: company.businessRegNo,
          business_reg_date: company.businessRegDate,
          business_reg_expiry: company.businessRegExpiry,
        },
      },
    });
  } catch (e: any) {
    console.error("[portal-register] POST /business-detail failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// ─── POST /api/regis-requests/otp ────────────────────────────────────────────

const otpRequestSchema = z
  .object({
    phone: z.string().optional(),
    email: z.string().email().optional(),
  })
  .refine((v) => v.phone || v.email, {
    message: "phone or email required",
  });

router.post("/regis-requests/otp", otpLimiter, async (req, res) => {
  const parsed = otpRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  const { phone, email } = parsed.data;
  const contact = (email || phone)!.trim();
  const channel = email ? "email" : "phone";
  const code = generateOtp();
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  try {
    await db.insert(otpCodesTable).values({ contact, channel, code, expiresAt });

    // Deliver the code out-of-band. Both paths are best-effort: a delivery
    // failure must not fail the request (the code is already persisted, and in
    // non-prod `dev_code` below lets QA continue). Real delivery is controlled
    // by EMAIL_PROVIDER (smtp) / SMS_PROVIDER (telbiz).
    if (channel === "email") {
      try {
        await emailService.send({
          to: contact,
          kind: "otp",
          variables: { code, minutes: 10 },
        });
      } catch (mailErr: any) {
        console.warn(
          "[portal-register] OTP email send failed (non-fatal):",
          mailErr?.message,
        );
      }
    } else {
      // phone → SMS (Telbiz for Lao numbers). smsService normalizes the number
      // to Telbiz's 20/30 form; the DB `contact` stays as submitted so verify
      // still matches.
      try {
        const sms = await smsService.send({
          to: contact,
          kind: "otp",
          message: `MTS OTP: ${code} (ໝົດອາຍຸ 10 ນາທີ / valid 10 min)`,
        });
        if (!sms.ok) {
          console.warn(
            "[portal-register] OTP sms send failed (non-fatal):",
            sms.error,
          );
        }
      } catch (smsErr: any) {
        console.warn(
          "[portal-register] OTP sms send failed (non-fatal):",
          smsErr?.message,
        );
      }
    }

    res.json({
      success: true,
      contact,
      channel,
      expires_at: expiresAt.toISOString(),
      // Surface the code in dev so QA can complete the flow without a real
      // delivery provider. Always undefined in production.
      dev_code: process.env.NODE_ENV === "production" ? undefined : code,
    });
  } catch (e: any) {
    console.error("[portal-register] POST /regis-requests/otp failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// ─── POST /api/regis-requests/verify ─────────────────────────────────────────

const otpVerifySchema = z
  .object({
    phone: z.string().optional(),
    email: z.string().email().optional(),
    otp: z.string().min(4),
  })
  .refine((v) => v.phone || v.email, {
    message: "phone or email required",
  });

router.post("/regis-requests/verify", async (req, res) => {
  const parsed = otpVerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  const { phone, email, otp } = parsed.data;
  const contact = (email || phone)!.trim();

  try {
    const [row] = await db
      .select()
      .from(otpCodesTable)
      .where(
        and(
          eq(otpCodesTable.contact, contact),
          eq(otpCodesTable.code, otp),
          eq(otpCodesTable.used, false),
          gt(otpCodesTable.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(otpCodesTable.id))
      .limit(1);

    if (!row) {
      res.status(400).json({ error: "Invalid or expired OTP" });
      return;
    }

    await db
      .update(otpCodesTable)
      .set({ used: true })
      .where(eq(otpCodesTable.id, row.id));

    res.json({ success: true });
  } catch (e: any) {
    console.error("[portal-register] POST /regis-requests/verify failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// ─── POST /api/regis-requests ────────────────────────────────────────────────
// Accepts EITHER JSON body (v3 admin / curl) OR multipart/form-data with the
// v2 portal field layout (flat scalars + named file slots: logo_company,
// business_id_img, identify_img, identify_with_person_img, profile_admin_img,
// profile_staff_img1..N). Files are persisted under public/uploads/* and
// their public URLs are folded into businessData jsonb so the admin detail
// page can preview them.

const submitSchema = z.object({
  business_id: z.string().optional(),
  contact_email: z.string().email().optional(),
  contact_phone: z.string().optional(),
  business_data: z.record(z.string(), z.any()).optional(),
});

const PORTAL_FILE_FIELDS = [
  "logo_company",
  "business_id_img",
  "identify_img",
  "identify_with_person_img",
  "profile_admin_img",
  "profile_staff_img1",
  "profile_staff_img2",
  "profile_staff_img3",
  "profile_staff_img4",
  "profile_staff_img5",
].map((name) => ({ name, maxCount: 1 }));

router.post(
  "/regis-requests",
  uploadMiddleware.fields(PORTAL_FILE_FIELDS),
  async (req, res) => {
  // Distinguish JSON vs multipart by content-type — multer populates req.files
  // when multipart was parsed.
  const filesField = req.files as
    | { [field: string]: Express.Multer.File[] }
    | undefined;
  const isMultipart =
    !!filesField || (req.headers["content-type"] ?? "").includes("multipart/");

  let businessId: string | null = null;
  let contactEmail: string | null = null;
  let contactPhone: string | null = null;
  let businessData: Record<string, unknown> | null = null;

  if (isMultipart) {
    // Flatten files to URLs.
    const fileUrls: Record<string, string> = {};
    if (filesField) {
      for (const [field, files] of Object.entries(filesField)) {
        const f = files?.[0];
        if (f) fileUrls[field] = `/uploads/${f.filename}`;
      }
    }
    const b = req.body as Record<string, string>;
    businessId = b.business_id || b.enterprise_number || null;
    contactEmail = b.email_admin || b.email_of_business || null;
    contactPhone = b.phone_of_owner || b.phone_of_business || null;

    // Map flat v2 fields into structured businessData jsonb so the admin
    // detail page (which renders KeyValueBlock per section) can show
    // logical groups instead of a flat blob.
    businessData = {
      business: {
        nameLao: b.company_name ?? "",
        tin: b.tax_information_number ?? b.business_id ?? "",
        businessRegNo: b.enterprise_number ?? "",
        address: b.address ?? "",
        phone: b.phone_of_business ?? "",
        email: b.email_of_business ?? "",
        registeredBy: b.registered_by ?? "",
        registrationDate: b.registered_date ?? "",
        taxStatus: b.tax_status ?? "",
        vatStatus: b.vat_status ?? "",
        logoUrl: fileUrls.logo_company ?? null,
        businessRegDocUrl: fileUrls.business_id_img ?? null,
      },
      owner: {
        firstName: b.first_name_of_owner ?? "",
        lastName: b.last_name_of_owner ?? "",
        phone: b.phone_of_owner ?? "",
        address: b.address_of_owner ?? "",
        identityType: b.identify_type ?? "",
        identityNo: b.identify_code ?? "",
        identityIssueDate: b.identify_regis ?? "",
        identityExpiry: b.identify_exp ?? "",
        identityImageUrl: fileUrls.identify_img ?? null,
        identityWithPersonImageUrl: fileUrls.identify_with_person_img ?? null,
      },
      admin_user: {
        firstName: b.first_name_admin ?? "",
        lastName: b.last_name_admin ?? "",
        name: [b.first_name_admin, b.last_name_admin].filter(Boolean).join(" "),
        position: b.position_of_admin ?? "",
        email: b.email_admin ?? "",
        password: b.password_admin ?? "",
        verifyType: b.verify_type ?? "",
        profileImageUrl: fileUrls.profile_admin_img ?? null,
      },
      staff: [1, 2, 3, 4, 5]
        .map((i) => {
          const email = b[`email_staff${i}`];
          if (!email) return null;
          return {
            firstName: b[`first_name_staff${i}`] ?? "",
            lastName: b[`last_name_staff${i}`] ?? "",
            position: b[`position_of_staff${i}`] ?? "",
            email,
            password: b[`password_staff${i}`] ?? "",
            profileImageUrl: fileUrls[`profile_staff_img${i}`] ?? null,
          };
        })
        .filter(Boolean),
    };
  } else {
    const parsed = submitSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: "Invalid body", issues: parsed.error.issues });
      return;
    }
    businessId = parsed.data.business_id ?? null;
    contactEmail = parsed.data.contact_email ?? null;
    contactPhone = parsed.data.contact_phone ?? null;
    businessData = parsed.data.business_data ?? null;
  }

  const trackId = generateTrackId();
  try {
    const [created] = await db
      .insert(registerRequestsTable)
      .values({
        trackId,
        businessId,
        businessData,
        contactEmail,
        contactPhone,
        status: "pending",
      })
      .returning();

    // Kick off the approval workflow. Failures here are non-fatal —
    // operator gets the trackId, admin can re-init manually if needed.
    try {
      await registrationApprovalService.initApprovals(created.id);
    } catch (initErr: any) {
      console.warn(
        "[portal-register] initApprovals failed (non-fatal):",
        initErr.message,
      );
    }

    // Notify admins/approvers that a company registration is awaiting approval.
    const bd: any = businessData || {};
    const regName =
      bd?.business?.nameLao || bd?.companyName || bd?.company_name || bd?.nameLao || contactEmail || trackId;
    void notifyApprovers({
      type: "registration_submitted",
      titleLo: "ມີການລົງທະບຽນບໍລິສັດໃໝ່ລໍຖ້າອະນຸມັດ",
      titleEn: "New company registration awaiting approval",
      messageLo: String(regName),
      messageEn: String(regName),
      link: `/admin/regis-requests/${created.id}`,
      entityId: created.id,
    });

    res.status(201).json({ success: true, track_id: trackId, request: created });
  } catch (e: any) {
    console.error("[portal-register] POST /regis-requests failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
  },
);

// ─── GET /api/regis-requests/track/:trackId ──────────────────────────────────

router.get("/regis-requests/track/:trackId", async (req, res) => {
  const trackId = req.params.trackId;
  try {
    const [row] = await db
      .select()
      .from(registerRequestsTable)
      .where(eq(registerRequestsTable.trackId, trackId))
      .limit(1);
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json({
      track_id: row.trackId,
      status: row.status,
      reviewer_notes: row.reviewerNotes,
      business_id: row.businessId,
      created_at: row.createdAt,
      updated_at: row.updatedAt,
    });
  } catch (e: any) {
    console.error(
      "[portal-register] GET /regis-requests/track failed:",
      e.message,
    );
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// ─── GET /api/regis-requests ─────────────────────────────────────────────────
// Admin-side listing — gated to admin / super_admin because the rows include
// applicant PII (contact email + phone). Public listing was a development
// shortcut and is now closed.

router.get(
  "/regis-requests",
  requireAuth,
  requireRole(["admin", "super_admin"]),
  async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(registerRequestsTable)
      .orderBy(desc(registerRequestsTable.createdAt));
    res.json(rows);
  } catch (e: any) {
    console.error("[portal-register] GET /regis-requests failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

export default router;
