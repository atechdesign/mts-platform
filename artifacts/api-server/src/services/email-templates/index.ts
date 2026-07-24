/**
 * Email templates — one entry per EmailKind. Each template is a function
 * (vars) => { subject, html, text }.  Bilingual Lao/English so operators in
 * either locale see something useful.  Keep these in plain template strings
 * — no engine, no DI, easy to grep.
 */

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

type Vars = Record<string, unknown>;

function v(vars: Vars, key: string, fallback = ""): string {
  const x = vars[key];
  return x == null ? fallback : String(x);
}

function escape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrap(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>${escape(title)}</title></head>
<body style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#202020;max-width:560px;margin:0 auto;padding:24px;">
  <div style="border-bottom:2px solid #1e40af;padding-bottom:8px;margin-bottom:16px;">
    <strong style="color:#1e40af;font-size:18px;">MTS — Mineral Tracking System</strong>
  </div>
  ${bodyHtml}
  <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;">
  <p style="color:#6b7280;font-size:12px;">ກະຊວງຍ່ອນຍູ້ ແລະ ຂົນສົ່ງ ສ.ປ.ປ.ລາວ · Ministry of Public Works and Transport, Lao PDR</p>
</body></html>`;
}

export const templates = {
  otp(vars: Vars): RenderedEmail {
    const code = v(vars, "code");
    const minutes = v(vars, "minutes", "10");
    const subject = "ລະຫັດ OTP / Your verification code";
    const text = `ລະຫັດຢືນຢັນຂອງທ່ານ / Your verification code: ${code}\nລະຫັດໝົດອາຍຸໃນ ${minutes} ນາທີ / Expires in ${minutes} minutes.`;
    const html = wrap(
      subject,
      `<p>ລະຫັດຢືນຢັນຂອງທ່ານ / Your verification code:</p>
       <p style="font-size:32px;font-weight:700;letter-spacing:8px;color:#1e40af;">${escape(code)}</p>
       <p style="color:#6b7280;">ລະຫັດໝົດອາຍຸໃນ ${escape(minutes)} ນາທີ · Expires in ${escape(minutes)} minutes</p>`,
    );
    return { subject, html, text };
  },

  registration_approved(vars: Vars): RenderedEmail {
    const trackId = v(vars, "trackId");
    const companyName = v(vars, "companyName");
    const loginEmail = v(vars, "loginEmail");
    const tempPassword = v(vars, "temporaryPassword");
    const subject = `ການລົງທະບຽນຂອງທ່ານໄດ້ຮັບການອະນຸມັດແລ້ວ · Registration approved (${trackId})`;
    const text = `ການລົງທະບຽນຂອງບໍລິສັດ "${companyName}" ໄດ້ຮັບການອະນຸມັດ.\n\nบัญชี / Login email: ${loginEmail}\nລະຫັດຜ່ານຊົ່ວຄາວ / Temporary password: ${tempPassword}\nກະລຸນາປ່ຽນລະຫັດຜ່ານໃນຄັ້ງທຳອິດທີ່ login.\n\nTrack ID: ${trackId}`;
    const html = wrap(
      subject,
      `<h2 style="color:#059669;">✓ ການລົງທະບຽນຂອງທ່ານໄດ້ຮັບການອະນຸມັດແລ້ວ</h2>
       <h3 style="color:#059669;">Registration Approved</h3>
       <p>ບໍລິສັດ / Company: <strong>${escape(companyName)}</strong></p>
       <table style="border-collapse:collapse;margin:16px 0;">
         <tr><td style="padding:6px 12px;background:#f3f4f6;">Track ID</td><td style="padding:6px 12px;font-family:monospace;">${escape(trackId)}</td></tr>
         <tr><td style="padding:6px 12px;background:#f3f4f6;">Login email</td><td style="padding:6px 12px;font-family:monospace;">${escape(loginEmail)}</td></tr>
         <tr><td style="padding:6px 12px;background:#f3f4f6;">Temporary password</td><td style="padding:6px 12px;font-family:monospace;color:#dc2626;font-weight:700;">${escape(tempPassword)}</td></tr>
       </table>
       <p style="color:#6b7280;">⚠ ກະລຸນາປ່ຽນລະຫັດຜ່ານໃນຄັ້ງທຳອິດທີ່ login · Please change this password on first login.</p>`,
    );
    return { subject, html, text };
  },

  registration_rejected(vars: Vars): RenderedEmail {
    const trackId = v(vars, "trackId");
    const reason = v(vars, "reason");
    const subject = `ການລົງທະບຽນຂອງທ່ານຖືກປະຕິເສດ · Registration rejected (${trackId})`;
    const text = `ການລົງທະບຽນ (${trackId}) ຖືກປະຕິເສດ.\n\nເຫດຜົນ / Reason: ${reason}\n\nກະລຸນາແກ້ໄຂ ແລະ ລົງທະບຽນໃໝ່ ຫຼື ຕິດຕໍ່ admin.`;
    const html = wrap(
      subject,
      `<h2 style="color:#dc2626;">✗ ການລົງທະບຽນຖືກປະຕິເສດ</h2>
       <h3 style="color:#dc2626;">Registration Rejected</h3>
       <p>Track ID: <strong style="font-family:monospace;">${escape(trackId)}</strong></p>
       <div style="background:#fef2f2;border-left:4px solid #dc2626;padding:12px 16px;margin:16px 0;">
         <p style="margin:0 0 4px 0;font-weight:600;color:#991b1b;">ເຫດຜົນ · Reason</p>
         <p style="margin:0;color:#5d2528;">${escape(reason)}</p>
       </div>
       <p>ກະລຸນາແກ້ໄຂ ແລະ ລົງທະບຽນໃໝ່ ຫຼື ຕິດຕໍ່ admin ສຳລັບຂໍ້ມູນເພີ່ມເຕີມ.</p>`,
    );
    return { subject, html, text };
  },

  verification_approved(vars: Vars): RenderedEmail {
    const companyName = v(vars, "companyName");
    const subject = `ການກວດສອບຂໍ້ມູນບໍລິສັດອະນຸມັດແລ້ວ · Verification approved`;
    const text = `ການກວດສອບຂໍ້ມູນຂອງ "${companyName}" ໄດ້ຮັບການອະນຸມັດສຸດທ້າຍ.`;
    const html = wrap(
      subject,
      `<h2 style="color:#059669;">✓ ການກວດສອບຂໍ້ມູນບໍລິສັດອະນຸມັດແລ້ວ</h2>
       <p>ບໍລິສັດ / Company: <strong>${escape(companyName)}</strong></p>
       <p>ບໍລິສັດຂອງທ່ານໄດ້ຖືກຢືນຢັນຄົບຖ້ວນແລ້ວ ແລະ ສາມາດເຂົ້າເຖິງລະບົບໄດ້ເຕັມຮູບແບບ.</p>`,
    );
    return { subject, html, text };
  },

  verification_rejected(vars: Vars): RenderedEmail {
    const companyName = v(vars, "companyName");
    const reason = v(vars, "reason");
    const subject = `ການກວດສອບຂໍ້ມູນບໍລິສັດຖືກປະຕິເສດ · Verification rejected`;
    const text = `ການກວດສອບຂໍ້ມູນຂອງ "${companyName}" ຖືກປະຕິເສດ. ເຫດຜົນ: ${reason}`;
    const html = wrap(
      subject,
      `<h2 style="color:#dc2626;">✗ ການກວດສອບຂໍ້ມູນຖືກປະຕິເສດ</h2>
       <p>ບໍລິສັດ / Company: <strong>${escape(companyName)}</strong></p>
       <div style="background:#fef2f2;border-left:4px solid #dc2626;padding:12px 16px;margin:16px 0;">
         <p style="margin:0;color:#5d2528;">${escape(reason)}</p>
       </div>`,
    );
    return { subject, html, text };
  },

  password_reset(vars: Vars): RenderedEmail {
    const name = v(vars, "name");
    const resetUrl = v(vars, "resetUrl");
    const minutes = v(vars, "minutes", "60");
    const subject = "ຕັ້ງລະຫັດຜ່ານໃໝ່ · Reset your password";
    const text = `${name ? name + ",\n\n" : ""}ມີຄຳຮ້ອງຂໍຕັ້ງລະຫັດຜ່ານໃໝ່ສຳລັບบัญชีของท่าน / A password reset was requested.\n\nลิงก์ / Link: ${resetUrl}\nລິ້ງໝົດອາຍຸໃນ ${minutes} ນາທີ / Expires in ${minutes} minutes.\n\nຖ້າທ່ານບໍ່ໄດ້ຮ້ອງຂໍ ກະລຸນາລະເລີຍອີເມວນີ້ / If you didn't request this, ignore this email.`;
    const html = wrap(
      subject,
      `<h2 style="color:#1e40af;">ຕັ້ງລະຫັດຜ່ານໃໝ່ · Reset your password</h2>
       ${name ? `<p>${escape(name)},</p>` : ""}
       <p>ມີຄຳຮ້ອງຂໍຕັ້ງລະຫັດຜ່ານໃໝ່ສຳລັບบัญชีของท่าน · A password reset was requested for your account.</p>
       <p style="margin:20px 0;">
         <a href="${escape(resetUrl)}" style="background:#1e40af;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:600;">ຕັ້ງລະຫັດຜ່ານໃໝ່ · Reset password</a>
       </p>
       <p style="color:#6b7280;font-size:13px;word-break:break-all;">${escape(resetUrl)}</p>
       <p style="color:#6b7280;">ລິ້ງໝົດອາຍຸໃນ ${escape(minutes)} ນາທີ · Expires in ${escape(minutes)} minutes. ຖ້າທ່ານບໍ່ໄດ້ຮ້ອງຂໍ ກະລຸນາລະເລີຍ · If you didn't request this, ignore this email.</p>`,
    );
    return { subject, html, text };
  },

  verification_section_rejected(vars: Vars): RenderedEmail {
    const sectionName = v(vars, "sectionName");
    const reason = v(vars, "reason");
    const subject = `ຕ້ອງສົ່ງຂໍ້ມູນພາກສ່ວນ ${sectionName} ໃໝ່ · Resubmit required: ${sectionName}`;
    const text = `ພາກສ່ວນ "${sectionName}" ຖືກປະຕິເສດ ແລະ ຕ້ອງສົ່ງໃໝ່. ເຫດຜົນ: ${reason}`;
    const html = wrap(
      subject,
      `<h2 style="color:#d97706;">⚠ ຕ້ອງສົ່ງຂໍ້ມູນພາກສ່ວນໃໝ່</h2>
       <p>ພາກສ່ວນ / Section: <strong>${escape(sectionName)}</strong></p>
       <div style="background:#fef3c7;border-left:4px solid #d97706;padding:12px 16px;margin:16px 0;">
         <p style="margin:0 0 4px 0;font-weight:600;color:#92400e;">ເຫດຜົນ · Reason</p>
         <p style="margin:0;color:#78350f;">${escape(reason)}</p>
       </div>
       <p>ກະລຸນາເຂົ້າໄປໃນລະບົບ ແລະ ສົ່ງຂໍ້ມູນພາກສ່ວນນີ້ໃໝ່.</p>`,
    );
    return { subject, html, text };
  },
};
