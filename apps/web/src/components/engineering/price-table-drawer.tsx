'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Calculator } from 'lucide-react';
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
    calculateBase100Preview,
    useCreatePriceTable,
    useUpdatePriceTable,
    type PriceTable,
} from '../../hooks/use-price-tables';
import { ApiError } from '../../lib/api-client';

const priceTableFormSchema = z.object({
    name: z.string().trim().min(2, 'Informe o nome da tabela de preço.'),
    multiplier: z.coerce
        .number({ invalid_type_error: 'Informe um multiplicador numérico.' })
        .positive('O multiplicador deve ser maior que zero.')
        .max(10, 'Multiplicador acima do limite operacional (10x).'),
    defaultDiscountPercent: z.coerce
        .number({ invalid_type_error: 'Informe um percentual numérico.' })
        .min(0, 'O desconto não pode ser negativo.')
        .max(100, 'O desconto máximo é 100%.'),
    description: z.string().trim().optional(),
});

type PriceTableFormValues = z.infer<typeof priceTableFormSchema>;

interface PriceTableDrawerProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    editingTable: PriceTable | null;
}

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
});

/**
 * Drawer lateral (`Sheet`) para criação e edição de tabelas comerciais de preço (`price_tables`).
 * Exibe simulação em tempo real sobre R$ 100,00 e mantém controle de status fora do payload (`RN-Soft-Deactivation`).
 */
export function PriceTableDrawer({
    open,
    onOpenChange,
    editingTable,
}: PriceTableDrawerProps) {
    const createMutation = useCreatePriceTable();
    const updateMutation = useUpdatePriceTable();
    const [submitError, setSubmitError] = useState<string | null>(null);

    const isEditing = Boolean(editingTable);
    const isPending = createMutation.isPending || updateMutation.isPending;

    const {
        register,
        handleSubmit,
        reset,
        watch,
        formState: { errors },
    } = useForm<PriceTableFormValues>({
        resolver: zodResolver(priceTableFormSchema),
        defaultValues: {
            name: '',
            multiplier: 1,
            defaultDiscountPercent: 0,
            description: '',
        },
    });

    useEffect(() => {
        if (!open) return;
        setSubmitError(null);

        if (editingTable) {
            reset({
                name: editingTable.name,
                multiplier: editingTable.multiplier,
                defaultDiscountPercent: editingTable.defaultDiscountPercent,
                description: editingTable.description ?? '',
            });
        } else {
            reset({
                name: '',
                multiplier: 1,
                defaultDiscountPercent: 0,
                description: '',
            });
        }
    }, [open, editingTable, reset]);

    const watchedMultiplier = Number(watch('multiplier'));
    const watchedDiscount = Number(watch('defaultDiscountPercent'));
    const simulatedBase = calculateBase100Preview(
        Number.isFinite(watchedMultiplier) ? watchedMultiplier : 0,
        Number.isFinite(watchedDiscount) ? watchedDiscount : 0,
    );

    const onSubmit = async (values: PriceTableFormValues) => {
        setSubmitError(null);
        // Alinha chaves ao schema estrito da API (`createPriceTableSchema` / `updatePriceTableSchema`)
        const payload = {
            name: values.name.trim(),
            markupMultiplier: values.multiplier,
            defaultDiscountPct: values.defaultDiscountPercent,
        };

        try {
            if (editingTable) {
                await updateMutation.mutateAsync({ id: editingTable.id, payload });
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
                setSubmitError('Não foi possível salvar a tabela de preço.');
            }
        }
    };

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className="flex w-full flex-col bg-white text-neutral-900 p-4">
                <SheetHeader className="border-b border-neutral-200 pb-4">
                    <SheetTitle className="text-lg font-bold text-neutral-900">
                        {isEditing ? 'Editar Tabela de Preço' : 'Nova Tabela de Preço'}
                    </SheetTitle>
                    <SheetDescription className="text-neutral-500">
                        Configure o multiplicador comercial e o desconto padrão aplicados sobre o
                        motor de precificação.
                    </SheetDescription>
                </SheetHeader>

                <form
                    onSubmit={handleSubmit(onSubmit)}
                    className="flex flex-1 flex-col justify-between overflow-y-auto pt-5 "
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
                            <Label htmlFor="pt-name" className="text-neutral-700">
                                Nome da Tabela *
                            </Label>
                            <Input
                                id="pt-name"
                                placeholder="Ex.: Revenda / Agências"
                                {...register('name')}
                                className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                            />
                            {errors.name && (
                                <p className="text-xs text-red-600">{errors.name.message}</p>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="pt-multiplier" className="text-neutral-700">
                                    Multiplicador *
                                </Label>
                                <Input
                                    id="pt-multiplier"
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    placeholder="1.00"
                                    {...register('multiplier')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.multiplier && (
                                    <p className="text-xs text-red-600">{errors.multiplier.message}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="pt-discount" className="text-neutral-700">
                                    Desconto Padrão (%) *
                                </Label>
                                <Input
                                    id="pt-discount"
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    max="100"
                                    placeholder="0"
                                    {...register('defaultDiscountPercent')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.defaultDiscountPercent && (
                                    <p className="text-xs text-red-600">
                                        {errors.defaultDiscountPercent.message}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="rounded-xl border-2 border-pink-500 bg-white p-4">
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                                <Calculator className="h-3.5 w-3.5 text-[#EC268F]" />
                                Simulação (Base R$ 100,00)
                            </div>
                            <div className="mt-2 flex items-baseline justify-between">
                                <span className="text-xs text-neutral-500">
                                    R$ 100,00 ×{' '}
                                    <strong className="font-mono text-[#EC268F]">
                                        {(Number.isFinite(watchedMultiplier) ? watchedMultiplier : 0).toFixed(2)}x
                                    </strong>{' '}
                                    − {(Number.isFinite(watchedDiscount) ? watchedDiscount : 0)}%
                                </span>
                                <span className="font-mono text-lg font-bold text-neutral-900">
                                    {currencyFormatter.format(Math.max(0, simulatedBase))}
                                </span>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="pt-description" className="text-neutral-700">
                                Observações internas
                            </Label>
                            <textarea
                                id="pt-description"
                                rows={3}
                                placeholder="Ex.: Aplicada para agências parceiras com pedido recorrente."
                                {...register('description')}
                                className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#EC268F] focus:outline-none"
                            />
                        </div>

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
                                    : 'Criar Tabela'}
                        </Button>
                    </SheetFooter>
                </form>
            </SheetContent>
        </Sheet>
    );
}