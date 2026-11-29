'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { loginSchema, type LoginInput } from '@soares/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '../../hooks/use-auth';
import { ApiError } from '../../lib/api-client';

function LoginContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { login } = useAuth();
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<LoginInput>({
        resolver: zodResolver(loginSchema),
        defaultValues: {
            email: '',
            password: '',
        },
    });

    const onSubmit = async (values: LoginInput) => {
        setErrorMessage(null);
        setIsSubmitting(true);
        try {
            const authenticatedUser = await login(values);
            const nextUrl = searchParams.get('next');

            if (nextUrl && nextUrl.startsWith('/')) {
                router.push(nextUrl);
            } else if (
                authenticatedUser.role === 'OPERADOR_MAQUINA' ||
                authenticatedUser.role === 'ARTE_FINALISTA'
            ) {
                router.push('/producao');
            } else {
                router.push('/');
            }
        } catch (err) {
            if (err instanceof ApiError) {
                setErrorMessage(
                    err.status === 401 ? 'E-mail ou senha inválidos.' : err.message,
                );
            } else {
                setErrorMessage('Não foi possível conectar ao servidor.');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <main className="grid min-h-screen grid-cols-1 bg-neutral-100 text-neutral-900 lg:grid-cols-2">
            <section className="hidden flex-col justify-between bg-black p-10 text-white lg:flex">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <img
                            src="/brand/logotipo.svg"
                            alt="Gráfica Soares"
                            className="h-9 w-auto object-contain"
                        />
                        <span className="rounded bg-[#EC268F] px-2 py-0.5 text-[11px] font-bold uppercase text-white">
                            ERP
                        </span>
                    </div>
                    <img
                        src="/brand/logo-magenta.svg"
                        alt="Marca Gráfica Soares"
                        className="h-10 w-10 object-contain rounded-md"
                    />
                </div>

                <div className="space-y-4">
                    <span className="inline-flex items-center rounded-full border border-[#EC268F]/40 bg-[#EC268F]/15 px-3 py-1 text-xs font-medium text-[#EC268F]">
                        MVP Fase 1 • Blocos 1.1 a 1.4
                    </span>
                    <h1 className="max-w-lg text-4xl font-bold leading-tight tracking-tight">
                        Do atendimento no WhatsApp à saída da guilhotina, em um único fluxo.
                    </h1>
                    <p className="max-w-md text-sm leading-relaxed text-neutral-400">
                        Precificação multi-tiragem, isolamento financeiro rigoroso no chão de
                        fábrica e controle operacional da Gráfica Soares.
                    </p>

                    <div className="grid max-w-md grid-cols-2 gap-3 pt-2">
                        <div className="rounded-xl border border-neutral-800 bg-neutral-900/90 p-3.5">
                            <p className="text-xs font-semibold text-[#EC268F]">RBAC + PIN</p>
                            <p className="mt-1 text-xs text-neutral-400">
                                Alçada comercial auditada e troca rápida de operador na fábrica.
                            </p>
                        </div>
                        <div className="rounded-xl border border-neutral-800 bg-neutral-900/90 p-3.5">
                            <p className="text-xs font-semibold text-emerald-400">Zero R$ na Fábrica</p>
                            <p className="mt-1 text-xs text-neutral-400">
                                Visão dedicada sem valores para operadores e arte-finalistas.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex items-center justify-between border-t border-neutral-800 pt-4 text-xs text-neutral-500">
                    <span>erp-grafica-soares • Gráfica Soares</span>
                    <span>MVP</span>
                </div>
            </section>

            <section className="flex items-center justify-center bg-neutral-100 p-6">
                <Card className="w-full max-w-md border-neutral-200 bg-white p-6 py-12 shadow-sm">
                    <CardHeader className="space-y-3">
                        <CardTitle className="text-2xl font-bold text-neutral-900">
                            Acesso da Equipe
                        </CardTitle>
                        <CardDescription className="text-neutral-500">
                            Entre com seu e-mail e senha corporativos da Gráfica Soares.
                        </CardDescription>
                    </CardHeader>

                    <CardContent>
                        {searchParams.get('reason') === 'session_expired' && !errorMessage && (
                            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                                Sua sessão expirou. Faça login novamente.
                            </div>
                        )}

                        {errorMessage && (
                            <div
                                role="alert"
                                className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                            >
                                {errorMessage}
                            </div>
                        )}

                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="email" className="text-neutral-700">
                                    E-mail
                                </Label>
                                <div className="relative">
                                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                                    <Input
                                        id="email"
                                        type="email"
                                        autoComplete="email"
                                        placeholder="nome@graficasoares.com.br"
                                        {...register('email')}
                                        className="border-neutral-300 bg-white pl-9 text-neutral-900 focus-visible:ring-[#EC268F]"
                                    />
                                </div>
                                {errors.email && (
                                    <p className="text-xs text-red-600">{errors.email.message}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="password" className="text-neutral-700">
                                    Senha
                                </Label>
                                <div className="relative">
                                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                                    <Input
                                        id="password"
                                        type={showPassword ? 'text' : 'password'}
                                        autoComplete="current-password"
                                        placeholder="••••••••••••"
                                        {...register('password')}
                                        className="border-neutral-300 bg-white pl-9 pr-10 text-neutral-900 focus-visible:ring-[#EC268F]"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                                    >
                                        {showPassword ? (
                                            <EyeOff className="h-4 w-4" />
                                        ) : (
                                            <Eye className="h-4 w-4" />
                                        )}
                                    </button>
                                </div>
                                {errors.password && (
                                    <p className="text-xs text-red-600">{errors.password.message}</p>
                                )}
                            </div>

                            <Button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full bg-[#EC268F] font-semibold text-white hover:bg-[#d41e7e]"
                            >
                                {isSubmitting ? 'Entrando...' : 'Entrar'}
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            </section>
        </main>
    );
}

export default function LoginPage() {
    return (
        <Suspense fallback={null}>
            <LoginContent />
        </Suspense>
    );
}