'use client';

import React, { useMemo, useState } from 'react';
import { Gauge, Plus } from 'lucide-react';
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
import { MachineDrawer } from '../../../../components/engineering/machine-drawer';
import { MachineOdometerModal } from '../../../../components/engineering/machine-odometer-modal';
import { ListToolbar } from '../../../../components/shared/list-toolbar';
import { RowActionsMenu } from '../../../../components/shared/row-actions-menu';
import { StatusBadge } from '../../../../components/shared/status-badge';
import { useAuth } from '../../../../hooks/use-auth';
import {
  useDeleteMachine,
  useMachinesList,
  useToggleMachineStatus,
  type Machine,
} from '../../../../hooks/use-machines';

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const numberFormatter = new Intl.NumberFormat('pt-BR');

const SECTOR_CONFIG: Record<string, { label: string; className: string }> = {
  PRE_IMPRESSAO: {
    label: 'Pré-Impressão',
    className: 'border-neutral-200 bg-neutral-100 text-neutral-700',
  },
  DIGITAL: {
    label: 'Digital',
    className: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  OFFSET: {
    label: 'Offset',
    className: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  },
  COM_VISUAL: {
    label: 'Com. Visual',
    className: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  ACABAMENTO: {
    label: 'Acabamento',
    className: 'border-purple-200 bg-purple-50 text-purple-700',
  },
};

const BILLING_LABELS: Record<string, string> = {
  CLIQUE: 'Clique',
  HORA: 'Hora',
  M2: 'm²',
};

export default function MaquinasPage() {
  const { user, hasPermission } = useAuth();

  const [search, setSearch] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingMachine, setEditingMachine] = useState<Machine | null>(null);
  const [odometerMachine, setOdometerMachine] = useState<Machine | null>(null);

  const {
    data: machines = [],
    isLoading,
    isError,
    error,
  } = useMachinesList({ search, includeInactive });

  const toggleStatus = useToggleMachineStatus();
  const deleteMachine = useDeleteMachine();

  const canManageEngineering =
    user?.role === 'ADMIN' ||
    hasPermission('system.all') ||
    hasPermission('engineering.manage');

  const canHardDelete =
    user?.role === 'ADMIN' ||
    hasPermission('system.all') ||
    hasPermission('engineering.delete');

  const filteredMachines = useMemo(() => {
    const term = search.trim().toLowerCase();
    return machines.filter((machine) => {
      if (!includeInactive && !machine.active) return false;
      if (!term) return true;
      const sectorLabel = (
        SECTOR_CONFIG[machine.sector]?.label ?? machine.sector
      ).toLowerCase();
      return (
        machine.name.toLowerCase().includes(term) ||
        sectorLabel.includes(term) ||
        machine.sector.toLowerCase().includes(term)
      );
    });
  }, [machines, includeInactive, search]);

  const handleOpenCreate = () => {
    setEditingMachine(null);
    setDrawerOpen(true);
  };

  const handleOpenEdit = (machine: Machine) => {
    setEditingMachine(machine);
    setDrawerOpen(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
            Máquinas e Equipamentos
          </h1>
          <p className="text-sm text-neutral-500">
            Parâmetros de custo, setup, geometria de folha e leitura de hodômetro (`machines`).
          </p>
        </div>

        {canManageEngineering && (
          <Button
            type="button"
            onClick={handleOpenCreate}
            className="bg-[#EC268F] font-semibold text-white hover:bg-[#d41e7e]"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Nova Máquina
          </Button>
        )}
      </div>

      <ListToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar máquina ou setor..."
        includeInactive={includeInactive}
        onIncludeInactiveChange={setIncludeInactive}
        totalCount={filteredMachines.length}
      />

      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
        <Table>
          <TableHeader className="bg-neutral-50">
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Setor</TableHead>
              <TableHead>Cobrança</TableHead>
              <TableHead>Custo Unit.</TableHead>
              <TableHead>Formato Máx.</TableHead>
              <TableHead>Hodômetro Atual</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-sm text-neutral-500">
                  Carregando máquinas...
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-sm text-red-600">
                  {error instanceof Error
                    ? error.message
                    : 'Erro ao carregar máquinas.'}
                </TableCell>
              </TableRow>
            ) : filteredMachines.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-sm text-neutral-500">
                  Nenhuma máquina encontrada com os filtros atuais.
                </TableCell>
              </TableRow>
            ) : (
              filteredMachines.map((machine) => {
                const sectorBadge = SECTOR_CONFIG[machine.sector] ?? {
                  label: machine.sector,
                  className: 'border-neutral-200 bg-neutral-100 text-neutral-700',
                };

                return (
                  <TableRow
                    key={machine.id}
                    className={!machine.active ? 'bg-neutral-50/80 text-neutral-500' : undefined}
                  >
                    <TableCell>
                      <div className="font-semibold text-neutral-900">
                        {machine.name}
                      </div>
                      <div className="text-xs text-neutral-500">
                        Setup {currencyFormatter.format(machine.setupCost)} • Quebra{' '}
                        {machine.wasteSheets} fls • Pinça {machine.gripperMarginMm}mm
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`text-xs font-medium ${sectorBadge.className}`}
                      >
                        {sectorBadge.label}
                      </Badge>
                    </TableCell>

                    <TableCell className="text-sm text-neutral-700">
                      {BILLING_LABELS[machine.billingUnit] ?? machine.billingUnit}
                    </TableCell>

                    <TableCell className="font-mono text-sm font-semibold text-neutral-900">
                      {currencyFormatter.format(machine.unitCost)}
                    </TableCell>

                    <TableCell className="font-mono text-xs text-neutral-700">
                      {machine.maxWidthMm} × {machine.maxHeightMm} mm
                    </TableCell>

                    <TableCell className="font-mono text-sm text-neutral-800">
                      {numberFormatter.format(machine.currentOdometer)}
                    </TableCell>

                    <TableCell>
                      <StatusBadge
                        active={machine.active}
                        deactivatedAt={machine.deactivatedAt}
                      />
                    </TableCell>

                    <TableCell className="text-right">
                      <RowActionsMenu
                        entityLabel="máquina"
                        itemName={machine.name}
                        active={machine.active}
                        canManage={canManageEngineering}
                        canHardDelete={canHardDelete}
                        onEdit={() => handleOpenEdit(machine)}
                        extraActions={
                          canManageEngineering
                            ? [
                              {
                                label: 'Atualizar hodômetro',
                                icon: <Gauge className="mr-2 h-4 w-4" />,
                                onClick: () => setOdometerMachine(machine),
                              },
                            ]
                            : []
                        }
                        onToggleStatus={async (nextActive) => {
                          await toggleStatus.mutateAsync({
                            id: machine.id,
                            active: nextActive,
                          });
                        }}
                        onHardDelete={
                          canHardDelete
                            ? async () => {
                              await deleteMachine.mutateAsync(machine.id);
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

      <MachineDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        editingMachine={editingMachine}
      />

      <MachineOdometerModal
        machine={odometerMachine}
        onClose={() => setOdometerMachine(null)}
      />
    </div>
  );
}