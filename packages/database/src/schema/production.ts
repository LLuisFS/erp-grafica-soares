import { sql } from 'drizzle-orm';
import {
  boolean,
  char,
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

/** Estrutura do checklist técnico de pré-impressão (RF20) armazenado em `artwork_files.preflight_checklist`. */
export interface PreflightChecklist {
  cmyk?: boolean;
  curves?: boolean;
  dpi_300?: boolean;
  bleed_ok?: boolean;
  cut_marks?: boolean;
  notes?: string;
  [key: string]: boolean | string | undefined;
}

// Domínio 6: Produção, Pré-Impressão e Arquivos Gráficos

// 6.2 artwork_files [Bloco 1.2]
/**
 * Repositório versionado de arquivos gráficos no Cloudflare R2.
 * Nasce vinculado a `quote_id` (`service_order_id = NULL`) antes do pagamento;
 * FKs de `quotes.id` e `service_orders.id` serão anexadas nas migrations dos Blocos 1.3 e 1.4.
 * Proibido DELETE físico na aplicação para preservar histórico probatório e reimpressão.
 */
export const artworkFiles = pgTable(
  'artwork_files',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // Mantida sem .references() até a criação da tabela quotes (Bloco 1.3)
    quoteId: uuid('quote_id').notNull(),
    // Nullable antes do pagamento; sem .references() até a criação da tabela service_orders (Bloco 1.4)
    serviceOrderId: uuid('service_order_id'),
    uploadedByUserId: uuid('uploaded_by_user_id').references(() => users.id),
    source: varchar('source', { length: 20 }).notNull(),
    fileStage: varchar('file_stage', { length: 25 }).notNull(),
    fileName: varchar('file_name', { length: 255 }).notNull(),
    storageKey: text('storage_key').notNull(),
    sha256Hash: char('sha256_hash', { length: 64 }).notNull(),
    versionNumber: integer('version_number').notNull().default(1),
    preflightChecklist: jsonb('preflight_checklist').$type<PreflightChecklist>(),
    isPreflightOk: boolean('is_preflight_ok').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_artwork_files_quote_id').on(table.quoteId),
    index('idx_artwork_files_service_order_id').on(table.serviceOrderId),
    index('idx_artwork_files_uploaded_by_user_id').on(table.uploadedByUserId),
    check(
      'artwork_files_source_check',
      sql`${table.source} IN ('WHATSAPP', 'UPLOAD_LINK', 'INTERNO')`,
    ),
    check(
      'artwork_files_stage_check',
      sql`${table.fileStage} IN ('CLIENTE_ORIGINAL', 'EDITAVEL', 'PROVA_DIGITAL', 'FECHADO_IMPRESSAO')`,
    ),
    check('artwork_files_version_positive_check', sql`${table.versionNumber} >= 1`),
  ],
);
