import { sql } from 'drizzle-orm';
import {
    bigint,
    boolean,
    check,
    index,
    integer,
    jsonb,
    pgTable,
    text,
    timestamp,
    uuid,
    varchar,
} from 'drizzle-orm/pg-core';
import { users } from './core';
import { customers } from './crm';
import { artworkFiles } from './production';

/** Payload de interações de botões/listas do WhatsApp armazenado em `wa_messages.interactive_payload`. */
export type WaInteractivePayload = Record<string, unknown>;

// Domínio 3: Omnichannel WhatsApp & Mensageria

// 3.1 wa_conversations [Bloco 1.2]
/** Ticket/conversa omnichannel no WhatsApp; `customer_id` fica NULL até identificação do lead. */
export const waConversations = pgTable(
    'wa_conversations',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        customerId: uuid('customer_id').references(() => customers.id),
        assignedUserId: uuid('assigned_user_id').references(() => users.id),
        waPhone: varchar('wa_phone', { length: 20 }).notNull(),
        waProfileName: varchar('wa_profile_name', { length: 120 }),
        status: varchar('status', { length: 25 }).notNull().default('BOT'),
        lastCustomerMessageAt: timestamp('last_customer_message_at', { withTimezone: true }),
        windowExpiresAt: timestamp('window_expires_at', { withTimezone: true }),
        unreadCount: integer('unread_count').notNull().default(0),
        lastMessageAt: timestamp('last_message_at', { withTimezone: true }).notNull().defaultNow(),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
        index('idx_wa_conversations_phone_status').on(table.waPhone, table.status),
        index('idx_wa_conversations_customer_id').on(table.customerId),
        index('idx_wa_conversations_assigned_user_id').on(table.assignedUserId),
        index('idx_wa_conversations_last_message_at').on(table.lastMessageAt.desc()),
        check(
            'wa_conversations_status_check',
            sql`${table.status} IN ('BOT', 'FILA', 'EM_ATENDIMENTO', 'ENCERRADO')`,
        ),
        check('wa_conversations_unread_non_negative_check', sql`${table.unreadCount} >= 0`),
    ],
);

// 3.2 wa_messages [Bloco 1.2]
/** Histórico de mensagens do WhatsApp com `wamid` único para garantir idempotência de webhooks. */
export const waMessages = pgTable(
    'wa_messages',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        conversationId: uuid('conversation_id')
            .notNull()
            .references(() => waConversations.id, { onDelete: 'cascade' }),
        wamid: varchar('wamid', { length: 120 }).unique(),
        direction: varchar('direction', { length: 10 }).notNull(),
        senderType: varchar('sender_type', { length: 15 }).notNull(),
        userId: uuid('user_id').references(() => users.id),
        messageType: varchar('message_type', { length: 20 }).notNull(),
        contentText: text('content_text'),
        interactivePayload: jsonb('interactive_payload').$type<WaInteractivePayload>(),
        deliveryStatus: varchar('delivery_status', { length: 15 }).notNull().default('QUEUED'),
        errorReason: text('error_reason'),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
        index('idx_wa_messages_conversation_created_at').on(
            table.conversationId,
            table.createdAt.desc(),
        ),
        index('idx_wa_messages_user_id').on(table.userId),
        check('wa_messages_direction_check', sql`${table.direction} IN ('INBOUND', 'OUTBOUND')`),
        check(
            'wa_messages_sender_type_check',
            sql`${table.senderType} IN ('CUSTOMER', 'AGENT', 'SYSTEM_BOT')`,
        ),
        check(
            'wa_messages_message_type_check',
            sql`${table.messageType} IN ('TEXT', 'IMAGE', 'DOCUMENT', 'AUDIO', 'INTERACTIVE', 'TEMPLATE')`,
        ),
        check(
            'wa_messages_delivery_status_check',
            sql`${table.deliveryStatus} IN ('QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED')`,
        ),
    ],
);

// 3.3 wa_notification_templates [Bloco 1.2]
/** Catálogo de templates oficiais Meta / notificações automáticas disparadas por evento do ERP. */
export const waNotificationTemplates = pgTable('wa_notification_templates', {
    id: uuid('id').primaryKey().defaultRandom(),
    triggerEvent: varchar('trigger_event', { length: 50 }).notNull().unique(),
    metaTemplateName: varchar('meta_template_name', { length: 100 }).notNull(),
    languageCode: varchar('language_code', { length: 10 }).notNull().default('pt_BR'),
    bodyTemplate: text('body_template').notNull(),
    active: boolean('active').notNull().default(true),
});

// 6.3 wa_media_attachments [Bloco 1.2]
/**
 * Metadados das mídias recebidas via WhatsApp e resultado da inspeção de DPI pelo worker (`Sharp`).
 * Proibido DELETE físico na aplicação para preservar histórico probatório das conversas.
 */
export const waMediaAttachments = pgTable(
    'wa_media_attachments',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        messageId: uuid('message_id')
            .notNull()
            .references(() => waMessages.id, { onDelete: 'cascade' }),
        waMediaId: varchar('wa_media_id', { length: 120 }).notNull(),
        fileName: varchar('file_name', { length: 255 }),
        mimeType: varchar('mime_type', { length: 100 }).notNull(),
        fileSizeBytes: bigint('file_size_bytes', { mode: 'number' }),
        storageKey: text('storage_key').notNull(),
        resolutionDpi: integer('resolution_dpi'),
        isLowResFlagged: boolean('is_low_res_flagged').notNull().default(false),
        linkedArtworkFileId: uuid('linked_artwork_file_id').references(() => artworkFiles.id),
        createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
        index('idx_wa_media_attachments_message_id').on(table.messageId),
        index('idx_wa_media_attachments_linked_artwork_file_id').on(table.linkedArtworkFileId),
    ],
);
