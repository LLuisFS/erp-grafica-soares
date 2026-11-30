'use client';

import React, { useEffect, useState } from 'react';
import { Gauge } from 'lucide-react';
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
    useUpdateMachineOdometer,
    type Machine,
} from '../../hooks/use-machines';
import { ApiError } from '../../lib/api-client';

interface MachineOdometerModalProps {
    machine: Machine | null;
    onClose: () => void;
}

const numberFormatter = new Intl.NumberFormat('pt-BR');

export function MachineOdometerModal({
    machine,
    onClose,
}: MachineOdometerModalProps) {
    const updateOdometer = useUpdateMachineOdometer();
    const [value, setValue] = useState('');
    const [notes, setNotes] = useState('');
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        if (!machine) return;
        setValue(String(machine.currentOdometer));
        setNotes('');
        setErrorMsg(null);
    }, [machine]);

    const parsedValue = Number(value);
    const delta =
        machine && Number.isFinite(parsedValue)
            ? parsedValue - machine.currentOdometer
            : 0;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!machine) return;

        if (!Number.isInteger(parsedValue) || parsedValue < 0) {
            setErrorMsg('Informe uma leitura inteira válida maior ou igual a zero.');
            return;
        }

        if (parsedValue < machine.currentOdometer) {
            setErrorMsg(
                `A nova leitura (${numberFormatter.format(parsedValue)}) não pode ser menor que o hodômetro atual (${numberFormatter.format(machine.currentOdometer)}).`,
            );
            return;
        }

        setErrorMsg(null);
        try {
            await updateOdometer.mutateAsync({
                id: machine.id,
                payload: {
                    readingValue: parsedValue,
                },
            });
            onClose();
        } catch (err) {
            setErrorMsg(
                err instanceof ApiError
                    ? err.message
                    : 'Não foi possível atualizar o hodômetro.',
            );
        }
    };

    return (
        <Dialog open={Boolean(machine)} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="bg-white text-neutral-900 sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                        <Gauge className="h-5 w-5 text-[#EC268F]" />
                        Atualizar Hodômetro
                    </DialogTitle>
                    <DialogDescription className="text-neutral-500">
                        Registre a leitura atual do contador físico de{' '}
                        <strong className="text-neutral-800">{machine?.name}</strong>.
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
                        <span className="text-neutral-500">Leitura anterior registrada</span>
                        <span className="font-mono text-sm font-semibold text-neutral-900">
                            {machine ? numberFormatter.format(machine.currentOdometer) : '0'}
                        </span>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="odometer-reading" className="text-neutral-700">
                            Nova Leitura do Hodômetro *
                        </Label>
                        <Input
                            id="odometer-reading"
                            type="number"
                            step="1"
                            min={machine?.currentOdometer ?? 0}
                            value={value}
                            onChange={(e) => setValue(e.target.value)}
                            className="border-neutral-300 bg-white font-mono text-base focus-visible:ring-[#EC268F]"
                        />
                        {delta > 0 && (
                            <p className="text-xs font-medium text-emerald-700">
                                + {numberFormatter.format(delta)} cliques/unidades desde a última leitura
                            </p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="odometer-notes" className="text-neutral-700">
                            Observação (opcional)
                        </Label>
                        <Input
                            id="odometer-notes"
                            placeholder="Ex.: Fechamento mensal / troca de toner"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                        />
                    </div>

                    <DialogFooter className="pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                            disabled={updateOdometer.isPending}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            disabled={updateOdometer.isPending}
                            className="bg-[#EC268F] font-semibold text-white hover:bg-[#d41e7e]"
                        >
                            {updateOdometer.isPending ? 'Registrando...' : 'Salvar Leitura'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}