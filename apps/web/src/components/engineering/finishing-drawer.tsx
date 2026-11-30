'use client';

import React, { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Calculator } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
    useCreateFinishingService,
    useUpdateFinishingService,
    type FinishingService,
} from '../../hooks/use-finishing-services';
import { useMachinesList } from '../../hooks/use-machines';
import { ApiError } from '../../lib/api-client';

const finishingFormSchema = z.object({
    name: z.string().trim().min(2, 'Informe o nome do serviço de acabamento.'),
    calculationBasis: z.enum(['POR_UNIDADE', 'POR_FOLHA', 'POR_M2', 'FIXO_SETUP']),
    machineId: z.string().optional(),
    setupCost: z.coerce
        .number({ invalid_type_error: 'Informe um valor numérico.' })
        .min(0, 'O custo de setup não pode ser negativo.'),
    unitCost: z.coerce
        .number({ invalid_type_error: 'Informe um valor numérico.' })
        .min(0, 'O custo unitário não pode ser negativo.'),
    isOutsourced: z.boolean(),
    supplierName: z.string().trim().optional(),
});

type FinishingFormValues = z.infer<typeof finishingFormSchema>;

interface FinishingDrawerProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    editingService: FinishingService | null;
}

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
});

export function FinishingDrawer({
    open,
    onOpenChange,
    editingService,
}: FinishingDrawerProps) {
    const createMutation = useCreateFinishingService();
    const updateMutation = useUpdateFinishingService();
    const { data: activeMachines = [] } = useMachinesList({ includeInactive: false });
    const [submitError, setSubmitError] = useState<string | null>(null);

    const isEditing = Boolean(editingService);
    const isPending = createMutation.isPending || updateMutation.isPending;

    const {
        register,
        control,
        handleSubmit,
        reset,
        watch,
        setValue,
        formState: { errors },
    } = useForm<FinishingFormValues>({
        resolver: zodResolver(finishingFormSchema),
        defaultValues: {
            name: '',
            calculationBasis: 'POR_FOLHA',
            machineId: '',
            setupCost: 0,
            unitCost: 0,
            isOutsourced: false,
            supplierName: '',
        },
    });

    useEffect(() => {
        if (!open) return;
        setSubmitError(null);

        if (editingService) {
            const normalizedBasis = (
                ['POR_UNIDADE', 'POR_FOLHA', 'POR_M2', 'FIXO_SETUP'].includes(
                    editingService.calculationBasis,
                )
                    ? editingService.calculationBasis
                    : 'POR_FOLHA'
            ) as FinishingFormValues['calculationBasis'];

            reset({
                name: editingService.name,
                calculationBasis: normalizedBasis,
                machineId: editingService.machineId ?? '',
                setupCost: editingService.setupCost,
                unitCost: editingService.unitCost,
                isOutsourced: editingService.isOutsourced,
                supplierName: editingService.supplierName ?? '',
            });
        } else {
            reset({
                name: '',
                calculationBasis: 'POR_FOLHA',
                machineId: '',
                setupCost: 0,
                unitCost: 0,
                isOutsourced: false,
                supplierName: '',
            });
        }
    }, [open, editingService, reset]);

    const watchedBasis = watch('calculationBasis');
    const watchedSetup = Number(watch('setupCost')) || 0;
    const watchedUnit = Number(watch('unitCost')) || 0;
    const watchedOutsourced = watch('isOutsourced');

    const simulation = (() => {
        if (watchedBasis === 'FIXO_SETUP') {
            return {
                label: 'Custo fixo por OS (somente setup)',
                total: watchedSetup,
            };
        }
        if (watchedBasis === 'POR_M2') {
            return {
                label: 'Setup + 2 m²',
                total: watchedSetup + watchedUnit * 2,
            };
        }
        if (watchedBasis === 'POR_UNIDADE') {
            return {
                label: 'Setup + 1.000 unidades',
                total: watchedSetup + watchedUnit * 1000,
            };
        }
        return {
            label: 'Setup + 100 folhas',
            total: watchedSetup + watchedUnit * 100,
        };
    })();

    const onSubmit = async (values: FinishingFormValues) => {
        setSubmitError(null);

        const payload = {
            name: values.name.trim(),
            calcBasis: values.calculationBasis,
            machineId: values.isOutsourced ? null : values.machineId || null,
            setupCost: values.setupCost,
            unitCost: values.calculationBasis === 'FIXO_SETUP' ? 0 : values.unitCost,
            isOutsourced: values.isOutsourced,
        };

        try {
            if (editingService) {
                await updateMutation.mutateAsync({ id: editingService.id, payload });
            } else {
                await createMutation.mutateAsync(payload);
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
                setSubmitError('Não foi possível salvar o serviço de acabamento.');
            }
        }
    };

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className="flex w-full flex-col bg-white p-4 text-neutral-900 sm:max-w-lg">
                <SheetHeader className="border-b border-neutral-200 pb-4">
                    <SheetTitle className="text-lg font-bold text-neutral-900">
                        {isEditing ? 'Editar Acabamento' : 'Novo Acabamento'}
                    </SheetTitle>
                    <SheetDescription className="text-neutral-500">
                        Configure laminação, corte, vinco, ilhós ou serviços terceirizados usados no
                        cálculo de orçamentos.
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
                            <Label htmlFor="fin-name" className="text-neutral-700">
                                Nome do Serviço *
                            </Label>
                            <Input
                                id="fin-name"
                                placeholder="Ex.: Laminação BOPP Fosca (Frente e Verso)"
                                {...register('name')}
                                className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                            />
                            {errors.name && (
                                <p className="text-xs text-red-600">{errors.name.message}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="fin-basis" className="text-neutral-700">
                                Base de Cálculo *
                            </Label>
                            <select
                                id="fin-basis"
                                {...register('calculationBasis')}
                                onChange={(e) => {
                                    const next = e.target.value as FinishingFormValues['calculationBasis'];
                                    setValue('calculationBasis', next, { shouldValidate: true });
                                    if (next === 'FIXO_SETUP') {
                                        setValue('unitCost', 0);
                                    }
                                }}
                                className="flex h-10 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#EC268F] focus:outline-none"
                            >
                                <option value="POR_FOLHA">Por Folha</option>
                                <option value="FIXO_SETUP">Fixo (Setup)</option>
                                <option value="POR_UNIDADE">Por Unidade</option>
                                <option value="POR_M2">Por m²</option>
                            </select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="fin-setup" className="text-neutral-700">
                                    Custo de Setup (R$) *
                                </Label>
                                <Input
                                    id="fin-setup"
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
                                <Label htmlFor="fin-unit" className="text-neutral-700">
                                    Custo Unitário (R$) *
                                </Label>
                                <Input
                                    id="fin-unit"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    disabled={watchedBasis === 'FIXO_SETUP'}
                                    {...register('unitCost')}
                                    className="border-neutral-300 bg-white font-mono disabled:bg-neutral-100 disabled:text-neutral-400 focus-visible:ring-[#EC268F]"
                                />
                                {errors.unitCost && (
                                    <p className="text-xs text-red-600">{errors.unitCost.message}</p>
                                )}
                            </div>
                        </div>

                        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                                <Calculator className="h-3.5 w-3.5 text-[#EC268F]" />
                                Prévia de Custo
                            </div>
                            <div className="mt-2 flex items-baseline justify-between gap-2">
                                <span className="text-xs text-neutral-500">{simulation.label}</span>
                                <span className="font-mono text-base font-bold text-neutral-900">
                                    {currencyFormatter.format(Math.max(0, simulation.total))}
                                </span>
                            </div>
                        </div>

                        <div className="flex items-start space-x-2.5 rounded-lg border border-neutral-200 bg-neutral-50/70 p-3">
                            <Controller
                                control={control}
                                name="isOutsourced"
                                render={({ field }) => (
                                    <Checkbox
                                        id="fin-outsourced"
                                        checked={field.value}
                                        onCheckedChange={(checked) => {
                                            const isChecked = checked === true;
                                            field.onChange(isChecked);
                                            if (isChecked) {
                                                setValue('machineId', '');
                                            } else {
                                                setValue('supplierName', '');
                                            }
                                        }}
                                        className="mt-0.5"
                                    />
                                )}
                            />
                            <div className="space-y-0.5">
                                <Label
                                    htmlFor="fin-outsourced"
                                    className="cursor-pointer text-sm font-medium text-neutral-800"
                                >
                                    Serviço terceirizado
                                </Label>
                                <p className="text-xs text-neutral-500">
                                    Marque quando o acabamento for executado por um parceiro externo (ex.:
                                    verniz UV localizado, hot stamping).
                                </p>
                            </div>
                        </div>

                        {watchedOutsourced ? (
                            <div className="space-y-1.5">
                                <Label htmlFor="fin-supplier" className="text-neutral-700">
                                    Fornecedor Parceiro *
                                </Label>
                                <Input
                                    id="fin-supplier"
                                    placeholder="Ex.: Acabamentos GrafiLux Ltda"
                                    {...register('supplierName')}
                                    className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                                />
                                {errors.supplierName && (
                                    <p className="text-xs text-red-600">{errors.supplierName.message}</p>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-1.5">
                                <Label htmlFor="fin-machine" className="text-neutral-700">
                                    Máquina Vinculada (opcional)
                                </Label>
                                <select
                                    id="fin-machine"
                                    {...register('machineId')}
                                    className="flex h-10 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#EC268F] focus:outline-none"
                                >
                                    <option value="">Sem máquina vinculada (manual / bancada)</option>
                                    {activeMachines.map((machine) => (
                                        <option key={machine.id} value={machine.id}>
                                            {machine.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <p className="text-[11px] text-neutral-400">
                            O controle de status ativo/inativo fica fora deste formulário (ação dedicada
                            na tabela via PATCH /status).
                        </p>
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
                                    : 'Cadastrar Acabamento'}
                        </Button>
                    </SheetFooter>
                </form>
            </SheetContent>
        </Sheet>
    );
}