'use client';

import React, { useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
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
    calculateMaterialUnitCost,
    useCreateMaterial,
    useUpdateMaterial,
    type Material,
} from '../../hooks/use-materials';
import { ApiError } from '../../lib/api-client';

const optionalPositiveNumber = z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? undefined : Number(val)),
    z.number({ invalid_type_error: 'Informe um número válido.' }).positive('Deve ser maior que zero.').optional(),
);

const materialFormSchema = z.object({
    sku: z.string().trim().min(2, 'Informe o código SKU.'),
    name: z.string().trim().min(2, 'Informe o nome do material.'),
    category: z.enum([
        'PAPEL',
        'LONA_VINIL',
        'CHAPA_RIGIDA',
        'TINTA_INSUMO',
        'EMBALAGEM',
    ]),
    widthMm: optionalPositiveNumber,
    heightMm: optionalPositiveNumber,
    grammageGsm: optionalPositiveNumber,
    purchaseUnit: z.string().trim().min(1, 'Informe a unidade de compra.'),
    consumptionUnit: z.enum(['FOLHA', 'M2', 'UNIDADE', 'METRO', 'ML']),
    purchasePrice: z.coerce
        .number({ invalid_type_error: 'Informe o preço de compra.' })
        .positive('O preço de compra deve ser maior que zero.'),
    conversionFactor: z.coerce
        .number({ invalid_type_error: 'Informe o fator de conversão.' })
        .positive('O fator de conversão deve ser maior que zero.'),
    initialStockQty: z.coerce
        .number({ invalid_type_error: 'Informe o estoque inicial.' })
        .min(0, 'O estoque não pode ser negativo.')
        .optional(),
    minStockQty: z.coerce
        .number({ invalid_type_error: 'Informe o estoque mínimo.' })
        .min(0, 'O estoque mínimo não pode ser negativo.'),
});

type MaterialFormValues = z.infer<typeof materialFormSchema>;

interface MaterialDrawerProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    editingMaterial: Material | null;
}

const unitCostFormatter = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
});

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
});

export function MaterialDrawer({
    open,
    onOpenChange,
    editingMaterial,
}: MaterialDrawerProps) {
    const createMutation = useCreateMaterial();
    const updateMutation = useUpdateMaterial();
    const [submitError, setSubmitError] = useState<string | null>(null);

    const isEditing = Boolean(editingMaterial);
    const isPending = createMutation.isPending || updateMutation.isPending;

    const {
        register,
        handleSubmit,
        reset,
        watch,
        formState: { errors },
    } = useForm<MaterialFormValues>({
        resolver: zodResolver(materialFormSchema) as Resolver<MaterialFormValues>,
        defaultValues: {
            sku: '',
            name: '',
            category: 'PAPEL',
            widthMm: 320,
            heightMm: 450,
            grammageGsm: 300,
            purchaseUnit: 'PACOTE',
            consumptionUnit: 'FOLHA',
            purchasePrice: 95,
            conversionFactor: 250,
            initialStockQty: 0,
            minStockQty: 500,
        },
    });

    useEffect(() => {
        if (!open) return;
        setSubmitError(null);

        if (editingMaterial) {
            const normalizedCategory = (
                ['PAPEL', 'LONA_VINIL', 'CHAPA_RIGIDA', 'TINTA_INSUMO', 'EMBALAGEM'].includes(
                    editingMaterial.category,
                )
                    ? editingMaterial.category
                    : 'PAPEL'
            ) as MaterialFormValues['category'];

            const normalizedUnit = (
                ['FOLHA', 'M2', 'UNIDADE', 'METRO', 'ML'].includes(
                    editingMaterial.consumptionUnit,
                )
                    ? editingMaterial.consumptionUnit
                    : 'FOLHA'
            ) as MaterialFormValues['consumptionUnit'];

            reset({
                sku: editingMaterial.sku,
                name: editingMaterial.name,
                category: normalizedCategory,
                widthMm: editingMaterial.widthMm ?? undefined,
                heightMm: editingMaterial.heightMm ?? undefined,
                grammageGsm: editingMaterial.grammageGsm ?? undefined,
                purchaseUnit: editingMaterial.purchaseUnit,
                consumptionUnit: normalizedUnit,
                purchasePrice: editingMaterial.purchasePrice,
                conversionFactor: editingMaterial.conversionFactor,
                initialStockQty: editingMaterial.stockQty,
                minStockQty: editingMaterial.minStockQty,
            });
        } else {
            reset({
                sku: '',
                name: '',
                category: 'PAPEL',
                widthMm: 320,
                heightMm: 450,
                grammageGsm: 300,
                purchaseUnit: 'PACOTE',
                consumptionUnit: 'FOLHA',
                purchasePrice: 95,
                conversionFactor: 250,
                initialStockQty: 0,
                minStockQty: 500,
            });
        }
    }, [open, editingMaterial, reset]);

    const watchedPrice = Number(watch('purchasePrice')) || 0;
    const watchedFactor = Number(watch('conversionFactor')) || 0;
    const watchedPurchaseUnit = watch('purchaseUnit') || 'PACOTE';
    const watchedConsumptionUnit = watch('consumptionUnit') || 'FOLHA';

    const calculatedUnitCost = calculateMaterialUnitCost(watchedPrice, watchedFactor);

    const onSubmit = async (values: MaterialFormValues) => {
        setSubmitError(null);

        const basePayload = {
            sku: values.sku.trim().toUpperCase(),
            name: values.name.trim(),
            category: values.category,
            widthMm: values.widthMm ?? null,
            heightMm: values.heightMm ?? null,
            grammageGsm: values.grammageGsm ?? null,
            purchaseUnit: values.purchaseUnit.trim().toUpperCase(),
            consumptionUnit: values.consumptionUnit,
            purchasePrice: values.purchasePrice,
            conversionFactor: values.conversionFactor,
            minStockQty: values.minStockQty,
        };

        try {
            if (editingMaterial) {
                await updateMutation.mutateAsync({
                    id: editingMaterial.id,
                    payload: basePayload,
                });
            } else {
                await createMutation.mutateAsync({
                    ...basePayload,
                    stockQty: values.initialStockQty ?? 0,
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
                setSubmitError('Não foi possível salvar o material.');
            }
        }
    };

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className="flex w-full flex-col bg-white p-4 text-neutral-900 sm:max-w-lg">
                <SheetHeader className="border-b border-neutral-200 pb-4">
                    <SheetTitle className="text-lg font-bold text-neutral-900">
                        {isEditing ? 'Editar Material' : 'Novo Material'}
                    </SheetTitle>
                    <SheetDescription className="text-neutral-500">
                        Cadastre substratos e insumos com conversão automática entre embalagem de
                        compra e custo unitário de consumo.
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

                        <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="mat-sku" className="text-neutral-700">
                                    SKU *
                                </Label>
                                <Input
                                    id="mat-sku"
                                    placeholder="PAP-C300-SRA3"
                                    {...register('sku')}
                                    className="border-neutral-300 bg-white font-mono uppercase focus-visible:ring-[#EC268F]"
                                />
                                {errors.sku && (
                                    <p className="text-xs text-red-600">{errors.sku.message}</p>
                                )}
                            </div>

                            <div className="col-span-2 space-y-1.5">
                                <Label htmlFor="mat-name" className="text-neutral-700">
                                    Nome do Material *
                                </Label>
                                <Input
                                    id="mat-name"
                                    placeholder="Ex.: Couchê Brilho 300g SRA3"
                                    {...register('name')}
                                    className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                                />
                                {errors.name && (
                                    <p className="text-xs text-red-600">{errors.name.message}</p>
                                )}
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="mat-category" className="text-neutral-700">
                                Categoria *
                            </Label>
                            <select
                                id="mat-category"
                                {...register('category')}
                                className="flex h-10 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#EC268F] focus:outline-none"
                            >
                                <option value="PAPEL">Papel / Cartão</option>
                                <option value="LONA_VINIL">Lona / Vinil</option>
                                <option value="CHAPA_RIGIDA">Chapa Rígida</option>
                                <option value="TINTA_INSUMO">Tinta / Insumo</option>
                                <option value="EMBALAGEM">Embalagem</option>
                            </select>
                        </div>

                        <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="mat-width" className="text-neutral-700">
                                    Largura (mm)
                                </Label>
                                <Input
                                    id="mat-width"
                                    type="number"
                                    step="1"
                                    min="1"
                                    placeholder="320"
                                    {...register('widthMm')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.widthMm && (
                                    <p className="text-xs text-red-600">{errors.widthMm.message}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="mat-height" className="text-neutral-700">
                                    Altura (mm)
                                </Label>
                                <Input
                                    id="mat-height"
                                    type="number"
                                    step="1"
                                    min="1"
                                    placeholder="450"
                                    {...register('heightMm')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.heightMm && (
                                    <p className="text-xs text-red-600">{errors.heightMm.message}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="mat-grammage" className="text-neutral-700">
                                    Gramatura (g/m²)
                                </Label>
                                <Input
                                    id="mat-grammage"
                                    type="number"
                                    step="1"
                                    min="1"
                                    placeholder="300"
                                    {...register('grammageGsm')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.grammageGsm && (
                                    <p className="text-xs text-red-600">{errors.grammageGsm.message}</p>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="mat-purchase-unit" className="text-neutral-700">
                                    Unidade de Compra *
                                </Label>
                                <Input
                                    id="mat-purchase-unit"
                                    placeholder="PACOTE, RESMA, BOBINA..."
                                    {...register('purchaseUnit')}
                                    className="border-neutral-300 bg-white uppercase focus-visible:ring-[#EC268F]"
                                />
                                {errors.purchaseUnit && (
                                    <p className="text-xs text-red-600">{errors.purchaseUnit.message}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="mat-consumption-unit" className="text-neutral-700">
                                    Unidade de Consumo *
                                </Label>
                                <select
                                    id="mat-consumption-unit"
                                    {...register('consumptionUnit')}
                                    className="flex h-10 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#EC268F] focus:outline-none"
                                >
                                    <option value="FOLHA">FOLHA</option>
                                    <option value="M2">M2</option>
                                    <option value="UNIDADE">UNIDADE</option>
                                    <option value="METRO">METRO</option>
                                    <option value="ML">ML</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="mat-purchase-price" className="text-neutral-700">
                                    Preço de Compra (R$) *
                                </Label>
                                <Input
                                    id="mat-purchase-price"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    {...register('purchasePrice')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.purchasePrice && (
                                    <p className="text-xs text-red-600">{errors.purchasePrice.message}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="mat-conversion" className="text-neutral-700">
                                    Fator de Conversão *
                                </Label>
                                <Input
                                    id="mat-conversion"
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    {...register('conversionFactor')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.conversionFactor && (
                                    <p className="text-xs text-red-600">
                                        {errors.conversionFactor.message}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Prévia do cálculo purchasePrice / conversionFactor */}
                        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                                <Calculator className="h-3.5 w-3.5 text-[#EC268F]" />
                                Custo Unitário Calculado
                            </div>
                            <div className="mt-2 flex items-baseline justify-between gap-2">
                                <span className="text-xs text-neutral-500">
                                    {currencyFormatter.format(watchedPrice)} / {watchedFactor || 0}{' '}
                                    {watchedConsumptionUnit} ({watchedPurchaseUnit.toUpperCase()})
                                </span>
                                <span className="font-mono text-base font-bold text-neutral-900">
                                    {unitCostFormatter.format(calculatedUnitCost)}{' '}
                                    <span className="text-xs font-normal text-neutral-500">
                                        / {watchedConsumptionUnit}
                                    </span>
                                </span>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            {!isEditing && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="mat-initial-stock" className="text-neutral-700">
                                        Estoque Inicial ({watchedConsumptionUnit})
                                    </Label>
                                    <Input
                                        id="mat-initial-stock"
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        {...register('initialStockQty')}
                                        className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                    />
                                    {errors.initialStockQty && (
                                        <p className="text-xs text-red-600">
                                            {errors.initialStockQty.message}
                                        </p>
                                    )}
                                </div>
                            )}

                            <div className={`space-y-1.5 ${isEditing ? 'col-span-2' : ''}`}>
                                <Label htmlFor="mat-min-stock" className="text-neutral-700">
                                    Estoque Mínimo ({watchedConsumptionUnit}) *
                                </Label>
                                <Input
                                    id="mat-min-stock"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    {...register('minStockQty')}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                                {errors.minStockQty && (
                                    <p className="text-xs text-red-600">{errors.minStockQty.message}</p>
                                )}
                            </div>
                        </div>

                        {isEditing && (
                            <p className="text-[11px] text-neutral-400">
                                Movimentações de estoque e status ativo/inativo ficam fora deste
                                formulário — utilize as ações dedicadas na tabela.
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
                                    : 'Cadastrar Material'}
                        </Button>
                    </SheetFooter>
                </form>
            </SheetContent>
        </Sheet>
    );
}