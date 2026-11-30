'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
    ChevronLeft,
    ChevronRight,
    Clock,
    Cpu,
    KeyRound,
    LayoutGrid,
    List,
    Search,
    UserCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { PinModal, type VerifiedPinOperator } from '../../../components/shared/pin-modal';
import { useAuth } from '../../../hooks/use-auth';

type ProductionStage =
    | 'FILA_ARTE'
    | 'AGUARDANDO_APROVACAO'
    | 'PRE_IMPRESSAO'
    | 'EM_PRODUCAO'
    | 'ACABAMENTO'
    | 'QUALIDADE'
    | 'EXPEDICAO';

interface ProductionOsItem {
    id: string;
    osCode: number;
    customerName: string;
    productTitle: string;
    quantity: number;
    substrateSpec: string;
    machineName: string;
    operatorName: string;
    dueLabel: string;
    isUrgent: boolean;
    stage: ProductionStage;
}

const KANBAN_COLUMNS: ReadonlyArray<{
    key: ProductionStage;
    label: string;
    dotClass: string;
}> = [
        { key: 'FILA_ARTE', label: 'Fila de Arte', dotClass: 'bg-slate-400' },
        { key: 'AGUARDANDO_APROVACAO', label: 'Aguardando Aprovação', dotClass: 'bg-amber-400' },
        { key: 'PRE_IMPRESSAO', label: 'Pré-Impressão', dotClass: 'bg-sky-500' },
        { key: 'EM_PRODUCAO', label: 'Em Produção', dotClass: 'bg-[#EC268F]' },
        { key: 'ACABAMENTO', label: 'Acabamento', dotClass: 'bg-purple-500' },
        { key: 'QUALIDADE', label: 'Qualidade', dotClass: 'bg-teal-500' },
        { key: 'EXPEDICAO', label: 'Expedição', dotClass: 'bg-emerald-500' },
    ];

// Dados técnicos demonstrativos até a entrega da API de Ordens de Serviço (Issue #9) — estritamente sem valores financeiros (RN07)
const INITIAL_OS_ITEMS: ProductionOsItem[] = [
    {
        id: 'os-4820',
        osCode: 4820,
        customerName: 'Construtora Horizonte LTDA',
        productTitle: 'Cartão de Visita 90×50mm 4×4',
        quantity: 1000,
        substrateSpec: 'Couchê 300g • Laminação Fosca',
        machineName: 'Konica Minolta C360i',
        operatorName: 'Operador de Máquina Teste',
        dueLabel: 'Hoje, 17:00',
        isUrgent: true,
        stage: 'EM_PRODUCAO',
    },
    {
        id: 'os-4821',
        osCode: 4821,
        customerName: 'Clínica Vida Plena',
        productTitle: 'Receituário A5 1×0 (Bloco 100 fls)',
        quantity: 20,
        substrateSpec: 'Offset 90g • Blocado',
        machineName: 'Epson WF-C5390',
        operatorName: 'Arte-Finalista Teste',
        dueLabel: 'Amanhã, 11:00',
        isUrgent: false,
        stage: 'PRE_IMPRESSAO',
    },
    {
        id: 'os-4822',
        osCode: 4822,
        customerName: 'Auto Peças Planalto',
        productTitle: 'Banner Lona 120×80cm',
        quantity: 4,
        substrateSpec: 'Lona 440g • Bainha + Ilhós',
        machineName: 'Plotter Eco-Solvente 1600mm',
        operatorName: 'Operador de Máquina Teste',
        dueLabel: 'Hoje, 18:00',
        isUrgent: true,
        stage: 'ACABAMENTO',
    },
    {
        id: 'os-4823',
        osCode: 4823,
        customerName: 'Padaria Pão Quente',
        productTitle: 'Flyer A5 Promocional 4×4',
        quantity: 2500,
        substrateSpec: 'Couchê 150g • Refile',
        machineName: 'Konica Minolta C360i',
        operatorName: 'Arte-Finalista Teste',
        dueLabel: '30/11, 14:00',
        isUrgent: false,
        stage: 'AGUARDANDO_APROVACAO',
    },
    {
        id: 'os-4824',
        osCode: 4824,
        customerName: 'Escritório Silva & Associados',
        productTitle: 'Papel Timbrado A4 4×0',
        quantity: 500,
        substrateSpec: 'Offset 90g',
        machineName: 'Epson WF-C5390',
        operatorName: 'Arte-Finalista Teste',
        dueLabel: '01/12, 10:00',
        isUrgent: false,
        stage: 'FILA_ARTE',
    },
    {
        id: 'os-4825',
        osCode: 4825,
        customerName: 'Café Cerrado',
        productTitle: 'Rótulo Adesivo Vinil 60×60mm',
        quantity: 1000,
        substrateSpec: 'Adesivo Vinil • Meio Corte',
        machineName: 'Plotter Eco-Solvente 1600mm',
        operatorName: 'Operador de Máquina Teste',
        dueLabel: 'Hoje, 16:30',
        isUrgent: false,
        stage: 'QUALIDADE',
    },
    {
        id: 'os-4826',
        osCode: 4826,
        customerName: 'Colégio Futuro',
        productTitle: 'Pastas com Bolsa 4×0',
        quantity: 300,
        substrateSpec: 'Supremo 250g • Vinco',
        machineName: 'Guilhotina Industrial',
        operatorName: 'Operador de Máquina Teste',
        dueLabel: 'Pronto p/ Retirada',
        isUrgent: false,
        stage: 'EXPEDICAO',
    },
];

function ProducaoContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { user } = useAuth();

    const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
    const [search, setSearch] = useState('');
    const [onlyMine, setOnlyMine] = useState(searchParams.get('view') === 'meus-trabalhos');
    const [osItems, setOsItems] = useState<ProductionOsItem[]>(INITIAL_OS_ITEMS);
    const [pinModalOpen, setPinModalOpen] = useState(false);
    const [activeOperator, setActiveOperator] = useState<VerifiedPinOperator | null>(null);

    useEffect(() => {
        setOnlyMine(searchParams.get('view') === 'meus-trabalhos');
    }, [searchParams]);

    useEffect(() => {
        if (searchParams.get('trocar-operador') === '1') {
            setPinModalOpen(true);
        }
    }, [searchParams]);

    const currentOperatorName = activeOperator?.name ?? user?.name ?? 'Operador';
    const currentOperatorRole = activeOperator?.roleName ?? user?.role ?? 'FÁBRICA';

    const filteredItems = useMemo(() => {
        const term = search.trim().toLowerCase();
        return osItems.filter((item) => {
            if (onlyMine && item.operatorName.toLowerCase() !== currentOperatorName.toLowerCase()) {
                return false;
            }
            if (!term) return true;
            return (
                String(item.osCode).includes(term) ||
                item.customerName.toLowerCase().includes(term) ||
                item.productTitle.toLowerCase().includes(term) ||
                item.machineName.toLowerCase().includes(term)
            );
        });
    }, [osItems, onlyMine, currentOperatorName, search]);

    const moveStage = (osId: string, direction: -1 | 1) => {
        setOsItems((prev) =>
            prev.map((item) => {
                if (item.id !== osId) return item;
                const idx = KANBAN_COLUMNS.findIndex((col) => col.key === item.stage);
                const nextCol = KANBAN_COLUMNS[idx + direction];
                if (!nextCol) return item;
                return { ...item, stage: nextCol.key };
            }),
        );
    };

    const setExactStage = (osId: string, stage: ProductionStage) => {
        setOsItems((prev) => prev.map((item) => (item.id === osId ? { ...item, stage } : item)));
    };

    const handleClosePinModal = (open: boolean) => {
        setPinModalOpen(open);
        if (!open && searchParams.get('trocar-operador') === '1') {
            router.replace(onlyMine ? '/producao?view=meus-trabalhos' : '/producao');
        }
    };

    return (
        <div className="space-y-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
                            Quadro de Produção (PCP)
                        </h1>
                        <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                            Visão Técnica Blindada
                        </Badge>
                    </div>
                    <p className="text-sm text-neutral-500">
                        Acompanhamento de Ordens de Serviço por estágio produtivo, máquina e prazo.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs shadow-sm">
                        <UserCheck className="h-4 w-4 text-[#EC268F]" />
                        <div>
                            <p className="font-semibold text-neutral-900">{currentOperatorName}</p>
                            <p className="text-[11px] text-neutral-500">{currentOperatorRole}</p>
                        </div>
                    </div>

                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setPinModalOpen(true)}
                        className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                    >
                        <KeyRound className="mr-1.5 h-4 w-4" />
                        Trocar Operador (PIN)
                    </Button>
                </div>
            </div>

            {/* Barra de filtros e alternância Kanban / Lista */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm md:flex-row md:items-center">
                <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative flex-1 max-w-md">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar por OS, cliente, produto ou máquina..."
                            className="border-neutral-300 bg-white pl-9 text-neutral-900 focus-visible:ring-[#EC268F]"
                        />
                    </div>

                    <Button
                        type="button"
                        variant={onlyMine ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setOnlyMine((prev) => !prev)}
                        className={onlyMine ? 'bg-[#EC268F] text-white hover:bg-[#d41e7e]' : ''}
                    >
                        Meus Trabalhos
                    </Button>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className="rounded-md bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-600">
                        {filteredItems.length} {filteredItems.length === 1 ? 'OS' : 'OSs'}
                    </span>

                    <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-100 p-1">
                        <button
                            type="button"
                            onClick={() => setViewMode('kanban')}
                            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${viewMode === 'kanban'
                                ? 'bg-white text-neutral-900 shadow-sm'
                                : 'text-neutral-600 hover:text-neutral-900'
                                }`}
                        >
                            <LayoutGrid className="h-3.5 w-3.5" />
                            Kanban
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('list')}
                            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${viewMode === 'list'
                                ? 'bg-white text-neutral-900 shadow-sm'
                                : 'text-neutral-600 hover:text-neutral-900'
                                }`}
                        >
                            <List className="h-3.5 w-3.5" />
                            Lista
                        </button>
                    </div>
                </div>
            </div>

            {/* Visão Kanban — 7 colunas com scroll horizontal */}
            {viewMode === 'kanban' ? (
                <div className="overflow-x-auto pb-3">
                    <div className="flex min-w-max gap-4">
                        {KANBAN_COLUMNS.map((column, colIndex) => {
                            const items = filteredItems.filter((item) => item.stage === column.key);
                            return (
                                <section
                                    key={column.key}
                                    className="flex w-72 shrink-0 flex-col rounded-xl border border-neutral-200 bg-neutral-50/90"
                                >
                                    <header className="flex items-center justify-between border-b border-neutral-200 px-3.5 py-3">
                                        <div className="flex items-center gap-2">
                                            <span className={`h-2.5 w-2.5 rounded-full ${column.dotClass}`} />
                                            <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-800">
                                                {column.label}
                                            </h2>
                                        </div>
                                        <Badge variant="secondary" className="font-mono text-xs">
                                            {items.length}
                                        </Badge>
                                    </header>

                                    <div className="flex-1 space-y-2.5 p-2.5">
                                        {items.length === 0 ? (
                                            <div className="rounded-lg border border-dashed border-neutral-200 p-4 text-center text-xs text-neutral-400">
                                                Nenhuma OS neste estágio
                                            </div>
                                        ) : (
                                            items.map((item) => (
                                                <article
                                                    key={item.id}
                                                    className="space-y-2.5 rounded-lg border border-neutral-200 bg-white p-3 shadow-xs"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="font-mono text-xs font-bold text-[#EC268F]">
                                                            OS #{item.osCode}
                                                        </span>
                                                        <span
                                                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${item.isUrgent
                                                                ? 'bg-red-50 text-red-700'
                                                                : 'bg-neutral-100 text-neutral-600'
                                                                }`}
                                                        >
                                                            <Clock className="h-3 w-3" />
                                                            {item.dueLabel}
                                                        </span>
                                                    </div>

                                                    <div>
                                                        <p className="text-sm font-semibold leading-snug text-neutral-900">
                                                            {item.productTitle}
                                                        </p>
                                                        <p className="mt-0.5 truncate text-xs text-neutral-500">
                                                            {item.customerName}
                                                        </p>
                                                    </div>

                                                    <div className="space-y-1 rounded-md bg-neutral-50 p-2 text-[11px] text-neutral-600">
                                                        <p className="font-medium text-neutral-800">
                                                            Qtd: {item.quantity} • {item.substrateSpec}
                                                        </p>
                                                        <p className="flex items-center gap-1 truncate">
                                                            <Cpu className="h-3 w-3 shrink-0 text-neutral-400" />
                                                            {item.machineName}
                                                        </p>
                                                    </div>

                                                    <div className="flex items-center justify-between border-t border-neutral-100 pt-2">
                                                        <span className="truncate text-[11px] text-neutral-500">
                                                            {item.operatorName}
                                                        </span>
                                                        <div className="flex items-center gap-1">
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-7 w-7"
                                                                disabled={colIndex === 0}
                                                                onClick={() => moveStage(item.id, -1)}
                                                                aria-label="Voltar estágio"
                                                            >
                                                                <ChevronLeft className="h-4 w-4" />
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-7 w-7"
                                                                disabled={colIndex === KANBAN_COLUMNS.length - 1}
                                                                onClick={() => moveStage(item.id, 1)}
                                                                aria-label="Avançar estágio"
                                                            >
                                                                <ChevronRight className="h-4 w-4" />
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </article>
                                            ))
                                        )}
                                    </div>
                                </section>
                            );
                        })}
                    </div>
                </div>
            ) : (
                /* Visão Lista */
                <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
                    <Table>
                        <TableHeader className="bg-neutral-50">
                            <TableRow>
                                <TableHead>OS</TableHead>
                                <TableHead>Produto / Especificação</TableHead>
                                <TableHead>Cliente</TableHead>
                                <TableHead>Máquina</TableHead>
                                <TableHead>Operador</TableHead>
                                <TableHead>Prazo</TableHead>
                                <TableHead>Estágio</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredItems.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="py-8 text-center text-sm text-neutral-500">
                                        Nenhuma OS encontrada com os filtros atuais.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredItems.map((item) => (
                                    <TableRow key={item.id}>
                                        <TableCell className="font-mono text-xs font-bold text-[#EC268F]">
                                            #{item.osCode}
                                        </TableCell>
                                        <TableCell>
                                            <div className="font-semibold text-neutral-900">{item.productTitle}</div>
                                            <div className="text-xs text-neutral-500">
                                                Qtd: {item.quantity} • {item.substrateSpec}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm text-neutral-700">{item.customerName}</TableCell>
                                        <TableCell className="text-sm text-neutral-700">{item.machineName}</TableCell>
                                        <TableCell className="text-sm text-neutral-600">{item.operatorName}</TableCell>
                                        <TableCell>
                                            <span
                                                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium ${item.isUrgent
                                                    ? 'bg-red-50 text-red-700'
                                                    : 'bg-neutral-100 text-neutral-700'
                                                    }`}
                                            >
                                                {item.dueLabel}
                                            </span>
                                        </TableCell>
                                        <TableCell>
                                            <select
                                                aria-label={`Estágio da OS ${item.osCode}`}
                                                value={item.stage}
                                                onChange={(e) => setExactStage(item.id, e.target.value as ProductionStage)}
                                                className="h-9 rounded-md border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-800 focus:border-[#EC268F] focus:outline-none"
                                            >
                                                {KANBAN_COLUMNS.map((col) => (
                                                    <option key={col.key} value={col.key}>
                                                        {col.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            )}

            <PinModal
                open={pinModalOpen}
                onOpenChange={handleClosePinModal}
                title="Trocar Operador no Posto (PIN)"
                description="Digite o PIN do operador que assumirá o terminal de produção."
                onVerified={(operator) => setActiveOperator(operator)}
            />
        </div>
    );
}

/**
 * Quadro de Produção (`/producao`) compatível com o Shell B (Chão de Fábrica) e Shell A.
 * Alterna entre Kanban de 7 colunas com scroll horizontal e Lista, com troca de operador por PIN e zero valores financeiros.
 */
export default function ProducaoPage() {
    return (
        <Suspense fallback={<div className="p-6 text-sm text-neutral-500">Carregando quadro de produção...</div>}>
            <ProducaoContent />
        </Suspense>
    );
}
