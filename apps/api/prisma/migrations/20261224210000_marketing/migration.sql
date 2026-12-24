-- AlterTable
ALTER TABLE "coupon" ADD COLUMN     "forOrderId" UUID,
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'promotion',
ADD COLUMN     "ownerId" UUID;

-- AlterTable
ALTER TABLE "customer" ADD COLUMN     "marketing" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "marketing_consent" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "agreed" BOOLEAN NOT NULL,
    "source" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_consent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_segment" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "rules" JSONB NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "customer_segment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "marketing_consent_customerId_idx" ON "marketing_consent"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "customer_segment_name_key" ON "customer_segment"("name");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_forOrderId_key" ON "coupon"("forOrderId");

-- CreateIndex
CREATE INDEX "coupon_ownerId_idx" ON "coupon"("ownerId");

-- AddForeignKey
ALTER TABLE "marketing_consent" ADD CONSTRAINT "marketing_consent_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon" ADD CONSTRAINT "coupon_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- One friend code for each customer, even when they click twice.
CREATE UNIQUE INDEX coupon_one_referral ON coupon ("ownerId") WHERE kind = 'referral';

-- Roles are filled in only once, so roles that already exist get the new permissions here.
UPDATE role SET permissions = permissions || ARRAY['segments.edit', 'segments.export'] WHERE name IN ('Super Administrator', 'Marketing Manager') AND NOT 'segments.edit' = ANY (permissions);
