'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/api-client';

export type CustomerPersonType = 'PF' | 'PJ';
export type BillingMode = 'AVISTA' | 'FATURADO_MENSAL' | string;

/** Endereço fiscal ou de entrega vinculado a `customer_addresses`. */
export interface CustomerAddressInput {
    id?: string;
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

/** Telefone adicional E.164 vinculado a `customer_phones`. */
export interface CustomerPhoneInput {
    id?: string;
    phoneE164: string;
    label?: string | null;
    isWhatsapp?: boolean;
}

/** Representação normalizada de `customers` para a UI do CRM. */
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
    priceTable?: { id: string; name: string } | null;
    assignedUserId?: string | null;
    assignedUser?: { id: string; name: string; email: string } | null;
    sellerId?: string | null;
    sellerName?: string | null;
    billingType?: BillingMode;
    billingMode?: BillingMode;
    creditLimit?: string | number | null;
    notes?: string | null;
    active: boolean;
    deactivatedAt?: string | null;
    createdAt?: string;
    updatedAt?: string | null;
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

/** Payload de criação de cliente (`createCustomerSchema` em `@soares/shared`). */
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

/** Payload de edição cadastral (`updateCustomerSchema`); omite `active` e `deactivatedAt`. */
export interface UpdateCustomerPayload {
    priceTableId?: string;
    assignedUserId?: string | null;
    personType?: CustomerPersonType;
    name?: string;
    tradeName?: string | null;
    documentCpfCnpj?: string | null;
    stateRegistration?: string | null;
    email?: string | null;
    whatsappPhone?: string;
    billingType?: 'AVISTA' | 'FATURADO_MENSAL';
    creditLimit?: string | number;
    notes?: string | null;
}

const CUSTOMERS_KEY = ['customers'] as const;

function normalizeCustomer(item: Customer): Customer {
    return {
        ...item,
        document: item.document ?? item.documentCpfCnpj ?? '',
        whatsapp: item.whatsapp ?? item.whatsappPhone ?? '',
        billingMode: item.billingMode ?? item.billingType,
        priceTableName: item.priceTableName ?? item.priceTable?.name ?? null,
        sellerName: item.sellerName ?? item.assignedUser?.name ?? null,
    };
}

/** Lista clientes com busca e filtro de inativos (`GET /customers`). */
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
            return rawList.map(normalizeCustomer);
        },
    });
}

/** Carrega a ficha completa do cliente com tabela de preço, telefones e endereços (`GET /customers/:id`). */
export function useCustomerDetail(id: string) {
    return useQuery({
        queryKey: [...CUSTOMERS_KEY, id],
        enabled: Boolean(id),
        queryFn: async () => {
            const response = await apiRequest<Customer>(`/customers/${id}`);
            return normalizeCustomer(response);
        },
    });
}

/** Lista tabelas de preço ativas para seletores comerciais (`GET /engineering/price-tables`). */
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

/** Cria ou reativa cliente por CPF/CNPJ (`POST /customers`). */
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

/** Alterna o status lógico (`active`) via rota dedicada `PATCH /customers/:id/status`. */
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

/** Exclusão física restrita a `crm.delete` (`ADMIN`); retorna 409 se houver histórico. */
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

/** Atualiza dados cadastrais e fiscais (`PATCH /customers/:id`). */
export function useUpdateCustomer(customerId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: UpdateCustomerPayload) =>
            apiRequest<Customer>(`/customers/${customerId}`, {
                method: 'PATCH',
                body: payload,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
        },
    });
}

/** Vincula novo telefone secundário E.164 (`POST /customers/:id/phones`). */
export function useAddCustomerPhone(customerId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: Omit<CustomerPhoneInput, 'id'>) =>
            apiRequest(`/customers/${customerId}/phones`, {
                method: 'POST',
                body: payload,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
        },
    });
}

/** Remove telefone secundário do cliente (`DELETE /customers/:id/phones/:phoneId`). */
export function useRemoveCustomerPhone(customerId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (phoneId: string) =>
            apiRequest(`/customers/${customerId}/phones/${phoneId}`, {
                method: 'DELETE',
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
        },
    });
}

/** Adiciona endereço fiscal/entrega (`POST /customers/:id/addresses`). */
export function useAddCustomerAddress(customerId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: Omit<CustomerAddressInput, 'id'>) =>
            apiRequest(`/customers/${customerId}/addresses`, {
                method: 'POST',
                body: payload,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
        },
    });
}

/** Atualiza endereço existente (`PATCH /customers/:id/addresses/:addressId`). */
export function useUpdateCustomerAddress(customerId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
            addressId,
            payload,
        }: {
            addressId: string;
            payload: Partial<Omit<CustomerAddressInput, 'id'>>;
        }) =>
            apiRequest(`/customers/${customerId}/addresses/${addressId}`, {
                method: 'PATCH',
                body: payload,
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
        },
    });
}

/** Remove endereço do cliente (`DELETE /customers/:id/addresses/:addressId`). */
export function useRemoveCustomerAddress(customerId: string) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (addressId: string) =>
            apiRequest(`/customers/${customerId}/addresses/${addressId}`, {
                method: 'DELETE',
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
        },
    });
}
