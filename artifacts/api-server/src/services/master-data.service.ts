import { db } from "../db";
import { masterDataTable } from "../db/schema";
import { eq, desc } from "drizzle-orm";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";

const MASTER_TTL = 3600; // 1 hour — master data rarely changes

export class MasterDataService {
  static async getAllByCategory(category: string) {
    return cache.getOrSet(
      `mts:master-data:category:${category}`,
      async () => {
        const records = await db
          .select()
          .from(masterDataTable)
          .where(eq(masterDataTable.category, category))
          .orderBy(masterDataTable.sortOrder, desc(masterDataTable.createdAt));

        return records.map((r) => ({
          id: r.id,
          code: r.code,
          nameLao: r.nameLao,
          nameEn: r.nameEn || "",
          isActive: r.isActive,
          sortOrder: r.sortOrder,
          ...((r.data as object) || {}),
        }));
      },
      { tags: [CACHE_TAGS.MASTER_DATA], ttl: MASTER_TTL },
    );
  }

  static async getAll() {
    return cache.getOrSet(
      `mts:master-data:all`,
      async () => {
        return await MasterDataService.fetchAllUncached();
      },
      { tags: [CACHE_TAGS.MASTER_DATA], ttl: MASTER_TTL },
    );
  }

  private static async fetchAllUncached() {
    const records = await db.select().from(masterDataTable).orderBy(masterDataTable.sortOrder);
    
    // Group by category
    const minerals = records.filter(r => r.category === "minerals").map(r => ({
      id: r.id,
      nameLao: r.nameLao,
      nameEn: r.nameEn || "",
      code: r.code,
      status: r.isActive ? "active" : "inactive",
      ...((r.data as object) || {})
    }));

    const provinces = records.filter(r => r.category === "provinces").map(r => ({
      id: r.id,
      nameLao: r.nameLao,
      nameEn: r.nameEn || "",
      code: r.code,
      status: r.isActive ? "active" : "inactive",
      ...((r.data as object) || {})
    }));

    const rates = records.filter(r => r.category === "rates").map(r => ({
      id: r.id,
      nameLao: r.nameLao,
      nameEn: r.nameEn || "",
      code: r.code,
      status: r.isActive ? "active" : "expired",
      ...((r.data as object) || {})
    }));

    const units = records.filter(r => r.category === "units").map(r => ({
      id: r.id,
      nameLao: r.nameLao,
      nameEn: r.nameEn || "",
      code: r.code,
      status: r.isActive ? "active" : "inactive",
      ...((r.data as object) || {})
    }));

    return { minerals, provinces, rates, units };
  }

  static async getEsignatureApproval() {
    const CHART = [
      { m: "ມ.ກ.", mEn: "Jan", signed: 620, rejected: 12 },
      { m: "ກ.ພ.", mEn: "Feb", signed: 680, rejected: 15 },
      { m: "ມີ.ນ.", mEn: "Mar", signed: 745, rejected: 18 },
      { m: "ເມ.ສ.", mEn: "Apr", signed: 710, rejected: 14 },
      { m: "ພ.ພ.", mEn: "May", signed: 820, rejected: 20 },
      { m: "ມິ.ຖ.", mEn: "Jun", signed: 795, rejected: 16 },
    ];
    const ROWS = [
      { id: 1, docId: "ESIG-2026-0124", certId: "CERT-12478", type: "ໃບ Lab", typeEn: "Lab Certificate", company: "ລ້ານຊ້າງ ມິເນີ", companyEn: "Lane Xang Min.", submitted: "2026-03-14 08:30", level: "ຫົວໜ້າກົມ", levelEn: "Director", assignee: "ທ. ສ.ວ.", assigneeEn: "S.V.", status: "pending", priority: "high" },
      { id: 2, docId: "ESIG-2026-0123", certId: "CERT-12477", type: "ໃບ Origin", typeEn: "Origin Cert", company: "ຊີໂນ ລາວ", companyEn: "Sino Lao", submitted: "2026-03-13 15:20", level: "ຫົວໜ້າກົມ", levelEn: "Director", assignee: "ທ. ກ.ພ.", assigneeEn: "K.P.", status: "signed", priority: "normal" },
      { id: 3, docId: "ESIG-2026-0122", certId: "CERT-12450", type: "ໃບ Env.", typeEn: "Environmental Cert", company: "ລ້ານຊ້າງ ມິເນີ", companyEn: "Lane Xang Min.", submitted: "2026-03-13 10:45", level: "ລັດຖະມົນຕີ", levelEn: "Minister", assignee: "ທ. ລ.ວ.", assigneeEn: "L.V.", status: "in-review", priority: "high" },
      { id: 4, docId: "ESIG-2026-0121", certId: "CERT-12445", type: "ໃບ Transport", typeEn: "Transport Cert", company: "ລາວ ໂກນ", companyEn: "Lao Gold", submitted: "2026-03-12 14:00", level: "ຫົວໜ້າພະແນກ", levelEn: "Dept Head", assignee: "ທ. ວ.ພ.", assigneeEn: "V.P.", status: "signed", priority: "normal" },
      { id: 5, docId: "ESIG-2026-0120", certId: "CERT-12440", type: "ໃບ Lab", typeEn: "Lab Certificate", company: "ພູເບ້ຍ", companyEn: "Phu Bia", submitted: "2026-03-12 09:15", level: "ຫົວໜ້າກົມ", levelEn: "Director", assignee: "ທ. ສ.ວ.", assigneeEn: "S.V.", status: "signed", priority: "normal" },
      { id: 6, docId: "ESIG-2026-0119", certId: "CERT-12435", type: "ໃບ E-Permit", typeEn: "E-Permit", company: "ແຮ່ທາດລາວ", companyEn: "Lao Mineral", submitted: "2026-03-11 16:30", level: "ຫົວໜ້າພະແນກ", levelEn: "Dept Head", assignee: "ທ. ບ.ທ.", assigneeEn: "B.T.", status: "pending", priority: "normal" },
    ];
    return { CHART, ROWS };
  }
}
