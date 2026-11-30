'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/api-client';

export type FinishingCalculationBasis =
    | 'POR_UNIDADE'
    | 'POR_FOLHA'
    | 'POR_M2'
    | 'FIXO_SETUP'
    | string;

export interface FinishingService {
    id: string;
    name: string;
    calculationBasis: FinishingCalculationBasis;
    machineId?: string | null;
    machineName?: string | null;
    setupCost: number;
    unitCost: number;
    isOutsourced: boolean;
    supplierName?: string | null;
    active: boolean;
    deactivatedAt?: string | null;
}

interface RawFinishingService {
    id: string;
    name: string;
    calcBasis?: string | null;
    calculationBasis?: string | null;
    billingUnit?: string | null;
    pricingType?: string | null;
    machineId?: string | null;
    machineName?: string | null;
    machine?: { id?: string; name?: string | null } | null;
    setupCost?: number | string | null;
    unitCost?: number | string | null;
    costPerUnit?: number | string | null;
    isOutsourced?: boolean | null;
    outsourced?: boolean | null;
    defaultSupplierId?: string | null;
    supplierName?: string | null;
    vendorName?: string | null;
    active?: boolean;
    deactivatedAt?: string | null;
}

/** POST e PATCH cadastrais omitem intencionalmente `active` e `deactivatedAt` (contrato estrito `@soares/shared`). */
export interface SaveFinishingServicePayload {
    name: string;
    calcBasis: FinishingCalculationBasis;
    machineId?: string | null;
    setupCost: number;
    unitCost: number;
    isOutsourced: boolean;
    defaultSupplierId?: string | null;
}

export const FINISHING_SERVICES_KEY = ['engineering', 'finishing-services'] as const;

function toNumber(value: number | string | null | undefined, fallback = 0): number {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string') {
        const parsed = Number(value.replace(',', '.'));
        if (Number.isFinite(parsed)) return parsed;
    }
    return fallback;
}

function normalizeBasis(raw: string | null | undefined): FinishingCalculationBasis {
    if (!raw) return 'POR_FOLHA';
    const upper = raw.toUpperCase();
    if (upper === 'PER_SHEET' || upper === 'FOLHA') return 'POR_FOLHA';
    if (upper === 'FIXED' || upper === 'SETUP' || upper === 'FIXO') return 'FIXO_SETUP';
    if (upper === 'PER_UNIT' || upper === 'UNIDADE') return 'POR_UNIDADE';
    if (upper === 'PER_M2' || upper === 'M2') return 'POR_M2';
    return upper;
}

function normalizeFinishingService(item: RawFinishingService): FinishingService {
    return {
        id: item.id,
        name: item.name,
        calculationBasis: normalizeBasis(
            item.calcBasis ?? item.calculationBasis ?? item.billingUnit ?? item.pricingType,
        ),
        machineId: item.machineId ?? item.machine?.id ?? null,
        machineName: item.machineName ?? item.machine?.name ?? null,
        setupCost: toNumber(item.setupCost, 0),
        unitCost: toNumber(item.unitCost ?? item.costPerUnit, 0),
        isOutsourced: Boolean(item.isOutsourced ?? item.outsourced ?? false),
        supplierName: item.supplierName ?? item.vendorName ?? null,
        active: item.active !== false,
        deactivatedAt: item.deactivatedAt ?? null,
    };
}

export function useFinishingServicesList(params: {
    search?: string;
    includeInactive?: boolean;
}) {
    const { search = '', includeInactive = false } = params;

    return useQuery({
        queryKey: [...FINISHING_SERVICES_KEY, { search, includeInactive }],
        queryFn: async () => {
            const qs = new URLSearchParams();
            if (includeInactive) qs.set('includeInactive', 'true');
            if (search.trim()) qs.set('search', search.trim());

            const queryString = qs.toString();
            const response = await apiRequest<
                RawFinishingService[] | { data: RawFinishingService[] }
            >(`/engineering/finishing-services${queryString ? `?${queryString}` : ''}`);
            const rawList = Array.isArray(response) ? response : response.data ?? [];
            return rawList.map(normalizeFinishingService);
        },
    });
}

export function useCreateFinishingService() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: SaveFinishingServicePayload) =>
            apiRequest<RawFinishingService>('/engineering/finishing-services', {
                method: 'POST',
                body: payload,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: FINISHING_SERVICES_KEY });
        },
    });
}

export function useUpdateFinishingService() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: SaveFinishingServicePayload;
        }) =>
            apiRequest<RawFinishingService>(`/engineering/finishing-services/${id}`, {
                method: 'PATCH',
                body: payload,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: FINISHING_SERVICES_KEY });
        },
    });
}

export function useToggleFinishingServiceStatus() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, active }: { id: string; active: boolean }) =>
            apiRequest(`/engineering/finishing-services/${id}/status`, {
                method: 'PATCH',
                body: { active },
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: FINISHING_SERVICES_KEY });
        },
    });
}

export function useDeleteFinishingService() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (id: string) =>
            apiRequest(`/engineering/finishing-services/${id}`, {
                method: 'DELETE',
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: FINISHING_SERVICES_KEY });
        },
    });
}