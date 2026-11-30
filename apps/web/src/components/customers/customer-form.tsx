'use client';

import React, { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, MapPin, Phone, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    useActivePriceTables,
    useCreateCustomer,
    type CreateCustomerPayload,
} from '../../hooks/use-customers';
import { ApiError } from '../../lib/api-client';
import { formatCpfCnpj, formatPhoneInput, onlyDigits } from '../../lib/formatters';

const customerFormSchema = z.object({
    personType: z.enum(['PF', 'PJ']),
    name: z.string().min(2, 'Informe o nome completo ou razão social.'),
    tradeName: z.string().optional(),
    document: z
        .string()
        .min(11, 'Informe um CPF ou CNPJ válido.')
        .refine((val) => {
            const digits = onlyDigits(val);
            return digits.length === 11 || digits.length === 14;
        }, 'CPF deve ter 11 dígitos ou CNPJ 14 dígitos.'),
    stateRegistration: z.string().optional(),
    whatsapp: z
        .string()
        .min(10, 'Informe o WhatsApp com DDD.')
        .refine((val) => onlyDigits(val).length >= 10, 'WhatsApp inválido.'),
    email: z.string().email('E-mail inválido.').optional().or(z.literal('')),
    priceTableId: z.string().optional(),
    billingMode: z.string().optional(),
    notes: z.string().optional(),
    address: z.object({
        zipCode: z.string().optional(),
        street: z.string().optional(),
        number: z.string().optional(),
        complement: z.string().optional(),
        neighborhood: z.string().optional(),
        city: z.string().optional(),
        state: z.string().optional(),
    }),
    extraPhones: z.array(
        z.object({
            label: z.string().optional(),
            number: z.string().optional(),
        }),
    ),
});

type CustomerFormValues = z.infer<typeof customerFormSchema>;

interface CustomerFormProps {
    onSuccess?: (result: { reactivated?: boolean; customerName: string }) => void;
    onCancel?: () => void;
}

/**
 * Formulário de cadastro rápido de clientes (PF/PJ) integrado ao `POST /customers`.
 * Aplica máscaras visuais de CPF/CNPJ e telefone (`formatters`), busca endereço via ViaCEP e adapta o payload ao contrato `@soares/shared`.
 */
export function CustomerForm({ onSuccess, onCancel }: CustomerFormProps) {
    const createCustomer = useCreateCustomer();
    const { data: priceTables = [] } = useActivePriceTables();

    const [submitError, setSubmitError] = useState<string | null>(null);
    const [reactivatedNotice, setReactivatedNotice] = useState<string | null>(null);
    const [loadingCep, setLoadingCep] = useState(false);

    const {
        register,
        handleSubmit,
        watch,
        setValue,
        control,
        formState: { errors },
    } = useForm<CustomerFormValues>({
        resolver: zodResolver(customerFormSchema),
        defaultValues: {
            personType: 'PJ',
            name: '',
            tradeName: '',
            document: '',
            stateRegistration: '',
            whatsapp: '',
            email: '',
            priceTableId: '',
            billingMode: 'AVISTA',
            notes: '',
            address: {
                zipCode: '',
                street: '',
                number: '',
                complement: '',
                neighborhood: '',
                city: '',
                state: '',
            },
            extraPhones: [],
        },
    });

    const { fields, append, remove } = useFieldArray({
        control,
        name: 'extraPhones',
    });

    const personType = watch('personType');
    const zipCodeValue = watch('address.zipCode') || '';

    const handleLookupCep = async () => {
        const cleanCep = onlyDigits(zipCodeValue);
        if (cleanCep.length !== 8) return;
        setLoadingCep(true);
        try {
            const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
            const data = await res.json();
            if (!data.erro) {
                setValue('address.street', data.logradouro || '', { shouldDirty: true });
                setValue('address.neighborhood', data.bairro || '', { shouldDirty: true });
                setValue('address.city', data.localidade || '', { shouldDirty: true });
                setValue('address.state', data.uf || '', { shouldDirty: true });
            }
        } catch {
            // Falha silenciosa no ViaCEP permite preenchimento manual imediato
        } finally {
            setLoadingCep(false);
        }
    };

    const onSubmit = async (values: CustomerFormValues) => {
        setSubmitError(null);
        setReactivatedNotice(null);

        const hasAddress = Boolean(
            values.address.street?.trim() ||
            values.address.zipCode?.trim() ||
            values.address.city?.trim(),
        );

        const formattedPhones = values.extraPhones
            .filter((p) => onlyDigits(p.number || '').length >= 10)
            .map((p) => ({
                label: p.label?.trim() || 'Contato',
                phoneE164: onlyDigits(p.number || ''),
                isWhatsapp: false,
            }));

        // Mapeia os campos visuais do formulário para as chaves exigidas por `createCustomerSchema` (@soares/shared)
        const payload: CreateCustomerPayload = {
            personType: values.personType,
            name: values.name.trim(),
            tradeName: values.tradeName?.trim() || undefined,
            documentCpfCnpj: onlyDigits(values.document) || undefined,
            stateRegistration: values.stateRegistration?.trim() || undefined,
            whatsappPhone: onlyDigits(values.whatsapp),
            email: values.email?.trim() || undefined,
            priceTableId: values.priceTableId || undefined,
            billingType:
                values.billingMode === 'FATURADO_MENSAL' ? 'FATURADO_MENSAL' : 'AVISTA',
            notes: values.notes?.trim() || undefined,
            addresses: hasAddress
                ? [
                      {
                          addressType: 'AMBOS',
                          zipCode: onlyDigits(values.address.zipCode || ''),
                          street: values.address.street?.trim() || '',
                          number: values.address.number?.trim() || 'S/N',
                          complement: values.address.complement?.trim() || undefined,
                          neighborhood: values.address.neighborhood?.trim() || '',
                          city: values.address.city?.trim() || '',
                          state: (values.address.state || '').trim().toUpperCase().slice(0, 2),
                      },
                  ]
                : undefined,
            phones: formattedPhones.length > 0 ? formattedPhones : undefined,
        };

        try {
            const response = await createCustomer.mutateAsync(payload);
            const isReactivated = Boolean(response?.reactivated);

            if (isReactivated) {
                setReactivatedNotice(
                    `Cliente "${values.name}" já existia inativo e foi reativado automaticamente (reactivated: true).`,
                );
            }
            onSuccess?.({
                reactivated: isReactivated,
                customerName: values.name,
            });

        } catch (err) {
            if (err instanceof ApiError) {
                const fieldErrors =
                    typeof err.details === 'object' &&
                    err.details !== null &&
                    'errors' in err.details
                        ? (err.details as { errors?: Record<string, string[] | undefined> }).errors
                        : undefined;

                const detailsList = fieldErrors
                    ? Object.entries(fieldErrors)
                          .flatMap(([field, msgs]) =>
                              (msgs ?? []).map((msg) => `${field}: ${msg}`),
                          )
                          .filter(Boolean)
                    : [];

                setSubmitError(
                    detailsList.length > 0
                        ? `${err.message}: ${detailsList.join(' | ')}`
                        : err.message,
                );
            } else {
                setSubmitError('Não foi possível salvar o cliente.');
            }
        }
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {reactivatedNotice && (
                <div
                    role="status"
                    className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800"
                >
                    {reactivatedNotice}
                </div>
            )}

            {submitError && (
                <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
                >
                    {submitError}
                </div>
            )}

            <Card className="border-neutral-200 bg-white shadow-sm">
                <CardHeader className="pb-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <CardTitle className="text-base font-semibold text-neutral-900">
                            Dados Principais &amp; Fiscais
                        </CardTitle>

                        <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-100 p-1">
                            <button
                                type="button"
                                onClick={() => setValue('personType', 'PJ')}
                                className={`rounded-md px-3 py-1 text-xs font-semibold transition ${personType === 'PJ'
                                        ? 'bg-neutral-900 text-white'
                                        : 'text-neutral-600 hover:text-neutral-900'
                                    }`}
                            >
                                Pessoa Jurídica (PJ)
                            </button>
                            <button
                                type="button"
                                onClick={() => setValue('personType', 'PF')}
                                className={`rounded-md px-3 py-1 text-xs font-semibold transition ${personType === 'PF'
                                        ? 'bg-neutral-900 text-white'
                                        : 'text-neutral-600 hover:text-neutral-900'
                                    }`}
                            >
                                Pessoa Física (PF)
                            </button>
                        </div>
                    </div>
                </CardHeader>

                <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                        <Label htmlFor="name">
                            {personType === 'PJ' ? 'Razão Social *' : 'Nome Completo *'}
                        </Label>
                        <Input
                            id="name"
                            placeholder={
                                personType === 'PJ'
                                    ? 'Ex.: Estúdio Gráfico Soares Ltda'
                                    : 'Ex.: João da Silva'
                            }
                            {...register('name')}
                            className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                        />
                        {errors.name && (
                            <p className="text-xs text-red-600">{errors.name.message}</p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="tradeName">
                            {personType === 'PJ' ? 'Nome Fantasia' : 'Apelido / Referência'}
                        </Label>
                        <Input
                            id="tradeName"
                            placeholder="Ex.: Soares Comunicação"
                            {...register('tradeName')}
                            className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="document">
                            {personType === 'PJ' ? 'CNPJ *' : 'CPF *'}
                        </Label>
                        <Input
                            id="document"
                            placeholder={
                                personType === 'PJ' ? '00.000.000/0001-00' : '000.000.000-00'
                            }
                            maxLength={personType === 'PJ' ? 18 : 14}
                            {...register('document', {
                                onChange: (e) => {
                                    e.target.value = formatCpfCnpj(e.target.value, personType);
                                },
                            })}
                            className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                        />
                        {errors.document && (
                            <p className="text-xs text-red-600">{errors.document.message}</p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="stateRegistration">
                            {personType === 'PJ' ? 'Inscrição Estadual' : 'RG / Órgão Emissor'}
                        </Label>
                        <Input
                            id="stateRegistration"
                            placeholder="ISENTO ou número"
                            {...register('stateRegistration')}
                            className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="whatsapp">WhatsApp Principal (DDD + Número) *</Label>
                        <Input
                            id="whatsapp"
                            placeholder="+55 61 9 9999-0000"
                            maxLength={19}
                            {...register('whatsapp', {
                                onChange: (e) => {
                                    e.target.value = formatPhoneInput(e.target.value);
                                },
                                onBlur: (e) => {
                                    const formatted = formatPhoneInput(e.target.value, true);
                                    e.target.value = formatted;
                                    setValue('whatsapp', formatted, { shouldValidate: true });
                                },
                            })}
                            className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                        />
                        {errors.whatsapp && (
                            <p className="text-xs text-red-600">{errors.whatsapp.message}</p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="email">E-mail</Label>
                        <Input
                            id="email"
                            type="email"
                            placeholder="contato@empresa.com.br"
                            {...register('email')}
                            className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                        />
                        {errors.email && (
                            <p className="text-xs text-red-600">{errors.email.message}</p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="priceTableId">Tabela de Preço (somente ativas)</Label>
                        <select
                            id="priceTableId"
                            {...register('priceTableId')}
                            className="flex h-10 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#EC268F] focus:outline-none"
                        >
                            <option value="">Padrão da Gráfica Soares</option>
                            {priceTables.map((table) => (
                                <option key={table.id} value={table.id}>
                                    {table.name}
                                    {typeof table.multiplier === 'number'
                                        ? ` (${table.multiplier.toFixed(2)}x)`
                                        : ''}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="billingMode">Modalidade de Faturamento</Label>
                        <select
                            id="billingMode"
                            {...register('billingMode')}
                            className="flex h-10 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#EC268F] focus:outline-none"
                        >
                            <option value="AVISTA">À Vista (PIX / Cartão)</option>
                            <option value="FATURADO_MENSAL">Faturado Mensal</option>
                        </select>
                    </div>

                    <div className="space-y-1.5 md:col-span-2">
                        <Label htmlFor="notes">Observações Comerciais / Produção</Label>
                        <textarea
                            id="notes"
                            rows={2}
                            placeholder="Ex.: Conferir sangra, aprovação por WhatsApp, retirar no balcão..."
                            {...register('notes')}
                            className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#EC268F] focus:outline-none"
                        />
                    </div>
                </CardContent>
            </Card>

            <Card className="border-neutral-200 bg-white shadow-sm">
                <CardHeader className="pb-4">
                    <CardTitle className="flex items-center gap-2 text-base font-semibold text-neutral-900">
                        <MapPin className="h-4 w-4 text-[#EC268F]" />
                        Endereço para Nota Fiscal / Entrega
                    </CardTitle>
                </CardHeader>

                <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-6">
                    <div className="space-y-1.5 md:col-span-2">
                        <Label htmlFor="zipCode">CEP</Label>
                        <div className="flex gap-2">
                            <Input
                                id="zipCode"
                                placeholder="73750-000"
                                {...register('address.zipCode')}
                                onBlur={handleLookupCep}
                                className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                            />
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleLookupCep}
                                disabled={loadingCep}
                                className="shrink-0"
                            >
                                {loadingCep ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Buscar'}
                            </Button>
                        </div>
                    </div>

                    <div className="space-y-1.5 md:col-span-3">
                        <Label htmlFor="street">Logradouro</Label>
                        <Input
                            id="street"
                            placeholder="Rua / Quadra / Avenida"
                            {...register('address.street')}
                            className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                        />
                    </div>

                    <div className="space-y-1.5 md:col-span-1">
                        <Label htmlFor="number">Número</Label>
                        <Input
                            id="number"
                            placeholder="120"
                            {...register('address.number')}
                            className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                        />
                    </div>

                    <div className="space-y-1.5 md:col-span-2">
                        <Label htmlFor="complement">Complemento</Label>
                        <Input
                            id="complement"
                            placeholder="Sala, conjunto, lote..."
                            {...register('address.complement')}
                            className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                        />
                    </div>

                    <div className="space-y-1.5 md:col-span-2">
                        <Label htmlFor="neighborhood">Bairro / Setor</Label>
                        <Input
                            id="neighborhood"
                            placeholder="Setor Norte"
                            {...register('address.neighborhood')}
                            className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                        />
                    </div>

                    <div className="space-y-1.5 md:col-span-1">
                        <Label htmlFor="city">Cidade</Label>
                        <Input
                            id="city"
                            placeholder="Planaltina"
                            {...register('address.city')}
                            className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                        />
                    </div>

                    <div className="space-y-1.5 md:col-span-1">
                        <Label htmlFor="state">UF</Label>
                        <Input
                            id="state"
                            maxLength={2}
                            placeholder="GO"
                            {...register('address.state')}
                            className="uppercase border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                        />
                    </div>
                </CardContent>
            </Card>

            <Card className="border-neutral-200 bg-white shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between pb-4">
                    <CardTitle className="flex items-center gap-2 text-base font-semibold text-neutral-900">
                        <Phone className="h-4 w-4 text-[#EC268F]" />
                        Telefones Extras
                    </CardTitle>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => append({ label: '', number: '' })}
                    >
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        Adicionar telefone
                    </Button>
                </CardHeader>

                <CardContent className="space-y-3">
                    {fields.length === 0 ? (
                        <p className="text-xs text-neutral-500">
                            Nenhum telefone adicional informado. O WhatsApp principal já é suficiente para
                            cadastro rápido.
                        </p>
                    ) : (
                        fields.map((field, index) => (
                            <div key={field.id} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                                <div className="sm:col-span-4">
                                    <Input
                                        placeholder="Ex.: Financeiro, Arte, Loja"
                                        {...register(`extraPhones.${index}.label`)}
                                        className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                                    />
                                </div>
                                <div className="sm:col-span-7">
                                    <Input
                                        placeholder="+55 61 9 9999-0000"
                                        maxLength={19}
                                        {...register(`extraPhones.${index}.number`, {
                                            onChange: (e) => {
                                                e.target.value = formatPhoneInput(e.target.value);
                                            },
                                            onBlur: (e) => {
                                                const formatted = formatPhoneInput(e.target.value, true);
                                                e.target.value = formatted;
                                                setValue(`extraPhones.${index}.number`, formatted);
                                            },
                                        })}
                                        className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                                    />
                                </div>
                                <div className="flex justify-end sm:col-span-1">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => remove(index)}
                                        aria-label="Remover telefone"
                                        className="text-neutral-500 hover:text-red-600"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        ))
                    )}
                </CardContent>
            </Card>

            <div className="flex items-center justify-end gap-3">
                {onCancel && (
                    <Button type="button" variant="outline" onClick={onCancel}>
                        Cancelar
                    </Button>
                )}
                <Button
                    type="submit"
                    disabled={createCustomer.isPending}
                    className="bg-[#EC268F] font-semibold text-white hover:bg-[#d41e7e]"
                >
                    {createCustomer.isPending ? 'Salvando...' : 'Cadastrar Cliente'}
                </Button>
            </div>
        </form>
    );
}