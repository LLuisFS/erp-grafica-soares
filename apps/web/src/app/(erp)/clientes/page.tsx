'use client';

import React, { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { ListToolbar } from '../../../components/shared/list-toolbar';
import { RowActionsMenu } from '../../../components/shared/row-actions-menu';
import { StatusBadge } from '../../../components/shared/status-badge';
import { useAuth } from '../../../hooks/use-auth';
import {
    useCustomersList,
    useDeleteCustomer,
    useToggleCustomerStatus,
} from '../../../hooks/use-customers';
import { formatCpfCnpj, formatPhoneInput } from '../../../lib/formatters';

/**
 * Listagem de clientes (`/clientes`) com busca por nome/documento/WhatsApp, toggle de inativos (`RN-Soft-Deactivation`)
 * e ações por linha protegidas por `crm.manage` e `crm.delete`.
 */
export default function ClientesPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { user, hasPermission } = useAuth();

    const [search, setSearch] = useState(searchParams.get('search') || '');
    const [includeInactive, setIncludeInactive] = useState(false);

    const { data: customers = [], isLoading, isError, error } = useCustomersList({
        search,
        includeInactive,
    });

    const toggleStatus = useToggleCustomerStatus();
    const deleteCustomer = useDeleteCustomer();

    const canManageCustomers =
        user?.role === 'ADMIN' ||
        user?.role === 'GERENTE' ||
        user?.role === 'ATENDENTE' ||
        hasPermission('crm.manage' as never);

    const canHardDelete =
        user?.role === 'ADMIN' || hasPermission('crm.delete' as never);

    const filteredCustomers = useMemo(() => {
        const term = search.trim().toLowerCase();
        return customers.filter((customer) => {
            if (!includeInactive && !customer.active) return false;
            if (!term) return true;

            const digitsTerm = term.replace(/\D/g, '');
            const docDigits = (customer.document || '').replace(/\D/g, '');
            const phoneDigits = (customer.whatsapp || '').replace(/\D/g, '');

            return (
                customer.name.toLowerCase().includes(term) ||
                (customer.tradeName && customer.tradeName.toLowerCase().includes(term)) ||
                (digitsTerm.length > 0 &&
                    (docDigits.includes(digitsTerm) || phoneDigits.includes(digitsTerm)))
            );
        });
    }, [customers, includeInactive, search]);

    return (
        <div className="space-y-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
                        Clientes
                    </h1>
                    <p className="text-sm text-neutral-500">
                        Cadastro comercial, dados fiscais e soft-status (GET /customers, PATCH /customers/:id/status).
                    </p>
                </div>

                {canManageCustomers && (
                    <Button
                        type="button"
                        onClick={() => router.push('/clientes/novo')}
                        className="bg-[#EC268F] font-semibold text-white hover:bg-[#d41e7e]"
                    >
                        <Plus className="mr-1.5 h-4 w-4" />
                        Novo Cliente
                    </Button>
                )}
            </div>

            <ListToolbar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Buscar por nome, razão social, CPF/CNPJ ou WhatsApp..."
                includeInactive={includeInactive}
                onIncludeInactiveChange={setIncludeInactive}
                totalCount={filteredCustomers.length}
            />

            <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
                <Table>
                    <TableHeader className="bg-neutral-50">
                        <TableRow>
                            <TableHead>Nome / Razão Social</TableHead>
                            <TableHead>Tipo</TableHead>
                            <TableHead>CPF / CNPJ</TableHead>
                            <TableHead>WhatsApp</TableHead>
                            <TableHead>Tabela de Preço</TableHead>
                            <TableHead>Faturamento</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Ações</TableHead>
                        </TableRow>
                    </TableHeader>

                    <TableBody>
                        {isLoading ? (
                            <TableRow>
                                <TableCell colSpan={8} className="py-8 text-center text-sm text-neutral-500">
                                    Carregando clientes...
                                </TableCell>
                            </TableRow>
                        ) : isError ? (
                            <TableRow>
                                <TableCell colSpan={8} className="py-8 text-center text-sm text-red-600">
                                    {error instanceof Error ? error.message : 'Erro ao carregar clientes.'}
                                </TableCell>
                            </TableRow>
                        ) : filteredCustomers.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={8} className="py-8 text-center text-sm text-neutral-500">
                                    Nenhum cliente encontrado com os filtros atuais.
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredCustomers.map((customer) => (
                                <TableRow
                                    key={customer.id}
                                    className={!customer.active ? 'bg-neutral-50/80 text-neutral-500' : undefined}
                                >
                                    <TableCell>
                                        <div className="font-semibold text-neutral-900">{customer.name}</div>
                                        {customer.tradeName && (
                                            <div className="text-xs text-neutral-500">{customer.tradeName}</div>
                                        )}
                                    </TableCell>

                                    <TableCell>
                                        <Badge variant="secondary" className="font-mono text-xs">
                                            {customer.personType}
                                        </Badge>
                                    </TableCell>

                                    <TableCell className="font-mono text-xs">
                                        {customer.document ? formatCpfCnpj(customer.document, customer.personType) : '—'}
                                    </TableCell>
                                    <TableCell className="text-sm">
                                        {customer.whatsapp ? formatPhoneInput(customer.whatsapp, true) : '—'}
                                    </TableCell>
                                    <TableCell className="text-sm">
                                        {customer.priceTableName || 'Balcão / Padrão'}
                                    </TableCell>

                                    <TableCell>
                                        <Badge variant="outline" className="text-xs">
                                            {customer.billingMode || 'À Vista'}
                                        </Badge>
                                    </TableCell>

                                    <TableCell>
                                        <StatusBadge
                                            active={customer.active}
                                            deactivatedAt={customer.deactivatedAt}
                                        />
                                    </TableCell>

                                    <TableCell className="text-right">
                                        <RowActionsMenu
                                            entityLabel="cliente"
                                            itemName={customer.name}
                                            active={customer.active}
                                            canManage={canManageCustomers}
                                            canHardDelete={canHardDelete}
                                            onEdit={() => router.push(`/clientes/${customer.id}`)}
                                            onToggleStatus={async (nextActive) => {
                                                await toggleStatus.mutateAsync({
                                                    id: customer.id,
                                                    active: nextActive,
                                                });
                                            }}
                                            onHardDelete={
                                                canHardDelete
                                                    ? async () => {
                                                        await deleteCustomer.mutateAsync(customer.id);
                                                    }
                                                    : undefined
                                            }
                                        />
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}