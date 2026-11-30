'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Package, Plus } from 'lucide-react';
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
import { MaterialDrawer } from '../../../../components/engineering/material-drawer';
import { MaterialStockModal } from '../../../../components/engineering/material-stock-modal';
import { ListToolbar } from '../../../../components/shared/list-toolbar';
import { RowActionsMenu } from '../../../../components/shared/row-actions-menu';
import { StatusBadge } from '../../../../components/shared/status-badge';
import { useAuth } from '../../../../hooks/use-auth';
import {
    useDeleteMaterial,
    useMaterialsList,
    useToggleMaterialStatus,
    type Material,
} from '../../../../hooks/use-materials';

const unitCostFormatter = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
});

const numberFormatter = new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: 2,
});

const CATEGORY_LABELS: Record<string, string> = {
    PAPEL: 'Papel / Cartão',
    LONA_VINIL: 'Lona / Vinil',
    CHAPA_RIGIDA: 'Chapa Rígida',
    TINTA_INSUMO: 'Tinta / Insumo',
    EMBALAGEM: 'Embalagem',
};

function formatSpec(material: Material): string {
    const parts: string[] = [];
    if (material.widthMm && material.heightMm) {
        parts.push(`${material.widthMm}×${material.heightMm}mm`);
    }
    if (material.grammageGsm) {
        parts.push(`${material.grammageGsm}g/m²`);
    }
    return parts.length > 0 ? parts.join(' • ') : '—';
}

export default function MateriaisPage() {
    const { user, hasPermission } = useAuth();

    const [search, setSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [lowStockOnly, setLowStockOnly] = useState(false);
    const [includeInactive, setIncludeInactive] = useState(false);

    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);
    const [stockMaterial, setStockMaterial] = useState<Material | null>(null);

    const {
        data: materials = [],
        isLoading,
        isError,
        error,
    } = useMaterialsList({
        search,
        includeInactive,
        category: categoryFilter,
        lowStockOnly,
    });

    const toggleStatus = useToggleMaterialStatus();
    const deleteMaterial = useDeleteMaterial();

    const canManageEngineering =
        user?.role === 'ADMIN' ||
        hasPermission('system.all') ||
        hasPermission('engineering.manage');

    const canHardDelete =
        user?.role === 'ADMIN' ||
        hasPermission('system.all') ||
        hasPermission('engineering.delete');

    const filteredMaterials = useMemo(() => {
        const term = search.trim().toLowerCase();
        return materials.filter((material) => {
            if (!includeInactive && !material.active) return false;
            if (categoryFilter && material.category !== categoryFilter) return false;
            if (lowStockOnly && material.stockQty > material.minStockQty) return false;
            if (!term) return true;

            return (
                material.name.toLowerCase().includes(term) ||
                material.sku.toLowerCase().includes(term)
            );
        });
    }, [materials, includeInactive, categoryFilter, lowStockOnly, search]);

    const handleOpenCreate = () => {
        setEditingMaterial(null);
        setDrawerOpen(true);
    };

    const handleOpenEdit = (material: Material) => {
        setEditingMaterial(material);
        setDrawerOpen(true);
    };

    return (
        <div className="space-y-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
                        Materiais e Insumos
                    </h1>
                    <p className="text-sm text-neutral-500">
                        Substratos, fator de conversão compra/consumo e controle de estoque (`materials`).
                    </p>
                </div>

                {canManageEngineering && (
                    <Button
                        type="button"
                        onClick={handleOpenCreate}
                        className="bg-[#EC268F] font-semibold text-white hover:bg-[#d41e7e]"
                    >
                        <Plus className="mr-1.5 h-4 w-4" />
                        Novo Material
                    </Button>
                )}
            </div>

            <ListToolbar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Buscar por SKU ou nome..."
                includeInactive={includeInactive}
                onIncludeInactiveChange={setIncludeInactive}
                totalCount={filteredMaterials.length}
                extraFilters={
                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            aria-label="Filtrar por categoria"
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                            className="h-9 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-700 focus:border-[#EC268F] focus:outline-none"
                        >
                            <option value="">Todas categorias</option>
                            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                                <option key={key} value={key}>
                                    {label}
                                </option>
                            ))}
                        </select>

                        <button
                            type="button"
                            onClick={() => setLowStockOnly((prev) => !prev)}
                            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition ${lowStockOnly
                                    ? 'border-amber-400 bg-amber-50 text-amber-800'
                                    : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
                                }`}
                        >
                            <AlertTriangle
                                className={`h-3.5 w-3.5 ${lowStockOnly ? 'text-amber-600' : 'text-amber-500'
                                    }`}
                            />
                            Estoque Baixo
                        </button>
                    </div>
                }
            />

            <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
                <Table>
                    <TableHeader className="bg-neutral-50">
                        <TableRow>
                            <TableHead>SKU / Nome</TableHead>
                            <TableHead>Categoria</TableHead>
                            <TableHead>Formato / Gramatura</TableHead>
                            <TableHead>Custo Unitário</TableHead>
                            <TableHead>Estoque vs. Mínimo</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Ações</TableHead>
                        </TableRow>
                    </TableHeader>

                    <TableBody>
                        {isLoading ? (
                            <TableRow>
                                <TableCell colSpan={7} className="py-8 text-center text-sm text-neutral-500">
                                    Carregando materiais...
                                </TableCell>
                            </TableRow>
                        ) : isError ? (
                            <TableRow>
                                <TableCell colSpan={7} className="py-8 text-center text-sm text-red-600">
                                    {error instanceof Error
                                        ? error.message
                                        : 'Erro ao carregar materiais.'}
                                </TableCell>
                            </TableRow>
                        ) : filteredMaterials.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={7} className="py-8 text-center text-sm text-neutral-500">
                                    Nenhum material encontrado com os filtros atuais.
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredMaterials.map((material) => {
                                const isLowStock = material.stockQty <= material.minStockQty;

                                return (
                                    <TableRow
                                        key={material.id}
                                        className={!material.active ? 'bg-neutral-50/80 text-neutral-500' : undefined}
                                    >
                                        <TableCell>
                                            <div className="font-semibold text-neutral-900">
                                                {material.name}
                                            </div>
                                            <div className="font-mono text-xs text-neutral-500">
                                                {material.sku}
                                            </div>
                                        </TableCell>

                                        <TableCell>
                                            <Badge
                                                variant="secondary"
                                                className="bg-neutral-100 text-xs font-medium text-neutral-700"
                                            >
                                                {CATEGORY_LABELS[material.category] ?? material.category}
                                            </Badge>
                                        </TableCell>

                                        <TableCell className="font-mono text-xs text-neutral-700">
                                            {formatSpec(material)}
                                        </TableCell>

                                        <TableCell className="font-mono text-sm">
                                            <span className="font-semibold text-neutral-900">
                                                {unitCostFormatter.format(material.unitCost)}
                                            </span>{' '}
                                            <span className="text-xs text-neutral-500">
                                                / {material.consumptionUnit}
                                            </span>
                                        </TableCell>

                                        <TableCell>
                                            <Badge
                                                variant="outline"
                                                className={`font-mono text-xs font-medium ${isLowStock
                                                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                                                        : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                                    }`}
                                            >
                                                {numberFormatter.format(material.stockQty)} / mín.{' '}
                                                {numberFormatter.format(material.minStockQty)}{' '}
                                                {material.consumptionUnit}
                                            </Badge>
                                        </TableCell>

                                        <TableCell>
                                            <StatusBadge
                                                active={material.active}
                                                deactivatedAt={material.deactivatedAt}
                                            />
                                        </TableCell>

                                        <TableCell className="text-right">
                                            <RowActionsMenu
                                                entityLabel="material"
                                                itemName={material.name}
                                                active={material.active}
                                                canManage={canManageEngineering}
                                                canHardDelete={canHardDelete}
                                                onEdit={() => handleOpenEdit(material)}
                                                extraActions={
                                                    canManageEngineering
                                                        ? [
                                                            {
                                                                label: 'Ajustar estoque',
                                                                icon: <Package className="mr-2 h-4 w-4" />,
                                                                onClick: () => setStockMaterial(material),
                                                            },
                                                        ]
                                                        : []
                                                }
                                                onToggleStatus={async (nextActive) => {
                                                    await toggleStatus.mutateAsync({
                                                        id: material.id,
                                                        active: nextActive,
                                                    });
                                                }}
                                                onHardDelete={
                                                    canHardDelete
                                                        ? async () => {
                                                            await deleteMaterial.mutateAsync(material.id);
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

            <MaterialDrawer
                open={drawerOpen}
                onOpenChange={setDrawerOpen}
                editingMaterial={editingMaterial}
            />

            <MaterialStockModal
                material={stockMaterial}
                onClose={() => setStockMaterial(null)}
            />
        </div>
    );
}