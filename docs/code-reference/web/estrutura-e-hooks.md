# Referência Técnica — Frontend Web (`@soares/web`)

## 1. Cabeçalho Técnico

- **Caminho no repositório:** `apps/web/` (`next.config.ts`, `components.json`, `src/middleware.ts`, `src/app/`, `src/components/`, `src/hooks/`, `src/lib/`)
- **Forma de importação interna e entre workspaces:**
  ```ts
  import { loginSchema, FINANCIAL_RESTRICTED_ROLES, type PermissionKey } from '@soares/shared';
  import { apiRequest, ApiError } from '@/lib/api-client';
  import { useAuth } from '@/hooks/use-auth';
  ```
- **Issue(s) relacionada(s):** Issue #7 (Fundação Frontend Next.js App Router, Auth, Shells A/B, CRM Clientes, Engenharia Gráfica e Quadro de Produção)
- **Responsabilidade:** Entregar a interface web operacional do ERP Gráfica Soares em Next.js 16 (App Router) + React 19 + Tailwind CSS v4 + `shadcn/ui` (Radix) + TanStack Query + React Hook Form + Zod, garantindo isolamento financeiro no Chão de Fábrica (`RN07`), proteção de rotas autenticadas (`middleware.ts`), controle RBAC de menus/ações e ciclo de vida lógico (`RN-Soft-Deactivation`) em todas as listagens.

---

## 2. Visão Geral & Fluxo de Execução

```text
  Navegador (localhost:3000 ou 192.168.x.x:3000)
        │
        ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. src/middleware.ts (Edge / App Router Guard)                          │
│    • Libera rotas públicas (/upload/*, /proposta/*, /aprovacao/*)       │
│    • Verifica cookie leve `erp_grafica_soares_auth=1`                   │
│    • Sem sessão -> redireciona para /login?next=<rota>                  │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 2. src/app/layout.tsx (Server Component) ──► Providers (Client)         │
│    • QueryClientProvider (TanStack Query, staleTime 30s)                │
│    • AuthProvider (src/hooks/use-auth.tsx: JWT + user normalizado)      │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 3. src/app/(erp)/layout.tsx (Seleção de Shell por Cargo)                │
│    • OPERADOR_MAQUINA / ARTE_FINALISTA -> Shell B (Chão de Fábrica)     │
│      (header compacto, zero valores R$, link /producao + PIN)           │
│    • Demais cargos -> Shell A (Comercial & Gestão)                      │
│      (sidebar fixa `sticky top-0 h-screen` filtrada por RBAC)           │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 4. Hooks TanStack Query ──► src/lib/api-client.ts ──► @soares/api:3333  │
│    • Resolve URL via NEXT_PUBLIC_API_URL ou hostname:3333 (LAN)         │
│    • Injeta Bearer JWT; em 401 limpa sessão e volta para /login         │
│    • Propaga ApiError(status, message, code, details) para 400/409      │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Mapa de Importações (Exports Públicos)

| Símbolo / Artefato | Tipo | Arquivo de Origem | Para que serve |
| :--- | :--- | :--- | :--- |
| `apiRequest`, `ApiError`, `setSessionStorage`, `clearSessionStorage` | Funções / Classe | `apps/web/src/lib/api-client.ts` | Cliente HTTP com Bearer JWT, detecção automática de host LAN (`:3333`), tratamento de `401` e `details` para `400`/`409`. |
| `onlyDigits`, `formatCpfCnpj`, `formatPhoneInput` | Funções | `apps/web/src/lib/formatters.ts` | Máscaras visuais progressivas (`xxx.xxx.xxx-xx`, `xx.xxx.xxx/xxxx-xx`, `+xx xx x xxxx-xxxx`). |
| `Providers` | Componente Client | `apps/web/src/components/shared/providers.tsx` | Envolve a aplicação com `QueryClientProvider` e `AuthProvider` mantendo `app/layout.tsx` como Server Component. |
| `AuthProvider`, `useAuth` | Context / Hook | `apps/web/src/hooks/use-auth.tsx` | Autenticação (`POST /auth/login`), normalização `roleName -> role`, `isFactoryRole` (`FINANCIAL_RESTRICTED_ROLES`) e `hasPermission` (espelhando `RolesGuard`). |
| `useCustomersList`, `useCustomerDetail`, `useCreateCustomer`, `useUpdateCustomer`, `useToggleCustomerStatus`, `useDeleteCustomer`, `useAddCustomerPhone`, `useRemoveCustomerPhone`, `useAddCustomerAddress`, `useUpdateCustomerAddress`, `useRemoveCustomerAddress` | Hooks Query/Mutation | `apps/web/src/hooks/use-customers.ts` | CRUD completo do CRM (`/customers`, `/status`, `/phones`, `/addresses`) e seletores de tabelas ativas. |
| `usePriceTablesList`, `useCreatePriceTable`, `useUpdatePriceTable`, `useTogglePriceTableStatus`, `useDeletePriceTable`, `calculateBase100Preview` | Hooks / Helper | `apps/web/src/hooks/use-price-tables.ts` | Gestão de `price_tables` (`/engineering/price-tables`) e simulação de base R\$ 100,00. |
| `useMachinesList`, `useCreateMachine`, `useUpdateMachine`, `useUpdateMachineOdometer`, `useToggleMachineStatus`, `useDeleteMachine` | Hooks Query/Mutation | `apps/web/src/hooks/use-machines.ts` | Gestão de `machines` e atualização monotônica do hodômetro (`PATCH /engineering/machines/:id/meter`). |
| `useMaterialsList`, `useCreateMaterial`, `useUpdateMaterial`, `useAdjustMaterialStock`, `useToggleMaterialStatus`, `useDeleteMaterial`, `calculateMaterialUnitCost` | Hooks / Helper | `apps/web/src/hooks/use-materials.ts` | Gestão de `materials`, prévia `purchasePrice / conversionFactor` e ajuste manual (`POST /engineering/materials/:id/stock-adjustment`). |
| `useFinishingServicesList`, `useCreateFinishingService`, `useUpdateFinishingService`, `useToggleFinishingServiceStatus`, `useDeleteFinishingService` | Hooks Query/Mutation | `apps/web/src/hooks/use-finishing-services.ts` | Gestão de `finishing_services` (`/engineering/finishing-services`). |
| `ListToolbar`, `StatusBadge`, `RowActionsMenu`, `PinModal` | Componentes Shared | `apps/web/src/components/shared/*.tsx` | Barra de busca + toggle `Mostrar inativos`, badge `Ativo`/`Inativo`, menu de ações com confirmação `409` e modal de PIN (`POST /auth/verify-pin`). |
| `CustomerForm` | Componente CRM | `apps/web/src/components/customers/customer-form.tsx` | Formulário completo PF/PJ com máscaras, ViaCEP, telefones extras e aviso de `reactivated: true`. |
| `PriceTableDrawer`, `MachineDrawer`, `MachineOdometerModal`, `MaterialDrawer`, `MaterialStockModal`, `FinishingDrawer` | Drawers / Modais | `apps/web/src/components/engineering/*.tsx` | Formulários laterais padronizados (`SheetContent` com `p-4`) e modais dedicados de hodômetro/estoque. |

---

## 4. Constantes, Enums e Schemas de Validação

- **Rotas implementadas no App Router (`apps/web/src/app/`):**
  - Públicas / Auth: `/login`
  - Shell A (Comercial & Gestão): `/`, `/clientes`, `/clientes/novo`, `/clientes/[id]`, `/engenharia/tabelas-preco`, `/engenharia/maquinas`, `/engenharia/materiais`, `/engenharia/acabamentos`
  - Shell B (Chão de Fábrica — `RN07`): `/producao` (Kanban 7 colunas com scroll horizontal ↔ Lista, filtro `Meus Trabalhos` e troca de operador via `PinModal`, sem exibição de valores financeiros)
- **Alinhamento estrito de contratos (`@soares/shared` ↔ `@soares/web`):**
  - **Clientes:** `documentCpfCnpj`, `whatsappPhone`, `billingType` (`AVISTA` | `FATURADO_MENSAL`), `addresses[]`, `phones[].phoneE164`.
  - **Tabelas de Preço:** `markupMultiplier`, `defaultDiscountPct` (sem campos extras por `.strict()`).
  - **Máquinas:** `sector` (`PRE_IMPRESSAO`, `DIGITAL`, `OFFSET`, `COM_VISUAL`, `ACABAMENTO`), `setupWasteSheets`, `unitCost > 0`; hodômetro via `PATCH /engineering/machines/:id/meter` com `{ readingValue }`.
  - **Materiais:** `category` (`PAPEL`, `LONA_VINIL`, `CHAPA_RIGIDA`, `TINTA_INSUMO`, `EMBALAGEM`), `purchasePrice > 0`; estoque via `POST /engineering/materials/:id/stock-adjustment` com `{ qtyDelta, reason }`.
  - **Acabamentos:** `calcBasis` (`POR_UNIDADE`, `POR_FOLHA`, `POR_M2`, `FIXO_SETUP`), `isOutsourced`, `machineId` (sem `supplierName` por `.strict()`).
- **Soft Deactivation (`RN-Soft-Deactivation`) na UI:**
  - Todas as listagens filtram ativos por padrão e passam `?includeInactive=true` quando o checkbox **Mostrar inativos** está marcado.
  - Nenhum formulário de edição envia `active`, `deactivatedAt`, `currentOdometer` ou `stockQty`; essas alterações passam sempre por `RowActionsMenu` (`PATCH .../:id/status`), `MachineOdometerModal` ou `MaterialStockModal`.

---

## 5. Referência Detalhada

### 5.1 Cliente HTTP (`apiRequest` em `apps/web/src/lib/api-client.ts`)

- **Assinatura:**
  ```ts
  export async function apiRequest<T>(
    path: string,
    options?: ApiRequestOptions,
  ): Promise<T>
  ```
- **O que faz:** Resolve a URL da API (`NEXT_PUBLIC_API_URL` ou `${protocol}//${hostname}:3333` para testes em rede local), anexa `Authorization: Bearer <token>` (salvo quando `skipAuth: true`), serializa JSON ou preserva `FormData` e lança `ApiError` com `status`, `message`, `code` e `details`.
- **Comportamento em erros HTTP:**
  - `401 Unauthorized` (quando `!skipAuth`): limpa `localStorage` + cookie `erp_grafica_soares_auth` e redireciona para `/login?reason=session_expired`.
  - `400 Bad Request` (`ZodValidationPipe`): `error.details.errors` traz o mapa de erros por campo exibido nos formulários e drawers.
  - `409 Conflict`: capturado em `RowActionsMenu` (exclusão física bloqueada por FK `23503`, sugerindo desativação) e em cadastros duplicados.

### 5.2 Autorização & Troca de Operador (`useAuth` + `PinModal`)

- **Fluxo de login (`POST /auth/login`):** normaliza `user.roleName -> user.role` e suporta `user.permissions` como objeto JSONB (`Record<string, boolean | number>`), replicando a herança `system.all` e `*.manage -> *.view` do `RolesGuard`.
- **Fluxo de PIN (`POST /auth/verify-pin`):** `PinModal` envia `{ pin, managerEmail? }` e devolve `{ id, name, roleName }` do operador/gerente validado para `onVerified`, usado no terminal `/producao` (`?trocar-operador=1`).

---

## 6. Receita Rápida: Como Estender este Módulo

1. **Nova tela administrativa em `apps/web/src/app/(erp)/<dominio>/page.tsx`:**
   - Crie um hook dedicado em `apps/web/src/hooks/use-<dominio>.ts` usando `apiRequest` e TanStack Query.
   - Reutilize `ListToolbar`, `StatusBadge`, `RowActionsMenu` e `<Table>` (já estilizado em `src/components/ui/table.tsx` com `px-4 py-3`).
   - Para formulários laterais, use `SheetContent` com `p-4` para manter o padrão visual dos drawers de Engenharia.
2. **Adicionar novos componentes `shadcn/ui` (padrão Radix):**
   ```powershell
   pnpm.cmd dlx shadcn@latest add <componente> -c apps/web
   ```
3. **Auditoria obrigatória antes do commit:**
   - Execute `/contratos` para conferir nomes de atributos, enums e rotas contra `@soares/shared` e `@soares/api`.
   - Rode `pnpm.cmd -r typecheck` e `pnpm.cmd --filter @soares/web build`.

---

## 7. Dicas, Armadilhas Comuns (Pitfalls) & Base para TCC

### Armadilhas Comuns (Pitfalls)

1. **`app/layout.tsx` não deve ter `'use client'`:** No Next.js 16 (App Router + Turbopack), colocar `'use client'` no root layout pode quebrar a fronteira RSC/Contexto e causar `useAuth deve ser utilizado dentro de AuthProvider`. Mantenha os providers isolados em `src/components/shared/providers.tsx`.
2. **Arquivos com JSX precisam de extensão `.tsx`:** Hooks que exportam Context Providers (`use-auth.tsx`) devem usar `.tsx` para evitar erro de parse `Expected '>', got 'ident'`.
3. **`useSearchParams()` exige `<Suspense>`:** Páginas client que usam `useSearchParams()` (`/login`, `/producao`) devem encapsular o conteúdo em `<Suspense>` para passar no `next build`.
4. **Acesso via rede local (`192.168.x.x`):** `apps/web/next.config.ts` configura `allowedDevOrigins` dinamicamente com os IPv4s da máquina via `os.networkInterfaces()` para o Next.js 16 não bloquear `/_next/hmr`, e `api-client.ts` resolve o hostname atual na porta `3333`.
5. **Zod `z.preprocess` + `useForm`:** Ao combinar `z.preprocess`/`z.coerce` com `react-hook-form`, tipe explicitamente o resolver como `zodResolver(schema) as Resolver<FormValues>` para evitar conflito `unknown` vs `number | undefined`.

### Base Teórica para TCC — Padrões de Engenharia de Software Aplicados

| Padrão / Conceito | Onde é Aplicado no `@soares/web` | Benefício Arquitetural |
| :--- | :--- | :--- |
| **Role-Based UI Isolation (Shell A vs. Shell B)** | `apps/web/src/app/(erp)/layout.tsx` + `src/app/(erp)/producao/page.tsx` | Materializa a `RN07` na camada de apresentação em conjunto com o `FinancialSanitizerInterceptor` da API (Defense in Depth). |
| **Server State Separation (CQRS leve no cliente)** | Hooks `TanStack Query` (`use-customers.ts`, `use-machines.ts`, etc.) | Desacopla cache, invalidação e revalidação de dados remotos do estado efêmero de formulários (`react-hook-form`). |
| **Anti-Corruption Layer (Normalização de DTOs)** | `normalizeCustomer`, `normalizeMachine`, `normalizeMaterial`, `normalizePriceTable`, `normalizeFinishingService` | Protege os componentes React contra variações numéricas (`numeric` do Postgres vindo como string) e adapta contratos com segurança de tipos. |
| **Progressive Disclosure & Safe Destructive Actions** | `ListToolbar` (`includeInactive`) + `RowActionsMenu` (`PATCH /status` + fallback de `409`) | Evita exclusões acidentais e orienta o operador para desativação lógica preservando integridade referencial. |
