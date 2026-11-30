'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
    Building2,
    ClipboardList,
    Cog,
    FileSpreadsheet,
    FolderKanban,
    Home,
    KeyRound,
    Layers,
    LogOut,
    MessageSquare,
    PanelLeftClose,
    PanelLeftOpen,
    Plus,
    Printer,
    Search,
    Scissors,
    ShieldCheck,
    Users,
    Wrench,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '../../hooks/use-auth';

interface NavItem {
    label: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    requiresEngineering?: boolean;
    requiresAdminOrManager?: boolean;
    badgeCount?: number;
}

const COMMERCIAL_NAV: NavItem[] = [
    { label: 'Início', href: '/', icon: Home },
    { label: 'Atendimento', href: '/atendimento', icon: MessageSquare, badgeCount: 1 },
    { label: 'Orçamentos', href: '/orcamentos', icon: FileSpreadsheet },
    { label: 'Clientes', href: '/clientes', icon: Users },
];

const PRODUCTION_NAV: NavItem[] = [
    { label: 'Quadro de OS', href: '/producao', icon: FolderKanban },
    { label: 'Layouts de Impressão', href: '/producao/layouts', icon: Printer },
];

const ENGINEERING_NAV: NavItem[] = [
    {
        label: 'Tabelas de Preço',
        href: '/engenharia/tabelas-preco',
        icon: Layers,
        requiresEngineering: true,
    },
    {
        label: 'Máquinas',
        href: '/engenharia/maquinas',
        icon: Cog,
        requiresEngineering: true,
    },
    {
        label: 'Materiais',
        href: '/engenharia/materiais',
        icon: Wrench,
        requiresEngineering: true,
    },
    {
        label: 'Acabamentos',
        href: '/engenharia/acabamentos',
        icon: Scissors,
        requiresEngineering: true,
    },
    {
        label: 'Gabaritos',
        href: '/engenharia/gabaritos',
        icon: ClipboardList,
        requiresEngineering: true,
    },
];

const SYSTEM_NAV: NavItem[] = [
    {
        label: 'Equipe e Cargos',
        href: '/configuracoes/equipe',
        icon: ShieldCheck,
        requiresAdminOrManager: true,
    },
];

/**
 * Layout autenticado do grupo `(erp)` com seleção automática de shell por cargo:
 * Shell A (Comercial & Gestão, com sidebar fixa em `h-screen`) e Shell B (Chão de Fábrica isolado pela RN07).
 */
export default function ErpLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();
    const { user, isAuthenticated, isHydrated, isFactoryRole, hasPermission, logout } = useAuth();
    const [collapsed, setCollapsed] = useState(false);
    const [globalSearch, setGlobalSearch] = useState('');

    useEffect(() => {
        if (!isHydrated) return;
        if (!isAuthenticated) {
            router.replace('/login');
            return;
        }
        if (isFactoryRole && pathname === '/') {
            router.replace('/producao');
        }
    }, [isHydrated, isAuthenticated, isFactoryRole, pathname, router]);

    if (!isHydrated || !isAuthenticated) {
        return null;
    }

    const canViewEngineering =
        user?.role === 'ADMIN' ||
        user?.role === 'GERENTE' ||
        hasPermission('engineering.view' as never);

    const canManageTeam = user?.role === 'ADMIN' || user?.role === 'GERENTE';

    const isActivePath = (href: string) => {
        if (href === '/') return pathname === '/';
        return pathname === href || pathname.startsWith(`${href}/`);
    };

    // Shell B — Chão de Fábrica (zero valores financeiros, troca de operador por PIN)
    if (isFactoryRole) {
        return (
            <div className="min-h-screen bg-neutral-100 text-neutral-900">
                <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-neutral-800 bg-black px-4 text-white lg:px-6">
                    <div className="flex items-center gap-6">
                        <div className="flex items-center gap-2.5">
                            <img
                                src="/brand/logotipo.svg"
                                alt="Gráfica Soares"
                                className="h-7 w-auto object-contain"
                            />
                            <span className="rounded bg-[#EC268F] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                                Fábrica
                            </span>
                        </div>

                        <nav className="flex items-center gap-2">
                            <Link
                                href="/producao"
                                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${pathname === '/producao'
                                    ? 'bg-[#EC268F] text-white'
                                    : 'text-neutral-300 hover:bg-neutral-800 hover:text-white'
                                    }`}
                            >
                                Fila de Produção
                            </Link>
                            <Link
                                href="/producao?view=meus-trabalhos"
                                className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-300 transition hover:bg-neutral-800 hover:text-white"
                            >
                                Meus Trabalhos
                            </Link>
                        </nav>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="hidden text-right sm:block">
                            <p className="text-xs font-semibold text-white">{user?.name}</p>
                            <p className="text-[11px] text-neutral-400">{user?.role}</p>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="border-amber-400/50 bg-amber-400/10 text-amber-300 hover:bg-amber-400/20 hover:text-amber-200"
                            onClick={() => router.push('/producao?trocar-operador=1')}
                        >
                            <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                            Trocar Operador (PIN)
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={logout}
                            aria-label="Sair"
                            className="text-neutral-300 hover:bg-neutral-800 hover:text-white"
                        >
                            <LogOut className="h-4 w-4" />
                        </Button>
                    </div>
                </header>

                <main className="mx-auto max-w-[1600px] p-4 lg:p-6">{children}</main>
            </div>
        );
    }

    // Shell A — Comercial & Gestão
    return (
        <div className="flex min-h-screen bg-neutral-100 text-neutral-900">
            <aside
                className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-neutral-800 bg-black text-white transition-all duration-200 ${collapsed ? 'w-20' : 'w-64'
                    }`}
            >
                <div className="flex h-16 shrink-0 items-center justify-between border-b border-neutral-800 px-4">
                    <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
                        <img
                            src={collapsed ? '/brand/logo-magenta.svg' : '/brand/logotipo.svg'}
                            alt="Gráfica Soares"
                            className={collapsed ? 'h-8 w-8 object-contain' : 'h-7 w-auto object-contain'}
                        />
                        {!collapsed && (
                            <span className="rounded bg-[#EC268F] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                                ERP
                            </span>
                        )}
                    </Link>

                    <button
                        type="button"
                        onClick={() => setCollapsed((prev) => !prev)}
                        aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
                        className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-800 hover:text-white"
                    >
                        {collapsed ? (
                            <PanelLeftOpen className="h-4 w-4" />
                        ) : (
                            <PanelLeftClose className="h-4 w-4" />
                        )}
                    </button>
                </div>

                <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-3">
                        <div>
                            {!collapsed && (
                                <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                                    Comercial
                                </p>
                            )}
                            <ul className="space-y-1">
                                {COMMERCIAL_NAV.map((item) => {
                                    const Icon = item.icon;
                                    const active = isActivePath(item.href);
                                    return (
                                        <li key={item.href}>
                                            <Link
                                                href={item.href}
                                                className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition ${active
                                                    ? 'bg-[#EC268F] text-white'
                                                    : 'text-neutral-300 hover:bg-neutral-800 hover:text-white'
                                                    }`}
                                            >
                                                <span className="flex items-center gap-2.5 truncate">
                                                    <Icon className="h-4 w-4 shrink-0" />
                                                    {!collapsed && <span className="truncate">{item.label}</span>}
                                                </span>
                                                {!collapsed && typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                                                    <span className="rounded-full bg-[#EC268F]/25 px-2 py-0.5 text-xs font-semibold text-white">
                                                        {item.badgeCount}
                                                    </span>
                                                )}
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>

                        <div>
                            {!collapsed && (
                                <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                                    Produção
                                </p>
                            )}
                            <ul className="space-y-1">
                                {PRODUCTION_NAV.map((item) => {
                                    const Icon = item.icon;
                                    const active = isActivePath(item.href);
                                    return (
                                        <li key={item.href}>
                                            <Link
                                                href={item.href}
                                                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition ${active
                                                    ? 'bg-[#EC268F] text-white'
                                                    : 'text-neutral-300 hover:bg-neutral-800 hover:text-white'
                                                    }`}
                                            >
                                                <Icon className="h-4 w-4 shrink-0" />
                                                {!collapsed && <span className="truncate">{item.label}</span>}
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>

                        {canViewEngineering && (
                            <div>
                                {!collapsed && (
                                    <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                                        Engenharia
                                    </p>
                                )}
                                <ul className="space-y-1">
                                    {ENGINEERING_NAV.map((item) => {
                                        const Icon = item.icon;
                                        const active = isActivePath(item.href);
                                        return (
                                            <li key={item.href}>
                                                <Link
                                                    href={item.href}
                                                    className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition ${active
                                                        ? 'bg-[#EC268F] text-white'
                                                        : 'text-neutral-300 hover:bg-neutral-800 hover:text-white'
                                                        }`}
                                                >
                                                    <Icon className="h-4 w-4 shrink-0" />
                                                    {!collapsed && <span className="truncate">{item.label}</span>}
                                                </Link>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}

                        {canManageTeam && (
                            <div>
                                {!collapsed && (
                                    <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                                        Sistema
                                    </p>
                                )}
                                <ul className="space-y-1">
                                    {SYSTEM_NAV.map((item) => {
                                        const Icon = item.icon;
                                        const active = isActivePath(item.href);
                                        return (
                                            <li key={item.href}>
                                                <Link
                                                    href={item.href}
                                                    className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition ${active
                                                        ? 'bg-[#EC268F] text-white'
                                                        : 'text-neutral-300 hover:bg-neutral-800 hover:text-white'
                                                        }`}
                                                >
                                                    <Icon className="h-4 w-4 shrink-0" />
                                                    {!collapsed && <span className="truncate">{item.label}</span>}
                                                </Link>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}
                    </div>

                <div className="shrink-0 border-t border-neutral-800 p-3">
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-neutral-900 p-2">
                        <div className="flex items-center gap-2.5 overflow-hidden">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EC268F] text-xs font-bold text-white">
                                {(user?.name || 'GS').slice(0, 2).toUpperCase()}
                            </div>
                            {!collapsed && (
                                <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold text-white">
                                        {user?.name || 'Usuário'}
                                    </p>
                                    <p className="truncate text-[11px] text-neutral-400">
                                        {user?.role || 'EQUIPE'}
                                    </p>
                                </div>
                            )}
                        </div>
                        {!collapsed && (
                            <button
                                type="button"
                                onClick={logout}
                                aria-label="Sair"
                                className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-800 hover:text-white"
                            >
                                <LogOut className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                </div>
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-neutral-200 bg-white px-4 lg:px-6">
                    <div className="flex items-center gap-2 text-sm text-neutral-500">
                        <Building2 className="h-4 w-4 text-[#EC268F]" />
                        <span className="font-medium text-neutral-800">Gráfica Soares</span>
                        <span>/</span>
                        <span className="truncate capitalize text-neutral-500">
                            {pathname === '/' ? 'Início' : pathname.replace(/^\//, '').replace(/\//g, ' › ')}
                        </span>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="relative hidden w-72 md:block">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                            <Input
                                value={globalSearch}
                                onChange={(e) => setGlobalSearch(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && globalSearch.trim()) {
                                        router.push(`/clientes?search=${encodeURIComponent(globalSearch.trim())}`);
                                    }
                                }}
                                placeholder="Buscar cliente, CPF/CNPJ, tel..."
                                className="h-9 border-neutral-300 bg-neutral-50 pl-9 text-sm text-neutral-900 focus-visible:ring-[#EC268F]"
                            />
                        </div>

                        <Button
                            type="button"
                            onClick={() => router.push('/orcamentos/novo')}
                            className="h-9 bg-[#EC268F] text-sm font-semibold text-white hover:bg-[#d41e7e]"
                        >
                            <Plus className="mr-1.5 h-4 w-4" />
                            Novo Orçamento
                        </Button>
                    </div>
                </header>

                <main className="flex-1 p-4 lg:p-6">{children}</main>
            </div>
        </div>
    );
}