'use client';

import React, { useState } from 'react';
import { MoreHorizontal, Pencil, Power, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ApiError } from '../../lib/api-client';

export interface ExtraActionItem {
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
}

interface RowActionsMenuProps {
    entityLabel: string;
    itemName: string;
    active: boolean;
    canManage: boolean;
    canHardDelete?: boolean;
    onEdit?: () => void;
    onToggleStatus: (nextActive: boolean) => Promise<void> | void;
    onHardDelete?: () => Promise<void> | void;
    extraActions?: ExtraActionItem[];
}

export function RowActionsMenu({
    entityLabel,
    itemName,
    active,
    canManage,
    canHardDelete = false,
    onEdit,
    onToggleStatus,
    onHardDelete,
    extraActions = [],
}: RowActionsMenuProps) {
    const [confirmStatusOpen, setConfirmStatusOpen] = useState(false);
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const nextActive = !active;

    const handleConfirmStatus = async () => {
        setErrorMsg(null);
        setSubmitting(true);
        try {
            await onToggleStatus(nextActive);
            setConfirmStatusOpen(false);
        } catch (err) {
            setErrorMsg(
                err instanceof ApiError ? err.message : 'Não foi possível alterar o status.',
            );
        } finally {
            setSubmitting(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!onHardDelete) return;
        setErrorMsg(null);
        setSubmitting(true);
        try {
            await onHardDelete();
            setConfirmDeleteOpen(false);
        } catch (err) {
            if (err instanceof ApiError && err.status === 409) {
                setErrorMsg(
                    'Este registro possui vínculos históricos e não pode ser excluído fisicamente. Utilize a desativação para preservar a integridade dos dados.',
                );
            } else if (err instanceof ApiError) {
                setErrorMsg(err.message);
            } else {
                setErrorMsg('Não foi possível excluir o registro.');
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Ações para ${itemName}`}
                        className="h-8 w-8 text-neutral-600 hover:bg-neutral-100"
                    >
                        <MoreHorizontal className="h-4 w-4" />
                    </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" className="w-52">
                    {onEdit && canManage && (
                        <DropdownMenuItem onClick={onEdit} className="cursor-pointer">
                            <Pencil className="mr-2 h-4 w-4" />
                            Editar
                        </DropdownMenuItem>
                    )}

                    {extraActions.map((action) => (
                        <DropdownMenuItem
                            key={action.label}
                            onClick={action.onClick}
                            className="cursor-pointer"
                        >
                            {action.icon}
                            {action.label}
                        </DropdownMenuItem>
                    ))}

                    {canManage && (
                        <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                onClick={() => {
                                    setErrorMsg(null);
                                    setConfirmStatusOpen(true);
                                }}
                                className="cursor-pointer"
                            >
                                <Power className="mr-2 h-4 w-4" />
                                {active ? `Desativar ${entityLabel}` : `Reativar ${entityLabel}`}
                            </DropdownMenuItem>
                        </>
                    )}

                    {canHardDelete && onHardDelete && (
                        <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                onClick={() => {
                                    setErrorMsg(null);
                                    setConfirmDeleteOpen(true);
                                }}
                                className="cursor-pointer text-red-600 focus:text-red-600"
                            >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Excluir permanentemente
                            </DropdownMenuItem>
                        </>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>

            {/* Modal de confirmação: Desativar / Reativar (PATCH .../:id/status) */}
            <Dialog open={confirmStatusOpen} onOpenChange={setConfirmStatusOpen}>
                <DialogContent className="bg-white text-neutral-900">
                    <DialogHeader>
                        <DialogTitle>
                            {nextActive ? `Reativar ${entityLabel}` : `Desativar ${entityLabel}`}
                        </DialogTitle>
                        <DialogDescription className="text-neutral-500">
                            {nextActive
                                ? `Deseja reativar "${itemName}"? Ele voltará a aparecer nas seleções ativas.`
                                : `Deseja desativar "${itemName}"? O histórico será preservado e ele deixará de aparecer nas listagens padrão.`}
                        </DialogDescription>
                    </DialogHeader>

                    {errorMsg && (
                        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                            {errorMsg}
                        </div>
                    )}

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setConfirmStatusOpen(false)}
                            disabled={submitting}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="button"
                            onClick={handleConfirmStatus}
                            disabled={submitting}
                            className="bg-[#EC268F] text-white hover:bg-[#d41e7e]"
                        >
                            {submitting
                                ? 'Salvando...'
                                : nextActive
                                    ? 'Confirmar reativação'
                                    : 'Confirmar desativação'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modal de exclusão física (apenas ADMIN com permissão explícita) */}
            <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
                <DialogContent className="bg-white text-neutral-900">
                    <DialogHeader>
                        <DialogTitle className="text-red-600">Excluir permanentemente</DialogTitle>
                        <DialogDescription className="text-neutral-500">
                            Esta ação remove fisicamente <strong>{itemName}</strong> caso não haja
                            vínculos históricos. Se houver vínculos, a API retornará conflito (409).
                        </DialogDescription>
                    </DialogHeader>

                    {errorMsg && (
                        <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                            <p>{errorMsg}</p>
                            {active && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="border-red-300 bg-white text-red-700"
                                    onClick={() => {
                                        setConfirmDeleteOpen(false);
                                        setConfirmStatusOpen(true);
                                    }}
                                >
                                    Desativar em vez de excluir
                                </Button>
                            )}
                        </div>
                    )}

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setConfirmDeleteOpen(false)}
                            disabled={submitting}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={handleConfirmDelete}
                            disabled={submitting}
                        >
                            {submitting ? 'Excluindo...' : 'Excluir'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}