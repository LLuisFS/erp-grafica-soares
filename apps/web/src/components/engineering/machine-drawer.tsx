'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Ruler } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import {
    useCreateMachine,
    useUpdateMachine,
    type Machine,
} from '../../hooks/use-machines';
import { ApiError } from '../../lib/api-client';

const machineFormSchema = z.object({
    name: z.string().trim().min(2, 'Informe o nome da máquina ou equipamento.'),
    sector: z.enum(['PRE_IMPRESSAO', 'DIGITAL', 'OFFSET', 'COM_VISUAL', 'ACABAMENTO']),
    billingUnit: z.enum(['CLIQUE', 'HORA', 'M2']),
    unitCost: z.coerce
        .number({ invalid_type_error: 'Informe um valor numérico.' })
        .positive('O custo unitário deve ser maior que zero.'),
    setupCost: z.coerce
        .number({ invalid_type_error: 'Informe um valor numérico.' })
        .min(0, 'O custo de setup não pode ser negativo.'),
    wasteSheets: z.coerce
        .number({ invalid_type_error: 'Informe um número inteiro.' })
        .int('Informe a quebra em folhas inteiras.')
        .min(0, 'A quebra não pode ser negativa.'),
    gripperMarginMm: z.coerce
        .number({ invalid_type_error: 'Informe a pinça em mm.' })
        .min(0, 'A pinça não pode ser negativa.')
        .max(100, 'Pinça acima de 100 mm.'),
    maxWidthMm: z.coerce
        .number({ invalid_type_error: 'Informe a largura máxima em mm.' })
        .positive('A largura máxima deve ser maior que zero.'),
    maxHeightMm: z.coerce
        .number({ invalid_type_error: 'Informe a altura máxima em mm.' })
        .positive('A altura máxima deve ser maior que zero.'),
    initialOdometer: z.coerce
        .number({ invalid_type_error: 'Informe o hodômetro inicial.' })
        .int('Informe um número inteiro.')
        .min(0, 'O hodômetro não pode ser negativo.')
        .optional(),
});

type MachineFormValues = z.infer<typeof machineFormSchema>;

interface MachineDrawerProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    editingMachine: Machine | null;
}

export function MachineDrawer({
    open,
    onOpenChange,
    editingMachine,
}: MachineDrawerProps) {
    const createMutation = useCreateMachine();
    const updateMutation = useUpdateMachine();
    const [submitError, setSubmitError] = useState<string | null>(null);

    const isEditing = Boolean(editingMachine);
    const isPending = createMutation.isPending || updateMutation.isPending;

    const {
        register,
        handleSubmit,
        reset,
        watch,
        formState: { errors },
    } = useForm<MachineFormValues>({
        resolver: zodResolver(machineFormSchema),
        defaultValues: {
            name: '',
            sector: 'DIGITAL',
            billingUnit: 'CLIQUE',
            unitCost: 0.24,
            setupCost: 0,
            wasteSheets: 2,
            gripperMarginMm: 8,
            maxWidthMm: 320,
            maxHeightMm: 450,
            initialOdometer: 0,
        },
    });

    useEffect(() => {
        if (!open) return;
        setSubmitError(null);

        if (editingMachine) {
            const normalizedSector = (
                ['PRE_IMPRESSAO', 'DIGITAL', 'OFFSET', 'COM_VISUAL', 'ACABAMENTO'].includes(
                    editingMachine.sector,
                )
                    ? editingMachine.sector
                    : 'DIGITAL'
            ) as MachineFormValues['sector'];

            const normalizedBilling = (
                ['CLIQUE', 'HORA', 'M2'].includes(editingMachine.billingUnit)
                    ? editingMachine.billingUnit
                    : 'CLIQUE'
            ) as MachineFormValues['billingUnit'];

            reset({
                name: editingMachine.name,
                sector: normalizedSector,
                billingUnit: normalizedBilling,
                unitCost: editingMachine.unitCost,
                setupCost: editingMachine.setupCost,
                wasteSheets: editingMachine.wasteSheets,
                gripperMarginMm: editingMachine.gripperMarginMm,
                maxWidthMm: editingMachine.maxWidthMm,
                maxHeightMm: editingMachine.maxHeightMm,
                initialOdometer: editingMachine.currentOdometer,
            });
        } else {
            reset({
                name: '',
                sector: 'DIGITAL',
                billingUnit: 'CLIQUE',
                unitCost: 0.24,
                setupCost: 0,
                wasteSheets: 2,
                gripperMarginMm: 8,
                maxWidthMm: 320,
                maxHeightMm: 450,
                initialOdometer: 0,
            });
        }
    }, [open, editingMachine, reset]);

    const wMax = Number(watch('maxWidthMm')) || 0;
    const hMax = Number(watch('maxHeightMm')) || 0;
    const gripper = Number(watch('gripperMarginMm')) || 0;
    const usableHeight = Math.max(0, hMax - gripper);
    const gripperRatio =
        hMax > 0 ? Math.min(35, Math.max(6, (gripper / hMax) * 100)) : 0;

    const onSubmit = async (values: MachineFormValues) => {
        setSubmitError(null);

        const basePayload = {
            name: values.name.trim(),
            sector: values.sector,
            billingUnit: values.billingUnit,
            unitCost: values.unitCost,
            setupCost: values.setupCost,
            setupWasteSheets: values.wasteSheets,
            gripperMarginMm: values.gripperMarginMm,
            maxWidthMm: values.maxWidthMm,
            maxHeightMm: values.maxHeightMm,
        };

        try {
            if (editingMachine) {
                await updateMutation.mutateAsync({
                    id: editingMachine.id,
                    payload: basePayload,
                });
            } else {
                await createMutation.mutateAsync({
                    ...basePayload,
                    currentOdometer: values.initialOdometer ?? 0,
                });
            }
            onOpenChange(false);
        } catch (err) {
            if (err instanceof ApiError) {
                const fieldErrors =
                    typeof err.details === 'object' &&
                        err.details !== null &&
                        'errors' in err.details
                        ? (err.details as { errors?: Record<string, string[] | undefined> }).errors
                        : undefined;

                const detailsList = fieldErrors
                    ? Object.entries(fieldErrors)
                        .flatMap(([field, msgs]) =>
                            (msgs ?? []).map((msg) => `${field}: ${msg}`),
                        )
                        .filter(Boolean)
                    : [];

                setSubmitError(
                    detailsList.length > 0
                        ? `${err.message}: ${detailsList.join(' | ')}`
                        : err.message,
                );
            } else {
                setSubmitError('Não foi possível salvar a máquina.');
            }
        }
    };

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className="flex w-full flex-col bg-white p-4 text-neutral-900 sm:max-w-lg">
                <SheetHeader className="border-b border-neutral-200 pb-4">
                    <SheetTitle className="text-lg font-bold text-neutral-900">
                        {isEditing ? 'Editar Máquina' : 'Nova Máquina'}
                    </SheetTitle>
                    <SheetDescription className="text-neutral-500">
                        Defina parâmetros de custo, quebra de acerto e geometria máxima de folha
                        usados no cálculo de imposição.
                    </SheetDescription>
                </SheetHeader>

                <form
                    onSubmit={handleSubmit(onSubmit)}
                    className="flex flex-1 flex-col justify-between overflow-y-auto pt-5"
                >
                    <div className="space-y-4 px-1">
                        {submitError && (
                            <div
                                role="alert"
                                className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                            >
                                {submitError}
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <Label htmlFor="mc-name" className="text-neutral-700">
                                Nome do Equipamento *
                            </Label>
                            <Input
                                id="mc-name"
                                placeholder="Ex.: Konica Minolta C360i ou Epson WF-C5390"
                                {...register('name')}
                                className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                            />
                            {errors.name && (
                                <p className="text-xs text-red-600">{errors.name.message}</p>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="mc-sector" className="text-neutral-700">
                                    Setor *
                                </Label>
                                <select
                                    id="mc-sector"
                                    {...register('sector')}
                                    className="flex h-10 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#EC268F] focus:outline-none"
                                >
                                    <option value="PRE_IMPRESSAO">Pré-Impressão</option>
                                    <option value="DIGITAL">Digital</option>
                                    <option value="OFFSET">Offset</option>
                                    <option value="COM_VISUAL">Com. Visual</option>
                                    <option value="ACABAMENTO">Acabamento</option>
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="mc-billing" className="text-neutral-700">
                                    Unidade de Cobrança *
                                </Label>
                                <select
                                    id="mc-billing"
                                    {...register('billingUnit')}
                                    className="flex h-10 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#EC268F] focus:outline-none"
                                >
                                    <option value="CLIQUE">Clique</option>
                                    <option value="HORA">Hora</option>
                                    <option value="M2">m²</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="mc-unit-cost" className="text-neutral-700">
                                    Custo Unit. (R$) *
                                </Label>
                                <Input
                                    id="mc-unit-cost"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    {...register('unitCost')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.unitCost && (
                                    <p className="text-xs text-red-600">{errors.unitCost.message}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="mc-setup-cost" className="text-neutral-700">
                                    Setup (R$) *
                                </Label>
                                <Input
                                    id="mc-setup-cost"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    {...register('setupCost')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.setupCost && (
                                    <p className="text-xs text-red-600">{errors.setupCost.message}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="mc-waste" className="text-neutral-700">
                                    Quebra (fls) *
                                </Label>
                                <Input
                                    id="mc-waste"
                                    type="number"
                                    step="1"
                                    min="0"
                                    {...register('wasteSheets')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.wasteSheets && (
                                    <p className="text-xs text-red-600">{errors.wasteSheets.message}</p>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="mc-width" className="text-neutral-700">
                                    Larg. Máx. (mm) *
                                </Label>
                                <Input
                                    id="mc-width"
                                    type="number"
                                    step="1"
                                    min="1"
                                    {...register('maxWidthMm')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.maxWidthMm && (
                                    <p className="text-xs text-red-600">{errors.maxWidthMm.message}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="mc-height" className="text-neutral-700">
                                    Alt. Máx. (mm) *
                                </Label>
                                <Input
                                    id="mc-height"
                                    type="number"
                                    step="1"
                                    min="1"
                                    {...register('maxHeightMm')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.maxHeightMm && (
                                    <p className="text-xs text-red-600">{errors.maxHeightMm.message}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="mc-gripper" className="text-neutral-700">
                                    Pinça (mm) *
                                </Label>
                                <Input
                                    id="mc-gripper"
                                    type="number"
                                    step="1"
                                    min="0"
                                    {...register('gripperMarginMm')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.gripperMarginMm && (
                                    <p className="text-xs text-red-600">
                                        {errors.gripperMarginMm.message}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Prévia visual de geometria de folha e margem de pinça */}
                        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-neutral-500">
                                <span className="flex items-center gap-1.5">
                                    <Ruler className="h-3.5 w-3.5 text-[#EC268F]" />
                                    Geometria &amp; Pinça
                                </span>
                                <span className="font-mono text-neutral-700">
                                    Área útil: {wMax} × {usableHeight} mm
                                </span>
                            </div>

                            <div className="mt-3 flex items-center gap-4">
                                <div className="relative flex h-24 w-20 shrink-0 flex-col overflow-hidden rounded border-2 border-neutral-400 bg-white">
                                    {gripper > 0 && (
                                        <div
                                            style={{ height: `${gripperRatio}%` }}
                                            className="flex w-full items-center justify-center border-b border-dashed border-[#EC268F] bg-[#EC268F]/15 text-[9px] font-semibold text-[#EC268F]"
                                        >
                                            Pinça {gripper}mm
                                        </div>
                                    )}
                                    <div className="flex flex-1 items-center justify-center p-1 text-center font-mono text-[10px] text-neutral-600">
                                        {wMax}×{usableHeight}
                                    </div>
                                </div>

                                <div className="space-y-1 text-xs text-neutral-600">
                                    <p>
                                        Folha máxima:{' '}
                                        <strong className="font-mono text-neutral-900">
                                            {wMax} × {hMax} mm
                                        </strong>
                                    </p>
                                    <p>
                                        Faixa não imprimível (pinça):{' '}
                                        <strong className="font-mono text-[#EC268F]">{gripper} mm</strong>
                                    </p>
                                    <p className="text-[11px] text-neutral-500">
                                        Usada pelo motor de imposição para calcular o aproveitamento real por
                                        folha.
                                    </p>
                                </div>
                            </div>
                        </div>

                        {!isEditing ? (
                            <div className="space-y-1.5">
                                <Label htmlFor="mc-odometer" className="text-neutral-700">
                                    Hodômetro Inicial (opcional)
                                </Label>
                                <Input
                                    id="mc-odometer"
                                    type="number"
                                    step="1"
                                    min="0"
                                    placeholder="0"
                                    {...register('initialOdometer')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.initialOdometer && (
                                    <p className="text-xs text-red-600">
                                        {errors.initialOdometer.message}
                                    </p>
                                )}
                            </div>
                        ) : (
                            <p className="text-[11px] text-neutral-400">
                                Hodômetro e status ativo/inativo ficam fora do formulário cadastral — use
                                as ações dedicadas na tabela.
                            </p>
                        )}
                    </div>

                    <SheetFooter className="mt-6 border-t border-neutral-200 pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={isPending}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            disabled={isPending}
                            className="bg-[#EC268F] font-semibold text-white hover:bg-[#d41e7e]"
                        >
                            {isPending
                                ? 'Salvando...'
                                : isEditing
                                    ? 'Salvar Alterações'
                                    : 'Cadastrar Máquina'}
                        </Button>
                    </SheetFooter>
                </form>
            </SheetContent>
        </Sheet>
    );
}