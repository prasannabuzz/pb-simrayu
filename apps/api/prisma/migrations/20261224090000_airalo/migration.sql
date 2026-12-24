-- CreateEnum
CREATE TYPE "SupplierRefundStatus" AS ENUM ('sending', 'unknown', 'requested', 'refused', 'approved', 'declined');

-- AlterTable
ALTER TABLE "supplier" ADD COLUMN     "creditBalance" DECIMAL(14,4),
ADD COLUMN     "creditCheckedAt" TIMESTAMPTZ,
ADD COLUMN     "creditCurrency" TEXT;

-- AlterTable
ALTER TABLE "supplier_location" ADD COLUMN     "iso2" TEXT;

-- CreateTable
CREATE TABLE "supplier_refund" (
    "id" UUID NOT NULL,
    "esimId" UUID NOT NULL,
    "status" "SupplierRefundStatus" NOT NULL DEFAULT 'sending',
    "reason" TEXT NOT NULL,
    "notes" TEXT,
    "externalRefundId" TEXT,
    "creditAmount" DECIMAL(12,4),
    "outcomeNote" TEXT,
    "requestedBy" TEXT NOT NULL,
    "requestedByStaffId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" TIMESTAMPTZ,

    CONSTRAINT "supplier_refund_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "supplier_refund_esimId_idx" ON "supplier_refund"("esimId");

-- CreateIndex
CREATE INDEX "supplier_refund_status_idx" ON "supplier_refund"("status");

-- AddForeignKey
ALTER TABLE "supplier_refund" ADD CONSTRAINT "supplier_refund_esimId_fkey" FOREIGN KEY ("esimId") REFERENCES "esim"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- One open or granted request for each eSIM. A supplier may restrict us for asking twice.
CREATE UNIQUE INDEX supplier_refund_one_live ON supplier_refund ("esimId") WHERE status IN ('sending', 'requested', 'approved');
