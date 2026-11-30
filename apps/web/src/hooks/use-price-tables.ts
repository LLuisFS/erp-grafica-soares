'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/api-client';

/** Representação normalizada de `price_tables` para os componentes de UI do ERP. */
export interface PriceTable {
    id: string;
    name: string;
    multiplier: number;
    defaultDiscountPercent: number;
    description?: string | null;
    active: boolean;
    deactivatedAt?: string | null;
}

interface RawPriceTable {
    id: string;
    name: string;
    markupMultiplier?: number | string;
    multiplier?: number | string;
    defaultDiscountPct?: number | string | null;
    defaultDiscountPercent?: number | string | null;
    defaultDiscount?: number | string | null;
    description?: string | null;
    active: boolean;
    deactivatedAt?: string | null;
}

/** Contrato de envio para `POST/PATCH /engineering/price-tables` (`createPriceTableSchema`). */
export interface SavePriceTablePayload {
    name: string;
    markupMultiplier: number;
    defaultDiscountPct: number;
}

/** Chave raiz do TanStack Query; prefixo compartilhado com seletores ativos do CRM. */
export const PRICE_TABLES_KEY = ['engineering', 'price-tables'] as const;

function toNumber(value: number | string | null | undefined, fallback = 0): number {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string') {
        const parsed = Number(value.replace(',', '.'));
        if (Number.isFinite(parsed)) return parsed;
    }
    return fallback;
}

/** Mapeia os campos retornados pelo Drizzle/API (`markupMultiplier`, `defaultDiscountPct`) para `PriceTable`. */
function normalizePriceTable(item: RawPriceTable): PriceTable {
    return {
        id: item.id,
        name: item.name,
        multiplier: toNumber(item.markupMultiplier ?? item.multiplier, 1),
        defaultDiscountPercent: toNumber(
            item.defaultDiscountPct ?? item.defaultDiscountPercent ?? item.defaultDiscount,
            0,
        ),
        description: item.description ?? null,
        active: item.active !== false,
        deactivatedAt: item.deactivatedAt ?? null,
    };
}

/** Calcula a simulação comercial de uma tabela sobre o valor base de R$ 100,00. */
export function calculateBase100Preview(
    multiplier: number,
    discountPercent: number,
): number {
    const safeMultiplier = Number.isFinite(multiplier) ? multiplier : 0;
    const safeDiscount = Number.isFinite(discountPercent) ? discountPercent : 0;
    return 100 * safeMultiplier * (1 - safeDiscount / 100);
}

/** Lista tabelas de preço com filtro opcional de busca e `includeInactive` (`GET /engineering/price-tables`). */
export function usePriceTablesList(params: {
    search?: string;
    includeInactive?: boolean;
}) {
    const { search = '', includeInactive = false } = params;

    return useQuery({
        queryKey: [...PRICE_TABLES_KEY, { search, includeInactive }],
        queryFn: async () => {
            const qs = new URLSearchParams();
            if (includeInactive) {
                qs.set('includeInactive', 'true');
            }
            if (search.trim()) {
                qs.set('search', search.trim());
            }
            const queryString = qs.toString();
            const response = await apiRequest<RawPriceTable[] | { data: RawPriceTable[] }>(
                `/engineering/price-tables${queryString ? `?${queryString}` : ''}`,
            );
            const rawList = Array.isArray(response) ? response : response.data ?? [];
            return rawList.map(normalizePriceTable);
        },
    });
}

/** Mutation para criação de tabela de preço (`POST /engineering/price-tables`). */
export function useCreatePriceTable() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: SavePriceTablePayload) =>
            apiRequest<RawPriceTable>('/engineering/price-tables', {
                method: 'POST',
                body: payload,
            }),
        onSuccess: () => {
            // Invalida também ['engineering', 'price-tables', 'active'] usado no cadastro de clientes
            queryClient.invalidateQueries({ queryKey: PRICE_TABLES_KEY });
        },
    });
}

/** Mutation para edição cadastral via `PATCH /engineering/price-tables/:id` (sem alterar `active`). */
export function useUpdatePriceTable() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, payload }: { id: string; payload: SavePriceTablePayload }) =>
            apiRequest<RawPriceTable>(`/engineering/price-tables/${id}`, {
                method: 'PATCH',
                body: payload,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: PRICE_TABLES_KEY });
        },
    });
}

/** Alterna o status lógico (`active`) via rota dedicada `PATCH /engineering/price-tables/:id/status`. */
export function useTogglePriceTableStatus() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, active }: { id: string; active: boolean }) =>
            apiRequest(`/engineering/price-tables/${id}/status`, {
                method: 'PATCH',
                body: { active },
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: PRICE_TABLES_KEY });
        },
    });
}

/** Exclusão física restrita a `engineering.delete` (`ADMIN`); falha com 409 se houver vínculos históricos. */
export function useDeletePriceTable() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (id: string) =>
            apiRequest(`/engineering/price-tables/${id}`, {
                method: 'DELETE',
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: PRICE_TABLES_KEY });
        },
    });
}