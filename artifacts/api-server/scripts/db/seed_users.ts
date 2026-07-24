import { db } from "../../src/db/index";
import { systemUsersTable } from "../../src/db/schema/auth";
import { eq } from "drizzle-orm";
import crypto from "crypto";

const seedPassword = process.env.MTS_SEED_PASSWORD || "demo123";

const SEED_USERS = [
  {
    name: "Super Admin",
    role: "Super Admin",
    email: "admin@mts.com",
    password: seedPassword,
  },
  {
    name: "ລັດຖະກອນ (Gov)",
    role: "ລັດຖະບານ",
    email: "gov@mof.gov.la",
    password: seedPassword,
  },
];

async function seed() {
  console.log("Seeding system users...");
  
  for (const u of SEED_USERS) {
    const existing = await db.select().from(systemUsersTable).where(eq(systemUsersTable.email, u.email));
    
    // Hash password with scrypt: salt:hash
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(u.password, salt, 64).toString("hex");
    const passwordHash = `${salt}:${hash}`;
    
    if (existing.length === 0) {
      await db.insert(systemUsersTable).values({
        name: u.name,
        email: u.email,
        role: u.role,
        passwordHash: passwordHash,
        status: "active",
      });
      console.log(`Inserted user: ${u.email}`);
    } else {
      await db
        .update(systemUsersTable)
        .set({
          name: u.name,
          role: u.role,
          status: "active",
          passwordHash,
        })
        .where(eq(systemUsersTable.email, u.email));
      console.log(`Updated user: ${u.email}`);
    }
  }
  
  console.log("User Seed complete!");
  process.exit(0);
}

seed().catch(console.error);
