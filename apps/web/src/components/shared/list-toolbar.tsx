'use client';

import React from 'react';
import { Search } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface ListToolbarProps {
    search: string;
    onSearchChange: (value: string) => void;
    searchPlaceholder?: string;
    includeInactive: boolean;
    onIncludeInactiveChange: (checked: boolean) => void;
    totalCount: number;
    extraFilters?: React.ReactNode;
}

export function ListToolbar({
    search,
    onSearchChange,
    searchPlaceholder = 'Buscar...',
    includeInactive,
    onIncludeInactiveChange,
    totalCount,
    extraFilters,
}: ListToolbarProps) {
    return (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm md:flex-row md:items-center">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1 max-w-md">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <Input
                        value={search}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder={searchPlaceholder}
                        className="border-neutral-300 bg-white pl-9 text-neutral-900 focus-visible:ring-[#EC268F]"
                    />
                </div>
                {extraFilters}
            </div>

            <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="flex items-center space-x-2">
                    <Checkbox
                        id="show-inactive"
                        checked={includeInactive}
                        onCheckedChange={(checked) => onIncludeInactiveChange(checked === true)}
                    />
                    <Label
                        htmlFor="show-inactive"
                        className="cursor-pointer text-sm font-medium text-neutral-700"
                    >
                        Mostrar inativos
                    </Label>
                </div>

                <span className="rounded-md bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-600">
                    {totalCount} {totalCount === 1 ? 'item' : 'itens'}
                </span>
            </div>
        </div>
    );
}