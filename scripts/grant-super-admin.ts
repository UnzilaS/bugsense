/**
 * Grant or revoke the platform-wide Super Admin flag for a BugSense user.
 * Super Admins can open any workspace (as an admin) and every visit is audited.
 *
 *   npm run super-admin -- grant someone@company.com
 *   npm run super-admin -- revoke someone@company.com
 *
 * The user must have signed in at least once so their account exists.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const [mode, rawEmail] = process.argv.slice(2);
  if ((mode !== "grant" && mode !== "revoke") || !rawEmail) {
    console.error("Usage: npm run super-admin -- <grant|revoke> <email>");
    process.exit(1);
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    const email = rawEmail.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, isSuperAdmin: true } });
    if (!user) {
      console.error(`No user with email ${email}. They need to sign in once first.`);
      process.exitCode = 1;
      return;
    }
    const isSuperAdmin = mode === "grant";
    await prisma.user.update({ where: { id: user.id }, data: { isSuperAdmin } });
    console.log(`${email} ${isSuperAdmin ? "is now a Super Admin" : "is no longer a Super Admin"}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
