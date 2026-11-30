'use client';

import React, { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    useAdjustMaterialStock,
    type Material,
} from '../../hooks/use-materials';
import { ApiError } from '../../lib/api-client';

interface MaterialStockModalProps {
    material: Material | null;
    onClose: () => void;
}

const numberFormatter = new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: 2,
});

export function MaterialStockModal({
    material,
    onClose,
}: MaterialStockModalProps) {
    const adjustStock = useAdjustMaterialStock();

    const [operation, setOperation] = useState<'ENTRADA' | 'SAIDA' | 'AJUSTE'>('ENTRADA');
    const [quantity, setQuantity] = useState('');
    const [reason, setReason] = useState('');
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        if (!material) return;
        setOperation('ENTRADA');
        setQuantity('');
        setReason('');
        setErrorMsg(null);
    }, [material]);

    const parsedQty = Number(quantity);
    const projectedBalance = (() => {
        if (!material || !Number.isFinite(parsedQty) || quantity === '') {
            return material?.stockQty ?? 0;
        }
        if (operation === 'ENTRADA') return material.stockQty + parsedQty;
        if (operation === 'SAIDA') return material.stockQty - parsedQty;
        return parsedQty;
    })();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!material) return;

        if (!Number.isFinite(parsedQty) || parsedQty < 0) {
            setErrorMsg('Informe uma quantidade numérica válida.');
            return;
        }

        if (operation !== 'AJUSTE' && parsedQty === 0) {
            setErrorMsg('Informe uma quantidade maior que zero para entrada ou saída.');
            return;
        }

        if (projectedBalance < 0) {
            setErrorMsg('O saldo resultante não pode ficar negativo.');
            return;
        }

        const qtyDelta =
            operation === 'ENTRADA'
                ? parsedQty
                : operation === 'SAIDA'
                    ? -parsedQty
                    : parsedQty - material.stockQty;

        if (qtyDelta === 0) {
            setErrorMsg('A variação de estoque não pode ser zero.');
            return;
        }

        const trimmedReason = reason.trim();
        if (trimmedReason.length < 3) {
            setErrorMsg('Informe o motivo do ajuste (mínimo 3 caracteres).');
            return;
        }

        setErrorMsg(null);
        try {
            await adjustStock.mutateAsync({
                id: material.id,
                payload: {
                    qtyDelta,
                    reason: trimmedReason,
                },
            });
            onClose();
        } catch (err) {
            setErrorMsg(
                err instanceof ApiError
                    ? err.message
                    : 'Não foi possível ajustar o estoque.',
            );
        }
    };

    return (
        <Dialog open={Boolean(material)} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="bg-white text-neutral-900 sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                        <Package className="h-5 w-5 text-[#EC268F]" />
                        Ajustar Estoque
                    </DialogTitle>
                    <DialogDescription className="text-neutral-500">
                        Registre entrada de compra, baixa manual ou inventário de{' '}
                        <strong className="text-neutral-800">{material?.name}</strong>.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {errorMsg && (
                        <div
                            role="alert"
                            className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                        >
                            {errorMsg}
                        </div>
                    )}

                    <div className="flex items-center justify-between rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs">
                        <span className="text-neutral-500">Saldo atual</span>
                        <span className="font-mono text-sm font-semibold text-neutral-900">
                            {material ? numberFormatter.format(material.stockQty) : '0'}{' '}
                            {material?.consumptionUnit}
                        </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                        {(['ENTRADA', 'SAIDA', 'AJUSTE'] as const).map((op) => (
                            <button
                                key={op}
                                type="button"
                                onClick={() => setOperation(op)}
                                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${operation === op
                                        ? 'border-[#EC268F] bg-[#EC268F]/10 text-[#EC268F]'
                                        : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
                                    }`}
                            >
                                {op === 'ENTRADA'
                                    ? '+ Entrada'
                                    : op === 'SAIDA'
                                        ? '− Saída'
                                        : 'Definir Saldo'}
                            </button>
                        ))}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="stock-qty" className="text-neutral-700">
                            {operation === 'AJUSTE'
                                ? `Novo Saldo (${material?.consumptionUnit ?? ''}) *`
                                : `Quantidade (${material?.consumptionUnit ?? ''}) *`}
                        </Label>
                        <Input
                            id="stock-qty"
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="Ex.: 500"
                            value={quantity}
                            onChange={(e) => setQuantity(e.target.value)}
                            className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                        />
                        {material && quantity !== '' && Number.isFinite(parsedQty) && (
                            <p
                                className={`text-xs font-medium ${projectedBalance <= material.minStockQty
                                        ? 'text-amber-700'
                                        : 'text-emerald-700'
                                    }`}
                            >
                                Saldo previsto: {numberFormatter.format(projectedBalance)}{' '}
                                {material.consumptionUnit} (mín.{' '}
                                {numberFormatter.format(material.minStockQty)})
                            </p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="stock-reason" className="text-neutral-700">
                            Motivo / Nota Fiscal *
                        </Label>
                        <Input
                            id="stock-reason"
                            placeholder="Ex.: NF 4821 fornecedor / conferência mensal"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                        />
                    </div>

                    <DialogFooter className="pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                            disabled={adjustStock.isPending}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            disabled={adjustStock.isPending}
                            className="bg-[#EC268F] font-semibold text-white hover:bg-[#d41e7e]"
                        >
                            {adjustStock.isPending ? 'Aplicando...' : 'Confirmar Movimentação'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}