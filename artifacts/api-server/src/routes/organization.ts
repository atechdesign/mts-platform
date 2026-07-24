import { Router } from "express";
import { db } from "../db";
import { organizationEntitiesTable } from "../db";
import { eq, asc, sql } from "drizzle-orm";

const router = Router();

const DEFAULT_ORG = {
  ministries: [
    {
      id: "min_1",
      nameLao: "ກະຊວງການເງິນ",
      nameEn: "Ministry of Finance",
      code: "MOF",
      status: "active",
    },
    {
      id: "min_2",
      nameLao: "ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່",
      nameEn: "Ministry of Energy and Mines",
      code: "MEM",
      status: "active",
    },
  ],
  departments: [
    {
      id: "dep_1",
      ministryId: "min_1",
      nameLao: "ກົມສ່ວຍສາອາກອນ",
      nameEn: "Tax Department",
      code: "TAX",
      status: "active",
    },
    {
      id: "dep_2",
      ministryId: "min_1",
      nameLao: "ກົມຊັບສິນແຫ່ງລັດ",
      nameEn: "State Property Department",
      code: "SPD",
      status: "active",
    },
    {
      id: "dep_3",
      ministryId: "min_1",
      nameLao: "ກົມງົບປະມານ",
      nameEn: "Budget Department",
      code: "BUD",
      status: "active",
    },
    {
      id: "dep_7",
      ministryId: "min_2",
      nameLao: "ກົມທໍລະນີ ແລະ ແຮ່ທາດ",
      nameEn: "Department of Geology and Minerals",
      code: "DGM",
      status: "active",
    },
    {
      id: "dep_8",
      ministryId: "min_2",
      nameLao: "ກົມພະລັງງານ",
      nameEn: "Energy Department",
      code: "ENE",
      status: "active",
    },
    {
      id: "dep_9",
      ministryId: "min_2",
      nameLao: "ກົມບໍລິຫານ ແລະ ການເງິນ",
      nameEn: "Administration & Finance Dept",
      code: "ADM",
      status: "active",
    },
  ],
  divisions: [
    {
      id: "div_1",
      departmentId: "dep_1",
      nameLao: "ພະແນກລາຍຮັບ",
      nameEn: "Revenue Division",
      code: "REV",
      status: "active",
    },
    {
      id: "div_2",
      departmentId: "dep_1",
      nameLao: "ພະແນກກວດສອບ",
      nameEn: "Audit Division",
      code: "AUD",
      status: "active",
    },
    {
      id: "div_3",
      departmentId: "dep_2",
      nameLao: "ພະແນກຊັບສິນລັດ",
      nameEn: "State Assets Division",
      code: "SAD",
      status: "active",
    },
    {
      id: "div_4",
      departmentId: "dep_3",
      nameLao: "ພະແນກງົບລາຍຮັບ",
      nameEn: "Revenue Budget Division",
      code: "RBD",
      status: "active",
    },
    {
      id: "div_5",
      departmentId: "dep_3",
      nameLao: "ພະແນກງົບລາຍຈ່າຍ",
      nameEn: "Expenditure Budget Division",
      code: "EBD",
      status: "active",
    },
    {
      id: "div_6",
      departmentId: "dep_7",
      nameLao: "ພະແນກທໍລະນີ",
      nameEn: "Geology Division",
      code: "GEO",
      status: "active",
    },
    {
      id: "div_7",
      departmentId: "dep_7",
      nameLao: "ພະແນກແຮ່ທາດ",
      nameEn: "Minerals Division",
      code: "MIN",
      status: "active",
    },
    {
      id: "div_8",
      departmentId: "dep_7",
      nameLao: "ພະແນກສຳຫຼວດ",
      nameEn: "Survey Division",
      code: "SUR",
      status: "active",
    },
    {
      id: "div_9",
      departmentId: "dep_8",
      nameLao: "ພະແນກໄຟຟ້າ",
      nameEn: "Electricity Division",
      code: "ELC",
      status: "active",
    },
    {
      id: "div_10",
      departmentId: "dep_9",
      nameLao: "ພະແນກບໍລິຫານ",
      nameEn: "Administration Division",
      code: "ADV",
      status: "active",
    },
  ],
  sections: [
    {
      id: "sec_1",
      divisionId: "div_6",
      nameLao: "ໜ່ວຍງານຂໍ້ມູນ",
      nameEn: "Data Unit",
      code: "DAT",
      status: "active",
    },
    {
      id: "sec_2",
      divisionId: "div_7",
      nameLao: "ໜ່ວຍງານໃບອະນຸຍາດ",
      nameEn: "Permit Unit",
      code: "PER",
      status: "active",
    },
    {
      id: "sec_3",
      divisionId: "div_7",
      nameLao: "ໜ່ວຍງານຕິດຕາມ",
      nameEn: "Monitoring Unit",
      code: "MON",
      status: "active",
    },
  ],
  positions: [
    {
      id: "pos_1",
      nameLao: "ລັດຖະມົນຕີ",
      nameEn: "Minister",
      level: 1,
      status: "active",
    },
    {
      id: "pos_3",
      nameLao: "ຫົວໜ້າກົມ",
      nameEn: "Director General",
      level: 3,
      status: "active",
    },
    {
      id: "pos_5",
      nameLao: "ຫົວໜ້າພະແນກ",
      nameEn: "Division Director",
      level: 5,
      status: "active",
    },
    {
      id: "pos_8",
      nameLao: "ວິຊາການ",
      nameEn: "Technical Officer",
      level: 8,
      status: "active",
    },
    {
      id: "pos_10",
      nameLao: "ພະນັກງານທົ່ວໄປ",
      nameEn: "General Staff",
      level: 10,
      status: "active",
    },
  ],
  staff: [],
};

function buildOrgResponse(rows: any[]) {
  const grouped: any = {
    ministries: [],
    departments: [],
    divisions: [],
    sections: [],
    positions: [],
    staff: [],
  };
  for (const r of rows) {
    const item: any = {
      id: r.id,
      nameLao: r.nameLao,
      nameEn: r.nameEn,
      code: r.code,
      status: r.status,
    };
    if (
      r.type === "department" ||
      r.type === "division" ||
      r.type === "section"
    ) {
      if (r.parentId) {
        if (r.type === "department") item.ministryId = r.parentId;
        if (r.type === "division") item.departmentId = r.parentId;
        if (r.type === "section") item.divisionId = r.parentId;
      }
    }
    if (r.type === "position") item.level = r.level;
    if (r.data) Object.assign(item, r.data);
    const keyMap: Record<string, string> = {
      ministry: "ministries",
      department: "departments",
      division: "divisions",
      section: "sections",
      position: "positions",
      staff: "staff",
    };
    grouped[keyMap[r.type] || "staff"].push(item);
  }
  return grouped;
}

/** Seed default org data if the table is empty */
async function seedIfEmpty(): Promise<void> {
  const count = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(organizationEntitiesTable);
  if (count[0]?.count > 0) return;

  const typeMap: Record<string, string> = {
    ministries: "ministry",
    departments: "department",
    divisions: "division",
    sections: "section",
    positions: "position",
    staff: "staff",
  };

  for (const [pluralKey, singularType] of Object.entries(typeMap)) {
    const items: any[] = (DEFAULT_ORG as any)[pluralKey] || [];
    for (const item of items) {
      const parentId =
        item.ministryId || item.departmentId || item.divisionId || null;
      const level = item.level || null;
      const {
        id,
        nameLao,
        nameEn,
        code,
        status,
        ministryId,
        departmentId,
        divisionId,
        ...extraData
      } = item;
      await db.insert(organizationEntitiesTable).values({
        id,
        type: singularType,
        nameLao: nameLao || "",
        nameEn: nameEn || "",
        code: code || "",
        parentId,
        level,
        status: status || "active",
        data: extraData,
      });
    }
  }
}

router.get("/organization", async (_req, res) => {
  try {
    await seedIfEmpty();
    const rows = await db
      .select()
      .from(organizationEntitiesTable)
      .orderBy(
        asc(organizationEntitiesTable.type),
        asc(organizationEntitiesTable.sortOrder),
        asc(organizationEntitiesTable.id),
      );

    res.json(buildOrgResponse(rows));
  } catch (e: any) {
    console.error("[organization] GET /organization failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

router.put("/organization", async (req, res) => {
  const body = req.body;
  const typeMap: Record<string, string> = {
    ministries: "ministry",
    departments: "department",
    divisions: "division",
    sections: "section",
    positions: "position",
    staff: "staff",
  };
  try {
    for (const [pluralKey, singularType] of Object.entries(typeMap)) {
      const items: any[] = body[pluralKey] || [];
      for (const item of items) {
        const parentId =
          item.ministryId || item.departmentId || item.divisionId || null;
        const level = item.level || null;
        const {
          id,
          nameLao,
          nameEn,
          code,
          status,
          ministryId,
          departmentId,
          divisionId,
          ...extraData
        } = item;
        await db
          .insert(organizationEntitiesTable)
          .values({
            id,
            type: singularType,
            nameLao: nameLao || "",
            nameEn: nameEn || "",
            code: code || "",
            parentId,
            level,
            status: status || "active",
            data: extraData,
          })
          .onConflictDoUpdate({
            target: organizationEntitiesTable.id,
            set: {
              nameLao: nameLao || "",
              nameEn: nameEn || "",
              code: code || "",
              parentId,
              level,
              status: status || "active",
              data: extraData,
              updatedAt: new Date(),
            },
          });
      }
    }
    res.json(body);
  } catch (e: any) {
    console.error("[organization] PUT /organization failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// POST new entity
router.post("/organization/:type", async (req, res) => {
  const { type } = req.params;
  const item = req.body;
  const singularMap: Record<string, string> = {
    ministries: "ministry",
    departments: "department",
    divisions: "division",
    sections: "section",
    positions: "position",
    staff: "staff",
  };
  const singularType = singularMap[type] || type.replace(/s$/, "");
  const parentId =
    item.ministryId || item.departmentId || item.divisionId || null;
  const id = item.id || `${singularType.slice(0, 3)}_${Date.now()}`;
  const {
    nameLao,
    nameEn,
    code,
    status,
    ministryId,
    departmentId,
    divisionId,
    ...extraData
  } = item;

  try {
    const [row] = await db
      .insert(organizationEntitiesTable)
      .values({
        id,
        type: singularType,
        nameLao: nameLao || "",
        nameEn: nameEn || "",
        code: code || "",
        parentId,
        level: item.level || null,
        status: status || "active",
        data: extraData,
      })
      .onConflictDoUpdate({
        target: organizationEntitiesTable.id,
        set: { nameLao: nameLao || "", updatedAt: new Date() },
      })
      .returning();
    res.status(201).json({ ...row, id });
  } catch (e: any) {
    console.error("[organization] POST /organization/:type failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// PATCH existing entity
router.patch("/organization/:type/:id", async (req, res) => {
  const { id } = req.params;
  const b = req.body;
  const parentId = b.ministryId || b.departmentId || b.divisionId || null;
  const {
    nameLao,
    nameEn,
    code,
    status,
    ministryId,
    departmentId,
    divisionId,
    ...extra
  } = b;

  try {
    const updateData: Record<string, any> = { updatedAt: new Date() };
    if (nameLao) updateData.nameLao = nameLao;
    if (nameEn) updateData.nameEn = nameEn;
    if (code) updateData.code = code;
    if (parentId) updateData.parentId = parentId;
    if (status) updateData.status = status;
    if (Object.keys(extra).length > 0) {
      updateData.data = sql`COALESCE(data, '{}'::jsonb) || ${JSON.stringify(extra)}::jsonb`;
    }

    await db
      .update(organizationEntitiesTable)
      .set(updateData)
      .where(eq(organizationEntitiesTable.id, id));
    res.json({ success: true, id });
  } catch (e: any) {
    console.error(
      "[organization] PATCH /organization/:type/:id failed:",
      e.message,
    );
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// DELETE entity
router.delete("/organization/:type/:id", async (req, res) => {
  try {
    await db
      .delete(organizationEntitiesTable)
      .where(eq(organizationEntitiesTable.id, req.params.id));
    res.json({ success: true });
  } catch (e: any) {
    console.error(
      "[organization] DELETE /organization/:type/:id failed:",
      e.message,
    );
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

export default router;
