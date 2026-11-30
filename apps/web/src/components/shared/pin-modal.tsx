'use client';

import React, { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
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
import { ApiError, apiRequest } from '../../lib/api-client';

/** Identidade do colaborador retornada por `POST /auth/verify-pin`. */
export interface VerifiedPinOperator {
    id: string;
    name: string;
    roleName: string;
}

interface VerifyPinResponse {
    authorized: boolean;
    authorizedBy: VerifiedPinOperator;
}

interface PinModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title?: string;
    description?: string;
    onVerified: (operator: VerifiedPinOperator) => void;
}

/**
 * Modal transversal de autorização por PIN (`POST /auth/verify-pin`).
 * Usado para troca rápida de operador no chão de fábrica e liberação de alçada comercial.
 */
export function PinModal({
    open,
    onOpenChange,
    title = 'Validação por PIN',
    description = 'Informe o PIN numérico do operador ou gerente para autorizar a ação.',
    onVerified,
}: PinModalProps) {
    const [pin, setPin] = useState('');
    const [managerEmail, setManagerEmail] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        if (!open) return;
        setPin('');
        setManagerEmail('');
        setErrorMsg(null);
    }, [open]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const cleanPin = pin.trim();
        if (cleanPin.length < 4) {
            setErrorMsg('Informe um PIN com pelo menos 4 dígitos.');
            return;
        }

        setErrorMsg(null);
        setSubmitting(true);
        try {
            const response = await apiRequest<VerifyPinResponse>('/auth/verify-pin', {
                method: 'POST',
                body: {
                    pin: cleanPin,
                    ...(managerEmail.trim() ? { managerEmail: managerEmail.trim() } : {}),
                },
            });

            if (!response?.authorized || !response.authorizedBy) {
                setErrorMsg('PIN não autorizado.');
                return;
            }

            onVerified(response.authorizedBy);
            onOpenChange(false);
        } catch (err) {
            setErrorMsg(
                err instanceof ApiError
                    ? err.message
                    : 'Não foi possível validar o PIN no servidor.',
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="bg-white text-neutral-900 sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                        <KeyRound className="h-5 w-5 text-[#EC268F]" />
                        {title}
                    </DialogTitle>
                    <DialogDescription className="text-neutral-500">{description}</DialogDescription>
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

                    <div className="space-y-1.5">
                        <Label htmlFor="pin-code" className="text-neutral-700">
                            PIN Numérico *
                        </Label>
                        <Input
                            id="pin-code"
                            type="password"
                            inputMode="numeric"
                            autoFocus
                            maxLength={8}
                            placeholder="••••"
                            value={pin}
                            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                            className="border-neutral-300 bg-white text-center font-mono text-lg tracking-widest focus-visible:ring-[#EC268F]"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="pin-email" className="text-neutral-700">
                            E-mail do colaborador (opcional)
                        </Label>
                        <Input
                            id="pin-email"
                            type="email"
                            placeholder="Deixe vazio para identificar automaticamente pelo PIN"
                            value={managerEmail}
                            onChange={(e) => setManagerEmail(e.target.value)}
                            className="border-neutral-300 bg-white text-sm focus-visible:ring-[#EC268F]"
                        />
                    </div>

                    <DialogFooter className="pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={submitting}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            disabled={submitting}
                            className="bg-[#EC268F] font-semibold text-white hover:bg-[#d41e7e]"
                        >
                            {submitting ? 'Validando...' : 'Confirmar PIN'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
