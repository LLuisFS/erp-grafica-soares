'use client';

import React, { useMemo, useState } from 'react';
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
import { FinishingDrawer } from '../../../../components/engineering/finishing-drawer';
import { ListToolbar } from '../../../../components/shared/list-toolbar';
import { RowActionsMenu } from '../../../../components/shared/row-actions-menu';
import { StatusBadge } from '../../../../components/shared/status-badge';
import { useAuth } from '../../../../hooks/use-auth';
import {
  useDeleteFinishingService,
  useFinishingServicesList,
  useToggleFinishingServiceStatus,
  type FinishingService,
} from '../../../../hooks/use-finishing-services';
import { useMachinesList } from '../../../../hooks/use-machines';

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const BASIS_LABELS: Record<string, string> = {
  POR_FOLHA: 'Por Folha',
  FIXO_SETUP: 'Fixo (Setup)',
  POR_UNIDADE: 'Por Unidade',
  POR_M2: 'Por m²',
};

export default function AcabamentosPage() {
  const { user, hasPermission } = useAuth();

  const [search, setSearch] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingService, setEditingService] = useState<FinishingService | null>(null);

  const {
    data: services = [],
    isLoading,
    isError,
    error,
  } = useFinishingServicesList({ search, includeInactive });

  // Fallback para exibir o nome da máquina caso a API retorne apenas `machineId`
  const { data: machines = [] } = useMachinesList({ includeInactive: true });

  const machineNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const machine of machines) {
      map.set(machine.id, machine.name);
    }
    return map;
  }, [machines]);

  const toggleStatus = useToggleFinishingServiceStatus();
  const deleteService = useDeleteFinishingService();

  const canManageEngineering =
    user?.role === 'ADMIN' ||
    hasPermission('system.all') ||
    hasPermission('engineering.manage');

  const canHardDelete =
    user?.role === 'ADMIN' ||
    hasPermission('system.all') ||
    hasPermission('engineering.delete');

  const filteredServices = useMemo(() => {
    const term = search.trim().toLowerCase();
    return services.filter((service) => {
      if (!includeInactive && !service.active) return false;
      if (!term) return true;

      const linkedMachineName = (
        service.machineName ??
        (service.machineId ? machineNameById.get(service.machineId) : '') ??
        ''
      ).toLowerCase();

      return (
        service.name.toLowerCase().includes(term) ||
        (service.supplierName && service.supplierName.toLowerCase().includes(term)) ||
        linkedMachineName.includes(term)
      );
    });
  }, [services, includeInactive, search, machineNameById]);

  const handleOpenCreate = () => {
    setEditingService(null);
    setDrawerOpen(true);
  };

  const handleOpenEdit = (service: FinishingService) => {
    setEditingService(service);
    setDrawerOpen(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
            Serviços de Acabamento
          </h1>
          <p className="text-sm text-neutral-500">
            Laminação, corte, vinco, ilhós e serviços terceirizados (`finishing_services`).
          </p>
        </div>

        {canManageEngineering && (
          <Button
            type="button"
            onClick={handleOpenCreate}
            className="bg-[#EC268F] font-semibold text-white hover:bg-[#d41e7e]"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Novo Acabamento
          </Button>
        )}
      </div>

      <ListToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar acabamento..."
        includeInactive={includeInactive}
        onIncludeInactiveChange={setIncludeInactive}
        totalCount={filteredServices.length}
      />

      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
        <Table>
          <TableHeader className="bg-neutral-50">
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Base de Cálculo</TableHead>
              <TableHead>Máquina Vinculada</TableHead>
              <TableHead>Setup</TableHead>
              <TableHead>Custo Unit.</TableHead>
              <TableHead>Terceirizado</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-sm text-neutral-500">
                  Carregando serviços de acabamento...
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-sm text-red-600">
                  {error instanceof Error
                    ? error.message
                    : 'Erro ao carregar serviços de acabamento.'}
                </TableCell>
              </TableRow>
            ) : filteredServices.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-sm text-neutral-500">
                  Nenhum acabamento encontrado com os filtros atuais.
                </TableCell>
              </TableRow>
            ) : (
              filteredServices.map((service) => {
                const linkedMachineName =
                  service.machineName ??
                  (service.machineId ? machineNameById.get(service.machineId) : null);

                return (
                  <TableRow
                    key={service.id}
                    className={!service.active ? 'bg-neutral-50/80 text-neutral-500' : undefined}
                  >
                    <TableCell>
                      <div className="font-semibold text-neutral-900">{service.name}</div>
                      {service.isOutsourced && service.supplierName && (
                        <div className="text-xs text-neutral-500">
                          Fornecedor: {service.supplierName}
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="text-sm text-neutral-700">
                      {BASIS_LABELS[service.calculationBasis] ?? service.calculationBasis}
                    </TableCell>

                    <TableCell className="text-sm text-neutral-700">
                      {linkedMachineName || '—'}
                    </TableCell>

                    <TableCell className="font-mono text-sm text-neutral-700">
                      {currencyFormatter.format(service.setupCost)}
                    </TableCell>

                    <TableCell className="font-mono text-sm font-semibold text-neutral-900">
                      {currencyFormatter.format(service.unitCost)}
                    </TableCell>

                    <TableCell>
                      {service.isOutsourced ? (
                        <Badge
                          variant="outline"
                          className="border-purple-200 bg-purple-50 text-xs font-medium text-purple-700"
                        >
                          Sim
                        </Badge>
                      ) : (
                        <Badge
                          variant="secondary"
                          className="bg-neutral-100 text-xs font-medium text-neutral-600"
                        >
                          Não
                        </Badge>
                      )}
                    </TableCell>

                    <TableCell>
                      <StatusBadge
                        active={service.active}
                        deactivatedAt={service.deactivatedAt}
                      />
                    </TableCell>

                    <TableCell className="text-right">
                      <RowActionsMenu
                        entityLabel="acabamento"
                        itemName={service.name}
                        active={service.active}
                        canManage={canManageEngineering}
                        canHardDelete={canHardDelete}
                        onEdit={() => handleOpenEdit(service)}
                        onToggleStatus={async (nextActive) => {
                          await toggleStatus.mutateAsync({
                            id: service.id,
                            active: nextActive,
                          });
                        }}
                        onHardDelete={
                          canHardDelete
                            ? async () => {
                              await deleteService.mutateAsync(service.id);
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

      <FinishingDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        editingService={editingService}
      />
    </div>
  );
}