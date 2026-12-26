import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AppConfigController } from './app-config.controller.ts';
import { CatalogueController } from './catalogue/catalogue.controller.ts';
import { Catalogue } from './catalogue/catalogue.service.ts';
import { CatalogueSync } from './catalogue/sync.service.ts';
import { CmsController, ContentController } from './cms/cms.controller.ts';
import { CmsTestimonialsController, TestimonialsController } from './cms/testimonials.controller.ts';
import { ErrorFilter } from './common/errors.ts';
import { AccountLimitGuard, RateLimiter, RateLimitGuard } from './common/rate-limit.ts';
import { AnswerCheck } from './common/zod.ts';
import { CONFIG, type Config } from './config.ts';
import { Db } from './db/db.service.ts';
import { CmsFeedbackController, FeedbackController } from './feedback/feedback.controller.ts';
import { Feedback } from './feedback/feedback.service.ts';
import { Fulfilment } from './fulfilment/fulfilment.service.ts';
import { HealthController } from './health.controller.ts';
import { Audit } from './identity/audit.service.ts';
import { AuthGuard, Sessions } from './identity/auth.ts';
import { CustomersController } from './identity/customers.controller.ts';
import { StaffController } from './identity/staff.controller.ts';
import { AccountDeletion } from './identity/deletion.service.ts';
import { Tokens } from './identity/tokens.service.ts';
import { Jobs } from './jobs/jobs.service.ts';
import { JobRunner } from './jobs/runner.ts';
import { MOCK_GATEWAY, MockController } from './mock/mock.controller.ts';
import { Referrals } from './marketing/referrals.service.ts';
import { FriendsController, OpsMarketingController } from './marketing/marketing.controller.ts';
import { Mailer, MockMailer, SmtpMailer } from './notify/mailer.ts';
import { Notify } from './notify/notify.service.ts';
import { OpsCatalogueController } from './ops/catalogue.controller.ts';
import { OpsOrdersController } from './ops/orders.controller.ts';
import { ReportsController } from './ops/reports.controller.ts';
import { OpsSupportController, SupportController } from './support/support.controller.ts';
import { OrderAccessService } from './orders/access.service.ts';
import { OrdersController } from './orders/orders.controller.ts';
import { Orders } from './orders/orders.service.ts';
import { Quotes } from './orders/quotes.service.ts';
import { GATEWAYS } from './payments/gateway.ts';
import { connected } from './payments/connected.ts';
import { MockGateway } from './payments/mock.gateway.ts';
import { Reconciliation } from './payments/reconciliation.service.ts';
import { PaymentWebhooksController } from './payments/webhooks.controller.ts';
import { Payments } from './payments/payments.service.ts';
import { Refunds } from './payments/refunds.service.ts';
import { Settings } from './platform-settings.ts';
import { Pricing } from './pricing/pricing.service.ts';
import { SupplierAccounts } from './suppliers/accounts.service.ts';
import { AiraloSupplier } from './suppliers/airalo.adapter.ts';
import { MockSupplier } from './suppliers/mock.adapter.ts';
import { ADAPTERS, Suppliers } from './suppliers/registry.ts';
import { SharedToken } from './suppliers/token-cache.ts';
import { WebhooksController } from './suppliers/webhooks.controller.ts';

@Module({})
export class AppModule {
  /** Pretend suppliers, gateways and controls are only created in local development. Airalo, real email and each payment company join when their settings exist. */
  static with(config: Config): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController, AppConfigController, CatalogueController, CustomersController, OrdersController, ContentController, StaffController, OpsOrdersController, OpsCatalogueController, ReportsController, OpsMarketingController, FriendsController, OpsSupportController, SupportController, CmsController, TestimonialsController, CmsTestimonialsController, FeedbackController, CmsFeedbackController, WebhooksController, PaymentWebhooksController, ...(config.local ? [MockController] : [])],
      providers: [
        { provide: CONFIG, useValue: config }, Db, Settings, RateLimiter, Sessions, Tokens, AccountDeletion, Audit, Jobs, JobRunner, Notify, MockMailer,
        { provide: Mailer, inject: [MockMailer], useFactory: (inbox: MockMailer) => (config.email ? new SmtpMailer(config.email, inbox) : inbox) },
        { provide: ADAPTERS, inject: [Db, RateLimiter], useFactory: (db: Db, limiter: RateLimiter) => [...(config.local ? [new MockSupplier(db)] : []), ...(config.airalo ? [new AiraloSupplier(config.airalo, new SharedToken(limiter, config.encryptionKey, config.airalo))] : [])] }, Suppliers,
        { provide: MOCK_GATEWAY, inject: [Db], useFactory: (db: Db) => new MockGateway(db, `http://localhost:${config.port}/v1/mock/pay`) },
        { provide: GATEWAYS, inject: [MOCK_GATEWAY], useFactory: (g: MockGateway) => [...(config.local ? [g] : []), ...connected(config)] },
        Catalogue, CatalogueSync, Pricing, Quotes, OrderAccessService, Orders, Referrals, Feedback, Payments, Refunds, Reconciliation, Fulfilment, SupplierAccounts,
        { provide: APP_FILTER, useClass: ErrorFilter }, { provide: APP_GUARD, useClass: RateLimitGuard }, { provide: APP_GUARD, useClass: AuthGuard }, { provide: APP_GUARD, useClass: AccountLimitGuard },
        ...(config.env === 'test' ? [{ provide: APP_INTERCEPTOR, useClass: AnswerCheck }] : []),
      ],
    };
  }
}
