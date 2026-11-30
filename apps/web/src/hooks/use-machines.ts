'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/api-client';

export type MachineSector =
    | 'PRE_IMPRESSAO'
    | 'DIGITAL'
    | 'OFFSET'
    | 'COM_VISUAL'
    | 'ACABAMENTO'
    | string;

export type MachineBillingUnit = 'CLIQUE' | 'HORA' | 'M2' | string;

export interface Machine {
    id: string;
    name: string;
    sector: MachineSector;
    billingUnit: MachineBillingUnit;
    unitCost: number;
    setupCost: number;
    wasteSheets: number;
    gripperMarginMm: number;
    maxWidthMm: number;
    maxHeightMm: number;
    currentOdometer: number;
    active: boolean;
    deactivatedAt?: string | null;
}

interface RawMachine {
    id: string;
    name: string;
    sector?: string | null;
    type?: string | null;
    billingUnit?: string | null;
    costUnit?: string | null;
    unitCost?: number | string | null;
    costPerUnit?: number | string | null;
    setupCost?: number | string | null;
    wasteSheets?: number | string | null;
    setupWasteSheets?: number | string | null;
    gripperMarginMm?: number | string | null;
    pinzaMm?: number | string | null;
    maxWidthMm?: number | string | null;
    maxHeightMm?: number | string | null;
    currentOdometer?: number | string | null;
    odometer?: number | string | null;
    active?: boolean;
    deactivatedAt?: string | null;
}

export interface CreateMachinePayload {
    name: string;
    sector: MachineSector;
    billingUnit: MachineBillingUnit;
    unitCost: number;
    setupCost: number;
    setupWasteSheets: number;
    gripperMarginMm: number;
    maxWidthMm: number;
    maxHeightMm: number;
    currentOdometer?: number;
}

/** PATCH cadastral omite intencionalmente `active`, `deactivatedAt` e `currentOdometer`. */
export type UpdateMachinePayload = Omit<CreateMachinePayload, 'currentOdometer'>;

export interface UpdateMachineOdometerPayload {
    readingValue: number;
}

export const MACHINES_KEY = ['engineering', 'machines'] as const;

function toNumber(value: number | string | null | undefined, fallback = 0): number {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string') {
        const parsed = Number(value.replace(',', '.'));
        if (Number.isFinite(parsed)) return parsed;
    }
    return fallback;
}

function normalizeMachine(item: RawMachine): Machine {
    return {
        id: item.id,
        name: item.name,
        sector: item.sector ?? item.type ?? 'DIGITAL',
        billingUnit: item.billingUnit ?? item.costUnit ?? 'CLIQUE',
        unitCost: toNumber(item.unitCost ?? item.costPerUnit, 0),
        setupCost: toNumber(item.setupCost, 0),
        wasteSheets: toNumber(item.wasteSheets ?? item.setupWasteSheets, 0),
        gripperMarginMm: toNumber(item.gripperMarginMm ?? item.pinzaMm, 0),
        maxWidthMm: toNumber(item.maxWidthMm, 0),
        maxHeightMm: toNumber(item.maxHeightMm, 0),
        currentOdometer: toNumber(item.currentOdometer ?? item.odometer, 0),
        active: item.active !== false,
        deactivatedAt: item.deactivatedAt ?? null,
    };
}

export function useMachinesList(params: {
    search?: string;
    includeInactive?: boolean;
}) {
    const { search = '', includeInactive = false } = params;

    return useQuery({
        queryKey: [...MACHINES_KEY, { search, includeInactive }],
        queryFn: async () => {
            const qs = new URLSearchParams();
            if (includeInactive) {
                qs.set('includeInactive', 'true');
            }
            if (search.trim()) {
                qs.set('search', search.trim());
            }
            const queryString = qs.toString();
            const response = await apiRequest<RawMachine[] | { data: RawMachine[] }>(
                `/engineering/machines${queryString ? `?${queryString}` : ''}`,
            );
            const rawList = Array.isArray(response) ? response : response.data ?? [];
            return rawList.map(normalizeMachine);
        },
    });
}

export function useCreateMachine() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: CreateMachinePayload) =>
            apiRequest<RawMachine>('/engineering/machines', {
                method: 'POST',
                body: payload,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: MACHINES_KEY });
        },
    });
}

export function useUpdateMachine() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, payload }: { id: string; payload: UpdateMachinePayload }) =>
            apiRequest<RawMachine>(`/engineering/machines/${id}`, {
                method: 'PATCH',
                body: payload,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: MACHINES_KEY });
        },
    });
}

export function useUpdateMachineOdometer() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            id,
            payload,
        }: {
            id: string;
            payload: UpdateMachineOdometerPayload;
        }) =>
            apiRequest<RawMachine>(`/engineering/machines/${id}/meter`, {
                method: 'PATCH',
                body: payload,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: MACHINES_KEY });
        },
    });
}

export function useToggleMachineStatus() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, active }: { id: string; active: boolean }) =>
            apiRequest(`/engineering/machines/${id}/status`, {
                method: 'PATCH',
                body: { active },
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: MACHINES_KEY });
        },
    });
}

export function useDeleteMachine() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (id: string) =>
            apiRequest(`/engineering/machines/${id}`, {
                method: 'DELETE',
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: MACHINES_KEY });
        },
    });
}