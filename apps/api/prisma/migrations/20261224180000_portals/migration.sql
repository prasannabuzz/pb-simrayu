-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('open', 'waiting', 'resolved');

-- AlterTable
ALTER TABLE "content_entry" ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "content_revision" ADD COLUMN     "approvedBy" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "destination" ADD COLUMN     "seoText" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "seoTitle" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "support_ticket" (
    "id" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "orderId" UUID,
    "orderNumber" TEXT,
    "status" "TicketStatus" NOT NULL DEFAULT 'open',
    "staffId" UUID,
    "staffName" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_ticket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_message" (
    "id" UUID NOT NULL,
    "ticketId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "staffId" UUID,
    "text" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "support_ticket_number_key" ON "support_ticket"("number");

-- CreateIndex
CREATE INDEX "support_ticket_status_updatedAt_idx" ON "support_ticket"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "support_ticket_email_idx" ON "support_ticket"("email");

-- CreateIndex
CREATE INDEX "support_message_ticketId_idx" ON "support_message"("ticketId");

-- AddForeignKey
ALTER TABLE "support_ticket" ADD CONSTRAINT "support_ticket_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "customer_order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_message" ADD CONSTRAINT "support_message_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "support_ticket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Roles are filled in only once, so roles that already exist get the new permissions here.
UPDATE role SET permissions = permissions || ARRAY['support.view', 'support.edit'] WHERE name IN ('Super Administrator', 'Operations Manager', 'Operations Staff', 'Customer Support') AND NOT 'support.view' = ANY (permissions);
