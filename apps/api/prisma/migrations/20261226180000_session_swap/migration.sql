-- A swapped session now ends only after the new one has been used.
-- AlterTable
ALTER TABLE "customer_session" DROP COLUMN "replacedAt",
ADD COLUMN     "replaces" UUID;
