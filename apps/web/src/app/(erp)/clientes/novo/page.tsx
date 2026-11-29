'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CustomerForm } from '../../../../components/customers/customer-form';

export default function NovoClientePage() {
    const router = useRouter();

    return (
        <div className="mx-auto max-w-4xl space-y-5">
            <div className="flex items-center justify-between gap-4">
                <div>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => router.push('/clientes')}
                        className="mb-1 -ml-2 text-neutral-600 hover:text-neutral-900"
                    >
                        <ArrowLeft className="mr-1.5 h-4 w-4" />
                        Voltar para Clientes
                    </Button>
                    <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
                        Novo Cliente
                    </h1>
                    <p className="text-sm text-neutral-500">
                        Cadastro rápido com dados fiscais, endereço para NF e telefones extras.
                    </p>
                </div>
            </div>

            <CustomerForm
                onSuccess={({ reactivated }) => {
                    if (!reactivated) {
                        router.push('/clientes');
                    }
                }}
                onCancel={() => router.push('/clientes')}
            />
        </div>
    );
}