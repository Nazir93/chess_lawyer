import { Module, forwardRef } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuditModule } from "../audit/index.js";
import { AuthModule } from "../auth/index.js";
import { ContentModule } from "../content/index.js";
import { EventsModule } from "../events/index.js";
import { MembershipModule } from "../membership/index.js";
import { ProfilesModule } from "../profiles/index.js";
import { SettingsModule } from "../settings/index.js";
import { AnnouncementOutboxConsumer } from "./application/announcement-outbox.consumer.js";
import { ApplicationOutboxConsumer } from "./application/application-outbox.consumer.js";
import { BotSetupService } from "./application/bot-setup.service.js";
import { BroadcastService } from "./application/broadcast.service.js";
import { EventOutboxConsumer } from "./application/event-outbox.consumer.js";
import { EventReminderService } from "./application/event-reminder.service.js";
import { InboxService } from "./application/inbox.service.js";
import { LeadOutboxConsumer } from "./application/lead-outbox.consumer.js";
import { MembershipOutboxConsumer } from "./application/membership-outbox.consumer.js";
import { MessageTemplatesService } from "./application/message-templates.service.js";
import { NotifyDispatchService } from "./application/notify-dispatch.service.js";
import { OutboxPollerService } from "./application/outbox-poller.service.js";
import { PushService } from "./application/push.service.js";
import { TelegramWebhookService } from "./application/telegram-webhook.service.js";
import { AdminBroadcastsController } from "./http/admin-broadcasts.controller.js";
import { AdminMessageTemplatesController } from "./http/admin-message-templates.controller.js";
import { NotificationsController } from "./http/notifications.controller.js";
import { PushController } from "./http/push.controller.js";
import { TelegramWebhookController } from "./http/telegram-webhook.controller.js";
import { MessageTemplateStore } from "./infra/message-template.store.js";
import { NotificationStore } from "./infra/notification.store.js";
import { PushSubscriptionStore } from "./infra/push-subscription.store.js";
import { TelegramBotClient } from "./infra/telegram-bot.client.js";

@Module({
  imports: [
    AccessModule,
    AuditModule,
    AuthModule,
    MembershipModule,
    ProfilesModule,
    SettingsModule,
    ContentModule,
    forwardRef(() => EventsModule),
  ],
  controllers: [
    TelegramWebhookController,
    NotificationsController,
    PushController,
    AdminMessageTemplatesController,
    AdminBroadcastsController,
  ],
  providers: [
    TelegramBotClient,
    TelegramWebhookService,
    NotifyDispatchService,
    NotificationStore,
    PushSubscriptionStore,
    PushService,
    InboxService,
    MessageTemplateStore,
    MessageTemplatesService,
    BroadcastService,
    ApplicationOutboxConsumer,
    LeadOutboxConsumer,
    EventOutboxConsumer,
    MembershipOutboxConsumer,
    AnnouncementOutboxConsumer,
    EventReminderService,
    OutboxPollerService,
    BotSetupService,
  ],
  exports: [
    ApplicationOutboxConsumer,
    LeadOutboxConsumer,
    MembershipOutboxConsumer,
    AnnouncementOutboxConsumer,
    TelegramBotClient,
    PushService,
    MessageTemplatesService,
  ],
})
export class NotificationsModule {}
