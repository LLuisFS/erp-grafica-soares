'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/api-client';

export type MaterialCategory =
    | 'PAPEL'
    | 'LONA_VINIL'
    | 'CHAPA_RIGIDA'
    | 'TINTA_INSUMO'
    | 'EMBALAGEM'
    | string;

export type ConsumptionUnit = 'FOLHA' | 'M2' | 'UNIDADE' | 'METRO' | 'ML' | string;

export interface Material {
    id: string;
    sku: string;
    name: string;
    category: MaterialCategory;
    widthMm?: number | null;
    heightMm?: number | null;
    grammageGsm?: number | null;
    purchaseUnit: string;
    consumptionUnit: ConsumptionUnit;
    purchasePrice: number;
    conversionFactor: number;
    unitCost: number;
    stockQty: number;
    minStockQty: number;
    active: boolean;
    deactivatedAt?: string | null;
}

interface RawMaterial {
    id: string;
    sku?: string | null;
    code?: string | null;
    name: string;
    category?: string | null;
    widthMm?: number | string | null;
    heightMm?: number | string | null;
    grammageGsm?: number | string | null;
    grammage?: number | string | null;
    purchaseUnit?: string | null;
    consumptionUnit?: string | null;
    unit?: string | null;
    purchasePrice?: number | string | null;
    conversionFactor?: number | string | null;
    unitCost?: number | string | null;
    stockQty?: number | string | null;
    currentStock?: number | string | null;
    minStockQty?: number | string | null;
    minStock?: number | string | null;
    active?: boolean;
    deactivatedAt?: string | null;
}

export interface CreateMaterialPayload {
    sku: string;
    name: string;
    category: MaterialCategory;
    widthMm?: number | null;
    heightMm?: number | null;
    grammageGsm?: number | null;
    purchaseUnit: string;
    consumptionUnit: ConsumptionUnit;
    purchasePrice: number;
    conversionFactor: number;
    stockQty?: number;
    minStockQty: number;
}

/** PATCH cadastral omite intencionalmente `active`, `deactivatedAt` e `stockQty`. */
export type UpdateMaterialPayload = Omit<CreateMaterialPayload, 'stockQty'>;

export interface AdjustMaterialStockPayload {
    qtyDelta: number;
    reason: string;
}

export const MATERIALS_KEY = ['engineering', 'materials'] as const;

function toNumber(value: number | string | null | undefined, fallback = 0): number {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string') {
        const parsed = Number(value.replace(',', '.'));
        if (Number.isFinite(parsed)) return parsed;
    }
    return fallback;
}

function toOptionalNumber(value: number | string | null | undefined): number | null {
    if (value === null || value === undefined || value === '') return null;
    const parsed = toNumber(value, Number.NaN);
    return Number.isFinite(parsed) ? parsed : null;
}

export function calculateMaterialUnitCost(
    purchasePrice: number,
    conversionFactor: number,
): number {
    if (!Number.isFinite(purchasePrice) || !Number.isFinite(conversionFactor) || conversionFactor <= 0) {
        return 0;
    }
    return purchasePrice / conversionFactor;
}

function normalizeMaterial(item: RawMaterial): Material {
    const purchasePrice = toNumber(item.purchasePrice, 0);
    const conversionFactor = Math.max(0.0001, toNumber(item.conversionFactor, 1));
    const rawUnitCost = toOptionalNumber(item.unitCost);

    return {
        id: item.id,
        sku: item.sku ?? item.code ?? 'SEM-SKU',
        name: item.name,
        category: item.category ?? 'PAPEL',
        widthMm: toOptionalNumber(item.widthMm),
        heightMm: toOptionalNumber(item.heightMm),
        grammageGsm: toOptionalNumber(item.grammageGsm ?? item.grammage),
        purchaseUnit: item.purchaseUnit ?? 'PACOTE',
        consumptionUnit: item.consumptionUnit ?? item.unit ?? 'FOLHA',
        purchasePrice,
        conversionFactor,
        unitCost:
            rawUnitCost !== null
                ? rawUnitCost
                : calculateMaterialUnitCost(purchasePrice, conversionFactor),
        stockQty: toNumber(item.stockQty ?? item.currentStock, 0),
        minStockQty: toNumber(item.minStockQty ?? item.minStock, 0),
        active: item.active !== false,
        deactivatedAt: item.deactivatedAt ?? null,
    };
}

export function useMaterialsList(params: {
    search?: string;
    includeInactive?: boolean;
    category?: string;
    lowStockOnly?: boolean;
}) {
    const {
        search = '',
        includeInactive = false,
        category = '',
        lowStockOnly = false,
    } = params;

    return useQuery({
        queryKey: [...MATERIALS_KEY, { search, includeInactive, category, lowStockOnly }],
        queryFn: async () => {
            const qs = new URLSearchParams();
            if (includeInactive) qs.set('includeInactive', 'true');
            if (search.trim()) qs.set('search', search.trim());
            if (category) qs.set('category', category);
            if (lowStockOnly) qs.set('lowStock', 'true');

            const queryString = qs.toString();
            const response = await apiRequest<RawMaterial[] | { data: RawMaterial[] }>(
                `/engineering/materials${queryString ? `?${queryString}` : ''}`,
            );
            const rawList = Array.isArray(response) ? response : response.data ?? [];
            return rawList.map(normalizeMaterial);
        },
    });
}

export function useCreateMaterial() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: CreateMaterialPayload) =>
            apiRequest<RawMaterial>('/engineering/materials', {
                method: 'POST',
                body: payload,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: MATERIALS_KEY });
        },
    });
}

export function useUpdateMaterial() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, payload }: { id: string; payload: UpdateMaterialPayload }) =>
            apiRequest<RawMaterial>(`/engineering/materials/${id}`, {
                method: 'PATCH',
                body: payload,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: MATERIALS_KEY });
        },
    });
}

export function useAdjustMaterialStock() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: AdjustMaterialStockPayload;
        }) =>
            apiRequest<RawMaterial>(`/engineering/materials/${id}/stock-adjustment`, {
                method: 'POST',
                body: payload,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: MATERIALS_KEY });
        },
    });
}

export function useToggleMaterialStatus() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, active }: { id: string; active: boolean }) =>
            apiRequest(`/engineering/materials/${id}/status`, {
                method: 'PATCH',
                body: { active },
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: MATERIALS_KEY });
        },
    });
}

export function useDeleteMaterial() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (id: string) =>
            apiRequest(`/engineering/materials/${id}`, {
                method: 'DELETE',
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: MATERIALS_KEY });
        },
    });
}