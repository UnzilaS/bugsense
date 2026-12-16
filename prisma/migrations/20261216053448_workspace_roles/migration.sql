-- AlterTable
ALTER TABLE "OrganizationMembership" ADD COLUMN     "defaultProjectRole" "ProjectRole";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false;
