import { apiRequest } from "./queryClient";

export type NotificationType =
  | "calculation_created"
  | "calculation_approved"
  | "calculation_rejected"
  | "workflow_step"
  | "user_approved"
  | "user_rejected"
  | "user_registered"
  | "company_created"
  | "system";

export interface NotificationData {
  type: NotificationType;
  titleLo: string;
  titleEn: string;
  messageLo: string;
  messageEn: string;
  recipientEmail?: string;
  recipientRole?: string;
  link?: string;
  actorName?: string;
  entityId?: string;
}

export async function sendNotification(data: NotificationData) {
  try {
    await apiRequest("POST", "/api/notifications", {
      ...data,
      createdAt: new Date().toISOString(),
      isRead: "false",
    });
  } catch (err) { console.warn("[Ignored Error]", err); }
}

export async function notifyCalculationCreated(
  calcName: string,
  actorName: string,
  entityId: string,
) {
  await sendNotification({
    type: "calculation_created",
    titleLo: "ການຄິດໄລ່ໃໝ່",
    titleEn: "New Calculation",
    messageLo: `${actorName} ໄດ້ສ້າງການຄິດໄລ່ "${calcName}" ແລ້ວ ລໍຖ້າການກວດສອບ`,
    messageEn: `${actorName} created calculation "${calcName}" pending review`,
    recipientRole: "approver",
    link: `/resource-calculation/${entityId}`,
    actorName,
    entityId,
  });
}

export async function notifyCalculationApproved(
  calcName: string,
  actorName: string,
  entityId: string,
  recipientEmail?: string,
) {
  if (!recipientEmail) return;
  await sendNotification({
    type: "calculation_approved",
    titleLo: "ອະນຸມັດແລ້ວ",
    titleEn: "Approved",
    messageLo: `${actorName} ໄດ້ອະນຸມັດການຄິດໄລ່ "${calcName}"`,
    messageEn: `${actorName} approved calculation "${calcName}"`,
    recipientEmail,
    link: `/resource-calculation/${entityId}`,
    actorName,
    entityId,
  });
}

export async function notifyCalculationRejected(
  calcName: string,
  actorName: string,
  entityId: string,
  reason: string,
  recipientEmail?: string,
) {
  if (!recipientEmail) return;
  await sendNotification({
    type: "calculation_rejected",
    titleLo: "ຖືກປະຕິເສດ",
    titleEn: "Rejected",
    messageLo: `${actorName} ໄດ້ປະຕິເສດການຄິດໄລ່ "${calcName}": ${reason}`,
    messageEn: `${actorName} rejected calculation "${calcName}": ${reason}`,
    recipientEmail,
    link: `/resource-calculation/${entityId}`,
    actorName,
    entityId,
  });
}

export async function notifyWorkflowStep(
  calcName: string,
  stepName: string,
  actorName: string,
  entityId: string,
  nextAssignee?: string,
) {
  await sendNotification({
    type: "workflow_step",
    titleLo: "ຂັ້ນຕອນອະນຸມັດ",
    titleEn: "Approval Step",
    messageLo: `${actorName} ໄດ້ສຳເລັດຂັ້ນຕອນ "${stepName}" ສຳລັບ "${calcName}"`,
    messageEn: `${actorName} completed step "${stepName}" for "${calcName}"`,
    recipientRole: nextAssignee || "approver",
    link: `/resource-calculation/${entityId}`,
    actorName,
    entityId,
  });
}

export async function notifyUserRegistered(
  userName: string,
  userEmail: string,
) {
  await sendNotification({
    type: "user_registered",
    titleLo: "ຜູ້ໃຊ້ໃໝ່ລົງທະບຽນ",
    titleEn: "New User Registered",
    messageLo: `${userName} (${userEmail}) ໄດ້ລົງທະບຽນເຂົ້າລະບົບ ລໍຖ້າການອະນຸມັດ`,
    messageEn: `${userName} (${userEmail}) registered, pending approval`,
    recipientRole: "Super Admin",
    link: "/master-data",
    actorName: userName,
  });
}

export async function notifyUserApproved(
  userName: string,
  recipientEmail: string,
  actorName: string,
) {
  await sendNotification({
    type: "user_approved",
    titleLo: "ບັນຊີໄດ້ຮັບການອະນຸມັດ",
    titleEn: "Account Approved",
    messageLo: `${actorName} ໄດ້ອະນຸມັດບັນຊີ ${userName} ແລ້ວ`,
    messageEn: `${actorName} approved the account for ${userName}`,
    recipientEmail,
    actorName,
  });
}

export async function notifyUserRejected(
  userName: string,
  recipientEmail: string,
  actorName: string,
) {
  await sendNotification({
    type: "user_rejected",
    titleLo: "ບັນຊີຖືກປະຕິເສດ",
    titleEn: "Account Rejected",
    messageLo: `${actorName} ໄດ້ປະຕິເສດບັນຊີ ${userName}`,
    messageEn: `${actorName} rejected the account for ${userName}`,
    recipientEmail,
    actorName,
  });
}

export async function notifyCompanyCreated(
  companyName: string,
  actorName: string,
) {
  await sendNotification({
    type: "company_created",
    titleLo: "ບໍລິສັດໃໝ່",
    titleEn: "New Company",
    messageLo: `${actorName} ໄດ້ເພີ່ມບໍລິສັດ "${companyName}" ເຂົ້າລະບົບ`,
    messageEn: `${actorName} added company "${companyName}" to the system`,
    recipientRole: "super_admin",
    link: "/company-management",
    actorName,
  });
}
