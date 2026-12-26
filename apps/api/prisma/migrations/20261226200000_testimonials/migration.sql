-- CreateTable
CREATE TABLE "testimonial" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "permission" TEXT NOT NULL,
    "addedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedBy" TEXT,
    "publishedAt" TIMESTAMPTZ,

    CONSTRAINT "testimonial_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "testimonial_orderId_key" ON "testimonial"("orderId");

-- CreateIndex
CREATE INDEX "testimonial_publishedAt_idx" ON "testimonial"("publishedAt");

-- AddForeignKey
ALTER TABLE "testimonial" ADD CONSTRAINT "testimonial_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "customer_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
