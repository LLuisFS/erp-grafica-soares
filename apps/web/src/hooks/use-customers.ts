'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/api-client';

export type CustomerPersonType = 'PF' | 'PJ';
export type BillingMode = 'AVISTA' | 'FATURADO_MENSAL' | string;

export interface CustomerAddressInput {
    addressType?: 'ENTREGA' | 'COBRANCA' | 'AMBOS';
    zipCode: string;
    street: string;
    number: string;
    complement?: string | null;
    neighborhood: string;
    city: string;
    state: string;
    defaultDeliveryFee?: string | number;
}

export interface CustomerPhoneInput {
    phoneE164: string;
    label?: string | null;
    isWhatsapp?: boolean;
}

export interface Customer {
    id: string;
    personType: CustomerPersonType;
    name: string;
    tradeName: string | null;
    documentCpfCnpj?: string | null;
    document?: string;
    stateRegistration?: string | null;
    whatsappPhone?: string;
    whatsapp?: string;
    email?: string | null;
    priceTableId?: string | null;
    priceTableName?: string | null;
    assignedUserId?: string | null;
    sellerId?: string | null;
    sellerName?: string | null;
    billingType?: BillingMode;
    billingMode?: BillingMode;
    notes?: string | null;
    active: boolean;
    deactivatedAt?: string | null;
    addresses?: CustomerAddressInput[];
    address?: CustomerAddressInput | null;
    phones?: CustomerPhoneInput[];
}

export interface PriceTableOption {
    id: string;
    name: string;
    multiplier?: number;
    active?: boolean;
}

export interface CreateCustomerPayload {
    personType: CustomerPersonType;
    name: string;
    tradeName?: string | null;
    documentCpfCnpj?: string | null;
    stateRegistration?: string | null;
    whatsappPhone: string;
    email?: string | null;
    priceTableId?: string;
    assignedUserId?: string | null;
    billingType?: 'AVISTA' | 'FATURADO_MENSAL';
    notes?: string | null;
    addresses?: CustomerAddressInput[];
    phones?: CustomerPhoneInput[];
}

export interface CreateCustomersResponse {
    data?: Customer;
    customer?: Customer;
    reactivated?: boolean;
    id?: string;
}

const CUSTOMERS_KEY = ['customers'] as const;

export function useCustomersList(params: { search?: string; includeInactive?: boolean }) {
    const { search = '', includeInactive = false } = params;

    return useQuery({
        queryKey: [...CUSTOMERS_KEY, { search, includeInactive }],
        queryFn: async () => {
            const qs = new URLSearchParams();
            if (includeInactive) {
                qs.set('includeInactive', 'true');
            }
            if (search.trim()) {
                qs.set('search', search.trim());
            }
            const queryString = qs.toString();
            const response = await apiRequest<Customer[] | { data: Customer[] }>(
                `/customers${queryString ? `?${queryString}` : ''}`,
            );
            const rawList = Array.isArray(response) ? response : response.data ?? [];
            return rawList.map((item) => ({
                ...item,
                document: item.document ?? item.documentCpfCnpj ?? '',
                whatsapp: item.whatsapp ?? item.whatsappPhone ?? '',
                billingMode: item.billingMode ?? item.billingType,
            }));
        },
    });
}

export function useActivePriceTables() {
    return useQuery({
        queryKey: ['engineering', 'price-tables', 'active'],
        queryFn: async () => {
            const response = await apiRequest<PriceTableOption[] | { data: PriceTableOption[] }>(
                '/engineering/price-tables',
            );
            const list = Array.isArray(response) ? response : response.data ?? [];
            return list.filter((item) => item.active !== false);
        },
    });
}

export function useCreateCustomer() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: CreateCustomerPayload) =>
            apiRequest<CreateCustomersResponse>('/customers', {
                method: 'POST',
                body: payload,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
        },
    });
}

export function useToggleCustomerStatus() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, active }: { id: string; active: boolean }) =>
            apiRequest(`/customers/${id}/status`, {
                method: 'PATCH',
                body: { active },
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
        }
    });
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/customers/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
    },
  });
}
