'use client';

import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { PriceTableDrawer } from '../../../../components/engineering/price-table-drawer';
import { ListToolbar } from '../../../../components/shared/list-toolbar';
import { RowActionsMenu } from '../../../../components/shared/row-actions-menu';
import { StatusBadge } from '../../../../components/shared/status-badge';
import { useAuth } from '../../../../hooks/use-auth';
import {
    calculateBase100Preview,
    useDeletePriceTable,
    usePriceTablesList,
    useTogglePriceTableStatus,
    type PriceTable,
} from '../../../../hooks/use-price-tables';

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
});

/**
 * Tela de listagem e gestão de tabelas de preço (`/engenharia/tabelas-preco`).
 * Aplica controle RBAC (`engineering.manage` / `engineering.delete`) e filtro de soft deactivation (`?includeInactive=true`).
 */
export default function TabelasPrecoPage() {
    const { user, hasPermission } = useAuth();

    const [search, setSearch] = useState('');
    const [includeInactive, setIncludeInactive] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editingTable, setEditingTable] = useState<PriceTable | null>(null);

    const {
        data: priceTables = [],
        isLoading,
        isError,
        error,
    } = usePriceTablesList({ search, includeInactive });

    const toggleStatus = useTogglePriceTableStatus();
    const deletePriceTable = useDeletePriceTable();

    const canManageEngineering =
        user?.role === 'ADMIN' ||
        hasPermission('system.all') ||
        hasPermission('engineering.manage');

    const canHardDelete =
        user?.role === 'ADMIN' ||
        hasPermission('system.all') ||
        hasPermission('engineering.delete');

    const filteredTables = useMemo(() => {
        const term = search.trim().toLowerCase();
        return priceTables.filter((table) => {
            if (!includeInactive && !table.active) return false;
            if (!term) return true;
            return (
                table.name.toLowerCase().includes(term) ||
                (table.description && table.description.toLowerCase().includes(term))
            );
        });
    }, [priceTables, includeInactive, search]);

    const handleOpenCreate = () => {
        setEditingTable(null);
        setDrawerOpen(true);
    };

    const handleOpenEdit = (table: PriceTable) => {
        setEditingTable(table);
        setDrawerOpen(true);
    };

    return (
        <div className="space-y-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
                        Tabelas de Preço
                    </h1>
                    <p className="text-sm text-neutral-500">
                        Multiplicadores comerciais aplicados sobre o motor de precificação (`price_tables`).
                    </p>
                </div>

                {canManageEngineering && (
                    <Button
                        type="button"
                        onClick={handleOpenCreate}
                        className="bg-[#EC268F] font-semibold text-white hover:bg-[#d41e7e]"
                    >
                        <Plus className="mr-1.5 h-4 w-4" />
                        Nova Tabela de Preço
                    </Button>
                )}
            </div>

            <ListToolbar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Buscar por nome da tabela..."
                includeInactive={includeInactive}
                onIncludeInactiveChange={setIncludeInactive}
                totalCount={filteredTables.length}
            />

            <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
                <Table>
                    <TableHeader className="bg-neutral-50">
                        <TableRow>
                            <TableHead>Nome</TableHead>
                            <TableHead>Multiplicador</TableHead>
                            <TableHead>Desconto Padrão</TableHead>
                            <TableHead>Base R$ 100,00</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Ações</TableHead>
                        </TableRow>
                    </TableHeader>

                    <TableBody>
                        {isLoading ? (
                            <TableRow>
                                <TableCell colSpan={6} className="py-8 text-center text-sm text-neutral-500">
                                    Carregando tabelas de preço...
                                </TableCell>
                            </TableRow>
                        ) : isError ? (
                            <TableRow>
                                <TableCell colSpan={6} className="py-8 text-center text-sm text-red-600">
                                    {error instanceof Error
                                        ? error.message
                                        : 'Erro ao carregar tabelas de preço.'}
                                </TableCell>
                            </TableRow>
                        ) : filteredTables.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="py-8 text-center text-sm text-neutral-500">
                                    Nenhuma tabela de preço encontrada com os filtros atuais.
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredTables.map((table) => {
                                const base100 = calculateBase100Preview(
                                    table.multiplier,
                                    table.defaultDiscountPercent,
                                );

                                return (
                                    <TableRow
                                        key={table.id}
                                        className={!table.active ? 'bg-neutral-50/80 text-neutral-500' : undefined}
                                    >
                                        <TableCell>
                                            <div className="font-semibold text-neutral-900">{table.name}</div>
                                            {table.description && (
                                                <div className="text-xs text-neutral-500">{table.description}</div>
                                            )}
                                        </TableCell>

                                        <TableCell className="font-mono text-sm font-semibold text-[#EC268F]">
                                            {table.multiplier.toFixed(2)}x
                                        </TableCell>

                                        <TableCell className="font-mono text-sm text-neutral-700">
                                            {table.defaultDiscountPercent}%
                                        </TableCell>

                                        <TableCell className="font-mono text-sm text-neutral-700">
                                            {currencyFormatter.format(base100)}
                                        </TableCell>

                                        <TableCell>
                                            <StatusBadge
                                                active={table.active}
                                                deactivatedAt={table.deactivatedAt}
                                            />
                                        </TableCell>

                                        <TableCell className="text-right">
                                            <RowActionsMenu
                                                entityLabel="tabela de preço"
                                                itemName={table.name}
                                                active={table.active}
                                                canManage={canManageEngineering}
                                                canHardDelete={canHardDelete}
                                                onEdit={() => handleOpenEdit(table)}
                                                onToggleStatus={async (nextActive) => {
                                                    await toggleStatus.mutateAsync({
                                                        id: table.id,
                                                        active: nextActive,
                                                    });
                                                }}
                                                onHardDelete={
                                                    canHardDelete
                                                        ? async () => {
                                                            await deletePriceTable.mutateAsync(table.id);
                                                        }
                                                        : undefined
                                                }
                                            />
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>

            <PriceTableDrawer
                open={drawerOpen}
                onOpenChange={setDrawerOpen}
                editingTable={editingTable}
            />
        </div>
    );
}