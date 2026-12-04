CREATE TABLE "artwork_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"quote_id" uuid NOT NULL,
	"service_order_id" uuid,
	"uploaded_by_user_id" uuid,
	"source" varchar(20) NOT NULL,
	"file_stage" varchar(25) NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"storage_key" text NOT NULL,
	"sha256_hash" char(64) NOT NULL,
	"version_number" integer DEFAULT 1 NOT NULL,
	"preflight_checklist" jsonb,
	"is_preflight_ok" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "artwork_files_source_check" CHECK ("artwork_files"."source" IN ('WHATSAPP', 'UPLOAD_LINK', 'INTERNO')),
	CONSTRAINT "artwork_files_stage_check" CHECK ("artwork_files"."file_stage" IN ('CLIENTE_ORIGINAL', 'EDITAVEL', 'PROVA_DIGITAL', 'FECHADO_IMPRESSAO')),
	CONSTRAINT "artwork_files_version_positive_check" CHECK ("artwork_files"."version_number" >= 1)
);
--> statement-breakpoint
CREATE TABLE "wa_conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid,
	"assigned_user_id" uuid,
	"wa_phone" varchar(20) NOT NULL,
	"wa_profile_name" varchar(120),
	"status" varchar(25) DEFAULT 'BOT' NOT NULL,
	"last_customer_message_at" timestamp with time zone,
	"window_expires_at" timestamp with time zone,
	"unread_count" integer DEFAULT 0 NOT NULL,
	"last_message_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wa_conversations_status_check" CHECK ("wa_conversations"."status" IN ('BOT', 'FILA', 'EM_ATENDIMENTO', 'ENCERRADO')),
	CONSTRAINT "wa_conversations_unread_non_negative_check" CHECK ("wa_conversations"."unread_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "wa_media_attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" uuid NOT NULL,
	"wa_media_id" varchar(120) NOT NULL,
	"file_name" varchar(255),
	"mime_type" varchar(100) NOT NULL,
	"file_size_bytes" bigint,
	"storage_key" text NOT NULL,
	"resolution_dpi" integer,
	"is_low_res_flagged" boolean DEFAULT false NOT NULL,
	"linked_artwork_file_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wa_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"wamid" varchar(120),
	"direction" varchar(10) NOT NULL,
	"sender_type" varchar(15) NOT NULL,
	"user_id" uuid,
	"message_type" varchar(20) NOT NULL,
	"content_text" text,
	"interactive_payload" jsonb,
	"delivery_status" varchar(15) DEFAULT 'QUEUED' NOT NULL,
	"error_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wa_messages_wamid_unique" UNIQUE("wamid"),
	CONSTRAINT "wa_messages_direction_check" CHECK ("wa_messages"."direction" IN ('INBOUND', 'OUTBOUND')),
	CONSTRAINT "wa_messages_sender_type_check" CHECK ("wa_messages"."sender_type" IN ('CUSTOMER', 'AGENT', 'SYSTEM_BOT')),
	CONSTRAINT "wa_messages_message_type_check" CHECK ("wa_messages"."message_type" IN ('TEXT', 'IMAGE', 'DOCUMENT', 'AUDIO', 'INTERACTIVE', 'TEMPLATE')),
	CONSTRAINT "wa_messages_delivery_status_check" CHECK ("wa_messages"."delivery_status" IN ('QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED'))
);
--> statement-breakpoint
CREATE TABLE "wa_notification_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trigger_event" varchar(50) NOT NULL,
	"meta_template_name" varchar(100) NOT NULL,
	"language_code" varchar(10) DEFAULT 'pt_BR' NOT NULL,
	"body_template" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "wa_notification_templates_trigger_event_unique" UNIQUE("trigger_event")
);
--> statement-breakpoint
ALTER TABLE "artwork_files" ADD CONSTRAINT "artwork_files_uploaded_by_user_id_users_id_fk" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wa_conversations" ADD CONSTRAINT "wa_conversations_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wa_conversations" ADD CONSTRAINT "wa_conversations_assigned_user_id_users_id_fk" FOREIGN KEY ("assigned_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wa_media_attachments" ADD CONSTRAINT "wa_media_attachments_message_id_wa_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."wa_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wa_media_attachments" ADD CONSTRAINT "wa_media_attachments_linked_artwork_file_id_artwork_files_id_fk" FOREIGN KEY ("linked_artwork_file_id") REFERENCES "public"."artwork_files"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wa_messages" ADD CONSTRAINT "wa_messages_conversation_id_wa_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."wa_conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wa_messages" ADD CONSTRAINT "wa_messages_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_artwork_files_quote_id" ON "artwork_files" USING btree ("quote_id");--> statement-breakpoint
CREATE INDEX "idx_artwork_files_service_order_id" ON "artwork_files" USING btree ("service_order_id");--> statement-breakpoint
CREATE INDEX "idx_artwork_files_uploaded_by_user_id" ON "artwork_files" USING btree ("uploaded_by_user_id");--> statement-breakpoint
CREATE INDEX "idx_wa_conversations_phone_status" ON "wa_conversations" USING btree ("wa_phone","status");--> statement-breakpoint
CREATE INDEX "idx_wa_conversations_customer_id" ON "wa_conversations" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "idx_wa_conversations_assigned_user_id" ON "wa_conversations" USING btree ("assigned_user_id");--> statement-breakpoint
CREATE INDEX "idx_wa_conversations_last_message_at" ON "wa_conversations" USING btree ("last_message_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_wa_media_attachments_message_id" ON "wa_media_attachments" USING btree ("message_id");--> statement-breakpoint
CREATE INDEX "idx_wa_media_attachments_linked_artwork_file_id" ON "wa_media_attachments" USING btree ("linked_artwork_file_id");--> statement-breakpoint
CREATE INDEX "idx_wa_messages_conversation_created_at" ON "wa_messages" USING btree ("conversation_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_wa_messages_user_id" ON "wa_messages" USING btree ("user_id");