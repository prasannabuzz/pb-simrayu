-- For the phone app (docs/13-mobile-architecture.md).
-- AlterTable
ALTER TABLE "content_revision" ADD COLUMN     "link" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "picture" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "customer" ADD COLUMN     "currency" "Currency";

-- AlterTable
ALTER TABLE "customer_session" ADD COLUMN     "replacedAt" TIMESTAMPTZ;
