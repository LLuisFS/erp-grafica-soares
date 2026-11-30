'use client';

import React from 'react';
import { Badge } from '@/components/ui/badge';

interface StatusBadgeProps {
    active: boolean;
    deactivatedAt?: string | Date | null;
}

export function StatusBadge({ active, deactivatedAt }: StatusBadgeProps) {
    const formattedDate = deactivatedAt
        ? new Date(deactivatedAt).toLocaleDateString('pt-BR')
        : null;

    if (active) {
        return (
            <Badge
                variant="outline"
                className="border-emerald-200 bg-emerald-50 font-medium text-emerald-700"
            >
                • Ativo
            </Badge>
        );
    }

    return (
        <Badge
            variant="outline"
            title={formattedDate ? `Inativo desde ${formattedDate}` : 'Registro inativo'}
            className="border-neutral-300 bg-neutral-100 font-medium text-neutral-600"
        >
            • Inativo{formattedDate ? ` (${formattedDate})` : ''}
        </Badge>
    );
}