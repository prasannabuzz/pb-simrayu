-- CreateEnum
CREATE TYPE "CustomerStatus" AS ENUM ('active', 'restricted');

-- CreateEnum
CREATE TYPE "Environment" AS ENUM ('mock', 'sandbox', 'production');

-- CreateEnum
CREATE TYPE "Availability" AS ENUM ('active', 'missing', 'discontinued');

-- CreateEnum
CREATE TYPE "PackageKind" AS ENUM ('sim', 'topup');

-- CreateEnum
CREATE TYPE "DestinationKind" AS ENUM ('country', 'region', 'global');

-- CreateEnum
CREATE TYPE "Currency" AS ENUM ('NPR', 'USD');

-- CreateEnum
CREATE TYPE "RuleScope" AS ENUM ('global', 'supplier', 'destination', 'package');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'processing', 'paid', 'failed', 'cancelled', 'expired', 'review', 'refund_pending', 'partially_refunded', 'refunded');

-- CreateEnum
CREATE TYPE "FulfilmentStatus" AS ENUM ('not_started', 'queued', 'submitted', 'unknown', 'fulfilled', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('not_ready', 'available', 'sent', 'send_failed', 'delivered');

-- CreateEnum
CREATE TYPE "AttemptStatus" AS ENUM ('open', 'submitted', 'paid', 'failed', 'cancelled', 'expired', 'review', 'duplicate');

-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('requested', 'rejected', 'processing', 'manual', 'completed');

-- CreateEnum
CREATE TYPE "SupplierOrderStatus" AS ENUM ('submitted', 'unknown', 'fulfilled', 'rejected', 'not_found');

-- CreateEnum
CREATE TYPE "ContentType" AS ENUM ('blog', 'page', 'policy', 'guide', 'banner', 'faq');

-- CreateEnum
CREATE TYPE "RevisionStatus" AS ENUM ('draft', 'in_review', 'scheduled', 'published', 'unpublished', 'superseded');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('pending', 'dispatched', 'done', 'failed');

-- CreateTable
CREATE TABLE "customer" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "passwordHash" TEXT NOT NULL,
    "status" "CustomerStatus" NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_session" (
    "id" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "customerId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "customer_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_user" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "totpSecret" BYTEA,
    "totpEnabledAt" TIMESTAMPTZ,
    "totpLastStep" INTEGER,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_session" (
    "id" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "staffId" UUID NOT NULL,
    "mfa" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "staff_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "permissions" TEXT[],

    CONSTRAINT "role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one_time_token" (
    "id" UUID NOT NULL,
    "purpose" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "data" BYTEA,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "usedAt" TIMESTAMPTZ,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "one_time_token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" UUID NOT NULL,
    "staffId" UUID,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "requestId" TEXT,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "environment" "Environment" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "orderingPaused" BOOLEAN NOT NULL DEFAULT false,
    "pausedReason" TEXT,

    CONSTRAINT "supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_sync_run" (
    "id" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "seen" INTEGER NOT NULL DEFAULT 0,
    "added" INTEGER NOT NULL DEFAULT 0,
    "changed" INTEGER NOT NULL DEFAULT 0,
    "missing" INTEGER NOT NULL DEFAULT 0,
    "detail" TEXT,
    "startedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMPTZ,

    CONSTRAINT "supplier_sync_run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_location" (
    "id" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "externalId" TEXT NOT NULL,
    "kind" "DestinationKind" NOT NULL,
    "name" TEXT NOT NULL,
    "destinationId" UUID,

    CONSTRAINT "supplier_location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_package" (
    "id" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "externalId" TEXT NOT NULL,
    "kind" "PackageKind" NOT NULL,
    "parentExternalIds" TEXT[],
    "title" TEXT NOT NULL,
    "operator" TEXT NOT NULL,
    "attributes" JSONB NOT NULL,
    "raw" JSONB NOT NULL,
    "availability" "Availability" NOT NULL DEFAULT 'active',
    "missedSyncs" INTEGER NOT NULL DEFAULT 0,
    "soldOutAt" TIMESTAMPTZ,
    "lastSeenAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "supplier_package_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_package_cost" (
    "id" UUID NOT NULL,
    "supplierPackageId" UUID NOT NULL,
    "netCost" DECIMAL(12,4) NOT NULL,
    "recommendedRetail" DECIMAL(12,4),
    "minimumPrice" DECIMAL(12,4),
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "validFrom" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supplier_package_cost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "destination" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "DestinationKind" NOT NULL,
    "iso2" TEXT,
    "note" TEXT NOT NULL DEFAULT '',
    "tags" TEXT[],
    "popular" INTEGER,
    "visible" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "destination_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "package" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" "PackageKind" NOT NULL DEFAULT 'sim',
    "destinationId" UUID NOT NULL,
    "dataMb" INTEGER,
    "isUnlimited" BOOLEAN NOT NULL DEFAULT false,
    "validityDays" INTEGER NOT NULL,
    "voiceMinutes" INTEGER,
    "smsCount" INTEGER,
    "network" TEXT,
    "has5g" BOOLEAN,
    "hotspot" BOOLEAN,
    "rechargeable" BOOLEAN,
    "activationPolicy" TEXT,
    "fairUse" TEXT,
    "visible" BOOLEAN NOT NULL DEFAULT false,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "package_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "package_source" (
    "id" UUID NOT NULL,
    "packageId" UUID NOT NULL,
    "supplierPackageId" UUID NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "package_source_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "package_price" (
    "packageId" UUID NOT NULL,
    "currency" "Currency" NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "manualOverrideMinor" INTEGER,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "package_price_pkey" PRIMARY KEY ("packageId","currency")
);

-- CreateTable
CREATE TABLE "price_history" (
    "id" UUID NOT NULL,
    "packageId" UUID NOT NULL,
    "currency" "Currency" NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pricing_rule" (
    "id" UUID NOT NULL,
    "scope" "RuleScope" NOT NULL,
    "targetId" UUID,
    "markupPercent" DECIMAL(7,3) NOT NULL DEFAULT 0,
    "markupFixed" DECIMAL(12,4) NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pricing_rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exchange_rate" (
    "id" UUID NOT NULL,
    "pair" TEXT NOT NULL DEFAULT 'USD/NPR',
    "rate" DECIMAL(14,6) NOT NULL,
    "source" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "reason" TEXT,
    "expiresAt" TIMESTAMPTZ,
    "effectiveAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exchange_rate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_model" (
    "id" UUID NOT NULL,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "support" TEXT NOT NULL,
    "note" TEXT,

    CONSTRAINT "device_model_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coupon" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "percent" DECIMAL(5,2) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "startsAt" TIMESTAMPTZ NOT NULL,
    "endsAt" TIMESTAMPTZ NOT NULL,
    "maxUses" INTEGER,
    "perEmail" INTEGER NOT NULL DEFAULT 1,
    "destinations" TEXT[],

    CONSTRAINT "coupon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coupon_redemption" (
    "id" UUID NOT NULL,
    "couponId" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coupon_redemption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote" (
    "id" UUID NOT NULL,
    "packageId" UUID NOT NULL,
    "supplierPackageId" UUID NOT NULL,
    "topUpEsimId" UUID,
    "quantity" INTEGER NOT NULL,
    "currency" "Currency" NOT NULL,
    "unitPriceMinor" INTEGER NOT NULL,
    "subtotalMinor" INTEGER NOT NULL,
    "discountMinor" INTEGER NOT NULL,
    "taxMinor" INTEGER NOT NULL,
    "totalMinor" INTEGER NOT NULL,
    "couponId" UUID,
    "costSnapshot" DECIMAL(12,4) NOT NULL,
    "retailSnapshot" DECIMAL(12,4),
    "costCurrency" TEXT NOT NULL,
    "fxRate" DECIMAL(14,6) NOT NULL,
    "packageSnapshot" JSONB NOT NULL,
    "displayCurrency" "Currency" NOT NULL,
    "displayMinor" INTEGER NOT NULL,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_order" (
    "id" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "customerId" UUID,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "quoteId" UUID NOT NULL,
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'pending',
    "fulfilmentStatus" "FulfilmentStatus" NOT NULL DEFAULT 'not_started',
    "deliveryStatus" "DeliveryStatus" NOT NULL DEFAULT 'not_ready',
    "currency" "Currency" NOT NULL,
    "subtotalMinor" INTEGER NOT NULL,
    "discountMinor" INTEGER NOT NULL,
    "taxMinor" INTEGER NOT NULL,
    "feeMinor" INTEGER NOT NULL DEFAULT 0,
    "totalMinor" INTEGER NOT NULL,
    "displayCurrency" "Currency" NOT NULL,
    "displayMinor" INTEGER NOT NULL,
    "fxRateSnapshot" DECIMAL(14,6) NOT NULL,
    "quoteExpiresAt" TIMESTAMPTZ NOT NULL,
    "environment" "Environment" NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_item" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "kind" "PackageKind" NOT NULL,
    "packageId" UUID NOT NULL,
    "supplierPackageId" UUID NOT NULL,
    "topUpEsimId" UUID,
    "quantity" INTEGER NOT NULL,
    "packageSnapshot" JSONB NOT NULL,
    "costSnapshot" DECIMAL(12,4) NOT NULL,
    "retailSnapshot" DECIMAL(12,4),
    "costCurrency" TEXT NOT NULL,
    "unitPriceMinor" INTEGER NOT NULL,

    CONSTRAINT "order_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_event" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "dimension" TEXT NOT NULL,
    "from" TEXT,
    "to" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "detail" TEXT,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_note" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "staffId" UUID NOT NULL,
    "author" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_note_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_access" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "order_access_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "gateway" TEXT NOT NULL,
    "environment" "Environment" NOT NULL,
    "merchantReference" TEXT NOT NULL,
    "gatewayReference" TEXT,
    "gatewayTransactionId" TEXT,
    "status" "AttemptStatus" NOT NULL DEFAULT 'open',
    "amountMinor" INTEGER NOT NULL,
    "currency" "Currency" NOT NULL,
    "receivedMinor" INTEGER,
    "receivedCurrency" TEXT,
    "gatewayFeeMinor" INTEGER NOT NULL DEFAULT 0,
    "submittedReference" TEXT,
    "submittedByStaffId" UUID,
    "reviewReason" TEXT,
    "checks" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMPTZ,
    "paidAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refund" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "paymentId" UUID NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" "Currency" NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "RefundStatus" NOT NULL DEFAULT 'requested',
    "requestedBy" TEXT NOT NULL,
    "requestedByStaffId" UUID,
    "decidedByStaffId" UUID,
    "decisionNote" TEXT,
    "gatewayRefundId" TEXT,
    "sentAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ,

    CONSTRAINT "refund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_order" (
    "id" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "attempt" INTEGER NOT NULL,
    "ourReference" TEXT NOT NULL,
    "externalOrderId" TEXT,
    "externalRequestId" TEXT,
    "status" "SupplierOrderStatus" NOT NULL DEFAULT 'submitted',
    "reason" TEXT,
    "searches" INTEGER NOT NULL DEFAULT 0,
    "submittedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" TIMESTAMPTZ,

    CONSTRAINT "supplier_order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "esim" (
    "id" UUID NOT NULL,
    "supplierOrderId" UUID NOT NULL,
    "iccid" TEXT NOT NULL,
    "activatedAt" TIMESTAMPTZ,
    "expiresAt" TIMESTAMPTZ,

    CONSTRAINT "esim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "esim_installation" (
    "esimId" UUID NOT NULL,
    "activationCode" BYTEA NOT NULL,
    "smdpAddress" TEXT NOT NULL,
    "confirmationCode" BYTEA,
    "iosUrl" BYTEA,
    "androidUrl" BYTEA,

    CONSTRAINT "esim_installation_pkey" PRIMARY KEY ("esimId")
);

-- CreateTable
CREATE TABLE "esim_usage" (
    "id" UUID NOT NULL,
    "esimId" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "unlimited" BOOLEAN NOT NULL,
    "totalMb" INTEGER,
    "remainingMb" INTEGER,
    "expiresAt" TIMESTAMPTZ,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "esim_usage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_entry" (
    "id" UUID NOT NULL,
    "type" "ContentType" NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_revision" (
    "id" UUID NOT NULL,
    "entryId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "status" "RevisionStatus" NOT NULL DEFAULT 'draft',
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "body" TEXT NOT NULL DEFAULT '',
    "seoTitle" TEXT NOT NULL DEFAULT '',
    "seoText" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "author" TEXT NOT NULL,
    "staffId" UUID,
    "publishAt" TIMESTAMPTZ,
    "publishedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_revision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "setting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "setting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "notification" (
    "id" UUID NOT NULL,
    "orderId" UUID,
    "template" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'email',
    "recipient" TEXT NOT NULL,
    "payload" BYTEA,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "sentAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_event" (
    "id" UUID NOT NULL,
    "source" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "receivedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMPTZ,

    CONSTRAINT "webhook_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbox_job" (
    "id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "dedupeKey" TEXT,
    "status" "JobStatus" NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "runAfter" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseUntil" TIMESTAMPTZ,
    "lastError" TEXT,
    "requestId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMPTZ,

    CONSTRAINT "outbox_job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alert" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "orderId" UUID,
    "dedupeKey" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMPTZ,
    "resolvedBy" TEXT,

    CONSTRAINT "alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mock_state" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mock_state_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "_RoleToStaffUser" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_RoleToStaffUser_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_DestinationMember" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_DestinationMember_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "customer_email_key" ON "customer"("email");

-- CreateIndex
CREATE UNIQUE INDEX "customer_session_tokenHash_key" ON "customer_session"("tokenHash");

-- CreateIndex
CREATE INDEX "customer_session_customerId_idx" ON "customer_session"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "staff_user_email_key" ON "staff_user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "staff_session_tokenHash_key" ON "staff_session"("tokenHash");

-- CreateIndex
CREATE INDEX "staff_session_staffId_idx" ON "staff_session"("staffId");

-- CreateIndex
CREATE UNIQUE INDEX "role_name_key" ON "role"("name");

-- CreateIndex
CREATE INDEX "one_time_token_purpose_subject_idx" ON "one_time_token"("purpose", "subject");

-- CreateIndex
CREATE INDEX "one_time_token_tokenHash_idx" ON "one_time_token"("tokenHash");

-- CreateIndex
CREATE INDEX "audit_log_entity_entityId_idx" ON "audit_log"("entity", "entityId");

-- CreateIndex
CREATE INDEX "audit_log_at_idx" ON "audit_log"("at");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_code_key" ON "supplier"("code");

-- CreateIndex
CREATE INDEX "supplier_sync_run_supplierId_startedAt_idx" ON "supplier_sync_run"("supplierId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_location_supplierId_externalId_key" ON "supplier_location"("supplierId", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_package_supplierId_externalId_key" ON "supplier_package"("supplierId", "externalId");

-- CreateIndex
CREATE INDEX "supplier_package_cost_supplierPackageId_validFrom_idx" ON "supplier_package_cost"("supplierPackageId", "validFrom");

-- CreateIndex
CREATE UNIQUE INDEX "destination_slug_key" ON "destination"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "destination_iso2_key" ON "destination"("iso2");

-- CreateIndex
CREATE UNIQUE INDEX "package_slug_key" ON "package"("slug");

-- CreateIndex
CREATE INDEX "package_destinationId_kind_visible_idx" ON "package"("destinationId", "kind", "visible");

-- CreateIndex
CREATE UNIQUE INDEX "package_source_packageId_supplierPackageId_key" ON "package_source"("packageId", "supplierPackageId");

-- CreateIndex
CREATE UNIQUE INDEX "package_source_packageId_priority_key" ON "package_source"("packageId", "priority");

-- CreateIndex
CREATE INDEX "price_history_packageId_at_idx" ON "price_history"("packageId", "at");

-- CreateIndex
CREATE INDEX "exchange_rate_pair_status_effectiveAt_idx" ON "exchange_rate"("pair", "status", "effectiveAt");

-- CreateIndex
CREATE UNIQUE INDEX "device_model_brand_model_key" ON "device_model"("brand", "model");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_code_key" ON "coupon"("code");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_redemption_orderId_key" ON "coupon_redemption"("orderId");

-- CreateIndex
CREATE INDEX "coupon_redemption_couponId_status_idx" ON "coupon_redemption"("couponId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "customer_order_number_key" ON "customer_order"("number");

-- CreateIndex
CREATE UNIQUE INDEX "customer_order_idempotencyKey_key" ON "customer_order"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "customer_order_quoteId_key" ON "customer_order"("quoteId");

-- CreateIndex
CREATE INDEX "customer_order_email_idx" ON "customer_order"("email");

-- CreateIndex
CREATE INDEX "customer_order_customerId_idx" ON "customer_order"("customerId");

-- CreateIndex
CREATE INDEX "customer_order_createdAt_idx" ON "customer_order"("createdAt");

-- CreateIndex
CREATE INDEX "customer_order_paymentStatus_fulfilmentStatus_idx" ON "customer_order"("paymentStatus", "fulfilmentStatus");

-- CreateIndex
CREATE INDEX "order_item_orderId_idx" ON "order_item"("orderId");

-- CreateIndex
CREATE INDEX "order_event_orderId_at_idx" ON "order_event"("orderId", "at");

-- CreateIndex
CREATE INDEX "order_note_orderId_idx" ON "order_note"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "order_access_tokenHash_key" ON "order_access"("tokenHash");

-- CreateIndex
CREATE INDEX "order_access_orderId_idx" ON "order_access"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_merchantReference_key" ON "payment"("merchantReference");

-- CreateIndex
CREATE INDEX "payment_orderId_idx" ON "payment"("orderId");

-- CreateIndex
CREATE INDEX "payment_status_idx" ON "payment"("status");

-- CreateIndex
CREATE UNIQUE INDEX "payment_gateway_gatewayTransactionId_key" ON "payment"("gateway", "gatewayTransactionId");

-- CreateIndex
CREATE INDEX "refund_orderId_idx" ON "refund"("orderId");

-- CreateIndex
CREATE INDEX "refund_status_idx" ON "refund"("status");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_order_ourReference_key" ON "supplier_order"("ourReference");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_order_itemId_attempt_key" ON "supplier_order"("itemId", "attempt");

-- CreateIndex
CREATE UNIQUE INDEX "esim_iccid_key" ON "esim"("iccid");

-- CreateIndex
CREATE INDEX "esim_usage_esimId_at_idx" ON "esim_usage"("esimId", "at");

-- CreateIndex
CREATE UNIQUE INDEX "content_entry_type_slug_key" ON "content_entry"("type", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "content_revision_entryId_number_key" ON "content_revision"("entryId", "number");

-- CreateIndex
CREATE INDEX "notification_orderId_idx" ON "notification"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "webhook_event_source_dedupeKey_key" ON "webhook_event"("source", "dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "outbox_job_dedupeKey_key" ON "outbox_job"("dedupeKey");

-- CreateIndex
CREATE INDEX "outbox_job_status_runAfter_idx" ON "outbox_job"("status", "runAfter");

-- CreateIndex
CREATE UNIQUE INDEX "alert_dedupeKey_key" ON "alert"("dedupeKey");

-- CreateIndex
CREATE INDEX "alert_resolvedAt_createdAt_idx" ON "alert"("resolvedAt", "createdAt");

-- CreateIndex
CREATE INDEX "_RoleToStaffUser_B_index" ON "_RoleToStaffUser"("B");

-- CreateIndex
CREATE INDEX "_DestinationMember_B_index" ON "_DestinationMember"("B");

-- AddForeignKey
ALTER TABLE "customer_session" ADD CONSTRAINT "customer_session_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_session" ADD CONSTRAINT "staff_session_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "staff_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_sync_run" ADD CONSTRAINT "supplier_sync_run_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_location" ADD CONSTRAINT "supplier_location_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_location" ADD CONSTRAINT "supplier_location_destinationId_fkey" FOREIGN KEY ("destinationId") REFERENCES "destination"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_package" ADD CONSTRAINT "supplier_package_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_package" ADD CONSTRAINT "supplier_package_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "supplier_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_package_cost" ADD CONSTRAINT "supplier_package_cost_supplierPackageId_fkey" FOREIGN KEY ("supplierPackageId") REFERENCES "supplier_package"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package" ADD CONSTRAINT "package_destinationId_fkey" FOREIGN KEY ("destinationId") REFERENCES "destination"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_source" ADD CONSTRAINT "package_source_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "package"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_source" ADD CONSTRAINT "package_source_supplierPackageId_fkey" FOREIGN KEY ("supplierPackageId") REFERENCES "supplier_package"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_price" ADD CONSTRAINT "package_price_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "package"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_history" ADD CONSTRAINT "price_history_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "package"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_redemption" ADD CONSTRAINT "coupon_redemption_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "coupon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_redemption" ADD CONSTRAINT "coupon_redemption_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "customer_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_order" ADD CONSTRAINT "customer_order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "customer_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_topUpEsimId_fkey" FOREIGN KEY ("topUpEsimId") REFERENCES "esim"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_event" ADD CONSTRAINT "order_event_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "customer_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_note" ADD CONSTRAINT "order_note_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "customer_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_access" ADD CONSTRAINT "order_access_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "customer_order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "customer_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "customer_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund" ADD CONSTRAINT "refund_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_order" ADD CONSTRAINT "supplier_order_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "order_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_order" ADD CONSTRAINT "supplier_order_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "esim" ADD CONSTRAINT "esim_supplierOrderId_fkey" FOREIGN KEY ("supplierOrderId") REFERENCES "supplier_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "esim_installation" ADD CONSTRAINT "esim_installation_esimId_fkey" FOREIGN KEY ("esimId") REFERENCES "esim"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "esim_usage" ADD CONSTRAINT "esim_usage_esimId_fkey" FOREIGN KEY ("esimId") REFERENCES "esim"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_revision" ADD CONSTRAINT "content_revision_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "content_entry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "customer_order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_RoleToStaffUser" ADD CONSTRAINT "_RoleToStaffUser_A_fkey" FOREIGN KEY ("A") REFERENCES "role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_RoleToStaffUser" ADD CONSTRAINT "_RoleToStaffUser_B_fkey" FOREIGN KEY ("B") REFERENCES "staff_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_DestinationMember" ADD CONSTRAINT "_DestinationMember_A_fkey" FOREIGN KEY ("A") REFERENCES "destination"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_DestinationMember" ADD CONSTRAINT "_DestinationMember_B_fkey" FOREIGN KEY ("B") REFERENCES "destination"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ───────────── Guarantees Prisma cannot express ─────────────

-- One purchase cannot be fulfilled twice: at most one live supplier order per item.
CREATE UNIQUE INDEX supplier_order_one_live ON supplier_order ("itemId") WHERE status IN ('submitted', 'unknown', 'fulfilled');

-- One attempt at a time can be the paid one.
CREATE UNIQUE INDEX payment_one_paid ON payment ("orderId") WHERE status = 'paid';

-- One active pricing rule for each target, and one global rule.
CREATE UNIQUE INDEX pricing_rule_one_active ON pricing_rule (scope, COALESCE("targetId", '00000000-0000-0000-0000-000000000000')) WHERE active;
ALTER TABLE pricing_rule ADD CONSTRAINT pricing_rule_target CHECK ((scope = 'global') = ("targetId" IS NULL));

-- One revision of an entry can be live.
CREATE UNIQUE INDEX content_revision_one_live ON content_revision ("entryId") WHERE status = 'published';

-- Amounts that can never be right.
ALTER TABLE package_price ADD CONSTRAINT package_price_positive CHECK ("amountMinor" > 0);
ALTER TABLE customer_order ADD CONSTRAINT customer_order_total CHECK ("totalMinor" > 0 AND "totalMinor" = "subtotalMinor" - "discountMinor" + "feeMinor");
ALTER TABLE payment ADD CONSTRAINT payment_positive CHECK ("amountMinor" > 0);
ALTER TABLE refund ADD CONSTRAINT refund_positive CHECK ("amountMinor" > 0);
ALTER TABLE order_item ADD CONSTRAINT order_item_quantity CHECK (quantity BETWEEN 1 AND 10);
ALTER TABLE exchange_rate ADD CONSTRAINT exchange_rate_positive CHECK (rate > 0);

-- Nobody approves their own refund.
ALTER TABLE refund ADD CONSTRAINT refund_two_people CHECK ("decidedByStaffId" IS NULL OR "requestedByStaffId" IS NULL OR "decidedByStaffId" <> "requestedByStaffId");

-- History cannot be edited or deleted.
CREATE FUNCTION refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION '% is append-only', TG_TABLE_NAME; END $$;
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION refuse_change();
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON order_event FOR EACH ROW EXECUTE FUNCTION refuse_change();
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON price_history FOR EACH ROW EXECUTE FUNCTION refuse_change();
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON exchange_rate FOR EACH ROW EXECUTE FUNCTION refuse_change();
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON supplier_package_cost FOR EACH ROW EXECUTE FUNCTION refuse_change();
