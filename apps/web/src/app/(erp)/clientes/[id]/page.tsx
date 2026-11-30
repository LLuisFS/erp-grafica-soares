'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
    ArrowLeft,
    Building2,
    History,
    Loader2,
    MapPin,
    Pencil,
    Phone,
    Plus,
    Power,
    Save,
    Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatusBadge } from '../../../../components/shared/status-badge';
import { useAuth } from '../../../../hooks/use-auth';
import {
    useActivePriceTables,
    useAddCustomerAddress,
    useAddCustomerPhone,
    useCustomerDetail,
    useRemoveCustomerAddress,
    useRemoveCustomerPhone,
    useToggleCustomerStatus,
    useUpdateCustomer,
    useUpdateCustomerAddress,
    type CustomerAddressInput,
} from '../../../../hooks/use-customers';
import { ApiError } from '../../../../lib/api-client';
import { formatCpfCnpj, formatPhoneInput, onlyDigits } from '../../../../lib/formatters';

type ActiveTab = 'dados' | 'enderecos' | 'telefones' | 'historico';

const ADDRESS_TYPE_LABELS: Record<string, string> = {
    ENTREGA: 'Entrega',
    COBRANCA: 'Cobrança',
    AMBOS: 'Entrega e Cobrança',
};

function extractApiErrorMessage(err: unknown, fallback: string): string {
    if (!(err instanceof ApiError)) return fallback;
    const fieldErrors =
        typeof err.details === 'object' && err.details !== null && 'errors' in err.details
            ? (err.details as { errors?: Record<string, string[] | undefined> }).errors
            : undefined;

    const detailsList = fieldErrors
        ? Object.entries(fieldErrors)
            .flatMap(([field, msgs]) => (msgs ?? []).map((msg) => `${field}: ${msg}`))
            .filter(Boolean)
        : [];

    return detailsList.length > 0 ? `${err.message}: ${detailsList.join(' | ')}` : err.message;
}

/**
 * Ficha completa e edição de cliente (`/clientes/[id]`).
 * Permite editar dados cadastrais/fiscais (`PATCH /customers/:id`), alternar status (`PATCH /customers/:id/status`)
 * e gerenciar endereços e telefones extras sem perder vínculo histórico.
 */
export default function ClienteDetalhePage() {
    const params = useParams<{ id: string }>();
    const customerId = params?.id ?? '';
    const { user, hasPermission } = useAuth();

    const { data: customer, isLoading, isError, error } = useCustomerDetail(customerId);
    const { data: priceTables = [] } = useActivePriceTables();

    const updateCustomer = useUpdateCustomer(customerId);
    const toggleStatus = useToggleCustomerStatus();
    const addPhone = useAddCustomerPhone(customerId);
    const removePhone = useRemoveCustomerPhone(customerId);
    const addAddress = useAddCustomerAddress(customerId);
    const updateAddress = useUpdateCustomerAddress(customerId);
    const removeAddress = useRemoveCustomerAddress(customerId);

    const [activeTab, setActiveTab] = useState<ActiveTab>('dados');
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
        null,
    );

    // Estado do formulário principal (Dados Cadastrais)
    const [personType, setPersonType] = useState<'PF' | 'PJ'>('PJ');
    const [name, setName] = useState('');
    const [tradeName, setTradeName] = useState('');
    const [documentInput, setDocumentInput] = useState('');
    const [stateRegistration, setStateRegistration] = useState('');
    const [whatsappInput, setWhatsappInput] = useState('');
    const [email, setEmail] = useState('');
    const [priceTableId, setPriceTableId] = useState('');
    const [billingType, setBillingType] = useState<'AVISTA' | 'FATURADO_MENSAL'>('AVISTA');
    const [creditLimit, setCreditLimit] = useState('0.00');
    const [notes, setNotes] = useState('');

    // Estado de novo telefone extra
    const [newPhoneNumber, setNewPhoneNumber] = useState('');
    const [newPhoneLabel, setNewPhoneLabel] = useState('');
    const [newPhoneWhatsapp, setNewPhoneWhatsapp] = useState(true);

    // Estado de formulário de endereço (novo ou edição)
    const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
    const [addressType, setAddressType] = useState<'ENTREGA' | 'COBRANCA' | 'AMBOS'>('AMBOS');
    const [zipCode, setZipCode] = useState('');
    const [street, setStreet] = useState('');
    const [number, setNumber] = useState('');
    const [complement, setComplement] = useState('');
    const [neighborhood, setNeighborhood] = useState('');
    const [city, setCity] = useState('');
    const [stateUf, setStateUf] = useState('');
    const [defaultDeliveryFee, setDefaultDeliveryFee] = useState('0.00');
    const [loadingCep, setLoadingCep] = useState(false);

    const canManageCustomers =
        user?.role === 'ADMIN' ||
        user?.role === 'GERENTE' ||
        user?.role === 'ATENDENTE' ||
        hasPermission('crm.manage' as never);

    useEffect(() => {
        if (!customer) return;
        setPersonType(customer.personType);
        setName(customer.name);
        setTradeName(customer.tradeName ?? '');
        setDocumentInput(
            customer.document ? formatCpfCnpj(customer.document, customer.personType) : '',
        );
        setStateRegistration(customer.stateRegistration ?? '');
        setWhatsappInput(customer.whatsapp ? formatPhoneInput(customer.whatsapp, true) : '');
        setEmail(customer.email ?? '');
        setPriceTableId(customer.priceTableId ?? '');
        setBillingType(
            customer.billingMode === 'FATURADO_MENSAL' ? 'FATURADO_MENSAL' : 'AVISTA',
        );
        setCreditLimit(
            customer.creditLimit !== null && customer.creditLimit !== undefined
                ? String(customer.creditLimit)
                : '0.00',
        );
        setNotes(customer.notes ?? '');
    }, [customer]);

    const resetAddressForm = () => {
        setEditingAddressId(null);
        setAddressType('AMBOS');
        setZipCode('');
        setStreet('');
        setNumber('');
        setComplement('');
        setNeighborhood('');
        setCity('');
        setStateUf('');
        setDefaultDeliveryFee('0.00');
    };

    const handleStartEditAddress = (addr: CustomerAddressInput) => {
        if (!addr.id) return;
        setEditingAddressId(addr.id);
        setAddressType(addr.addressType ?? 'AMBOS');
        setZipCode(addr.zipCode);
        setStreet(addr.street);
        setNumber(addr.number);
        setComplement(addr.complement ?? '');
        setNeighborhood(addr.neighborhood);
        setCity(addr.city);
        setStateUf(addr.state);
        setDefaultDeliveryFee(
            addr.defaultDeliveryFee !== undefined ? String(addr.defaultDeliveryFee) : '0.00',
        );
    };

    const handleLookupCep = async () => {
        const cleanCep = onlyDigits(zipCode);
        if (cleanCep.length !== 8) return;
        setLoadingCep(true);
        try {
            const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
            const data = await res.json();
            if (!data.erro) {
                setStreet(data.logradouro || '');
                setNeighborhood(data.bairro || '');
                setCity(data.localidade || '');
                setStateUf(data.uf || '');
            }
        } catch {
            // Falha silenciosa no ViaCEP permite preenchimento manual
        } finally {
            setLoadingCep(false);
        }
    };

    const handleSaveCustomer = async (e: React.FormEvent) => {
        e.preventDefault();
        setFeedback(null);
        try {
            await updateCustomer.mutateAsync({
                personType,
                name: name.trim(),
                tradeName: tradeName.trim() || null,
                documentCpfCnpj: onlyDigits(documentInput) || null,
                stateRegistration: stateRegistration.trim() || null,
                whatsappPhone: onlyDigits(whatsappInput),
                email: email.trim() || null,
                priceTableId: priceTableId || undefined,
                billingType,
                creditLimit: creditLimit || '0.00',
                notes: notes.trim() || null,
            });
            setFeedback({ type: 'success', text: 'Dados cadastrais atualizados com sucesso.' });
        } catch (err) {
            setFeedback({
                type: 'error',
                text: extractApiErrorMessage(err, 'Não foi possível atualizar o cliente.'),
            });
        }
    };

    const handleToggleStatus = async () => {
        if (!customer) return;
        setFeedback(null);
        try {
            await toggleStatus.mutateAsync({ id: customer.id, active: !customer.active });
            setFeedback({
                type: 'success',
                text: customer.active
                    ? 'Cliente desativado logicamente (histórico preservado).'
                    : 'Cliente reativado com sucesso.',
            });
        } catch (err) {
            setFeedback({
                type: 'error',
                text: extractApiErrorMessage(err, 'Erro ao alterar o status do cliente.'),
            });
        }
    };

    const handleAddPhone = async (e: React.FormEvent) => {
        e.preventDefault();
        setFeedback(null);
        const digits = onlyDigits(newPhoneNumber);
        if (digits.length < 10) {
            setFeedback({ type: 'error', text: 'Informe um telefone válido com DDD.' });
            return;
        }
        try {
            await addPhone.mutateAsync({
                phoneE164: digits,
                label: newPhoneLabel.trim() || null,
                isWhatsapp: newPhoneWhatsapp,
            });
            setNewPhoneNumber('');
            setNewPhoneLabel('');
            setNewPhoneWhatsapp(true);
            setFeedback({ type: 'success', text: 'Telefone adicional vinculado ao cliente.' });
        } catch (err) {
            setFeedback({
                type: 'error',
                text: extractApiErrorMessage(err, 'Não foi possível adicionar o telefone.'),
            });
        }
    };

    const handleRemovePhone = async (phoneId: string) => {
        setFeedback(null);
        try {
            await removePhone.mutateAsync(phoneId);
            setFeedback({ type: 'success', text: 'Telefone removido com sucesso.' });
        } catch (err) {
            setFeedback({
                type: 'error',
                text: extractApiErrorMessage(err, 'Não foi possível remover o telefone.'),
            });
        }
    };

    const handleSaveAddress = async (e: React.FormEvent) => {
        e.preventDefault();
        setFeedback(null);

        const payload = {
            addressType,
            zipCode: onlyDigits(zipCode),
            street: street.trim(),
            number: number.trim() || 'S/N',
            complement: complement.trim() || null,
            neighborhood: neighborhood.trim(),
            city: city.trim(),
            state: stateUf.trim().toUpperCase().slice(0, 2),
            defaultDeliveryFee: defaultDeliveryFee || '0.00',
        };

        try {
            if (editingAddressId) {
                await updateAddress.mutateAsync({ addressId: editingAddressId, payload });
                setFeedback({ type: 'success', text: 'Endereço atualizado com sucesso.' });
            } else {
                await addAddress.mutateAsync(payload);
                setFeedback({ type: 'success', text: 'Novo endereço cadastrado com sucesso.' });
            }
            resetAddressForm();
        } catch (err) {
            setFeedback({
                type: 'error',
                text: extractApiErrorMessage(err, 'Não foi possível salvar o endereço.'),
            });
        }
    };

    const handleRemoveAddress = async (addressId: string) => {
        setFeedback(null);
        try {
            await removeAddress.mutateAsync(addressId);
            if (editingAddressId === addressId) resetAddressForm();
            setFeedback({ type: 'success', text: 'Endereço removido com sucesso.' });
        } catch (err) {
            setFeedback({
                type: 'error',
                text: extractApiErrorMessage(err, 'Não foi possível remover o endereço.'),
            });
        }
    };

    if (isLoading) {
        return (
            <div className="flex min-h-[320px] items-center justify-center text-sm text-neutral-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#EC268F]" />
                Carregando ficha do cliente...
            </div>
        );
    }

    if (isError || !customer) {
        return (
            <div className="space-y-4">
                <Link
                    href="/clientes"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-neutral-900"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Voltar para Clientes
                </Link>
                <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
                    {error instanceof Error ? error.message : 'Cliente não encontrado.'}
                </div>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-5xl space-y-5">
            <div>
                <Link
                    href="/clientes"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 hover:text-neutral-900"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Voltar para Clientes
                </Link>

                <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">{customer.name}</h1>
                        <Badge variant="secondary" className="font-mono text-xs">
                            {customer.personType}
                        </Badge>
                        <StatusBadge active={customer.active} deactivatedAt={customer.deactivatedAt} />
                    </div>

                    {canManageCustomers && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleToggleStatus}
                            disabled={toggleStatus.isPending}
                            className="border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50"
                        >
                            <Power className="mr-1.5 h-4 w-4" />
                            {customer.active ? 'Desativar cliente' : 'Reativar cliente'}
                        </Button>
                    )}
                </div>
            </div>

            {feedback && (
                <div
                    role={feedback.type === 'error' ? 'alert' : 'status'}
                    className={`rounded-lg border p-3.5 text-sm ${feedback.type === 'error'
                        ? 'border-red-200 bg-red-50 text-red-700'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        }`}
                >
                    {feedback.text}
                </div>
            )}

            {/* Abas de navegação da ficha */}
            <div className="flex flex-wrap gap-2 border-b border-neutral-200 pb-2">
                {(
                    [
                        { id: 'dados', label: 'Dados Cadastrais', icon: Building2 },
                        {
                            id: 'enderecos',
                            label: `Endereços (${customer.addresses?.length ?? 0})`,
                            icon: MapPin,
                        },
                        {
                            id: 'telefones',
                            label: `Telefones Extras (${customer.phones?.length ?? 0})`,
                            icon: Phone,
                        },
                        { id: 'historico', label: 'Histórico', icon: History },
                    ] as const
                ).map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                                setActiveTab(tab.id);
                                setFeedback(null);
                            }}
                            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${isActive
                                ? 'bg-[#EC268F] text-white'
                                : 'bg-white text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                                }`}
                        >
                            <Icon className="h-4 w-4" />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* Aba 1: Dados Cadastrais */}
            {activeTab === 'dados' && (
                <Card className="border-neutral-200 bg-white shadow-sm">
                    <CardHeader className="pb-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <CardTitle className="text-base font-semibold text-neutral-900">
                                Dados Principais &amp; Fiscais
                            </CardTitle>

                            <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-100 p-1">
                                {(['PJ', 'PF'] as const).map((type) => (
                                    <button
                                        key={type}
                                        type="button"
                                        disabled={!canManageCustomers}
                                        onClick={() => setPersonType(type)}
                                        className={`rounded-md px-3 py-1 text-xs font-semibold transition ${personType === type
                                            ? 'bg-neutral-900 text-white'
                                            : 'text-neutral-600 hover:text-neutral-900'
                                            }`}
                                    >
                                        {type === 'PJ' ? 'Pessoa Jurídica (PJ)' : 'Pessoa Física (PF)'}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </CardHeader>

                    <CardContent>
                        <form onSubmit={handleSaveCustomer} className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-name">
                                    {personType === 'PJ' ? 'Razão Social *' : 'Nome Completo *'}
                                </Label>
                                <Input
                                    id="edit-name"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    disabled={!canManageCustomers}
                                    required
                                    className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="edit-trade-name">
                                    {personType === 'PJ' ? 'Nome Fantasia' : 'Apelido / Referência'}
                                </Label>
                                <Input
                                    id="edit-trade-name"
                                    value={tradeName}
                                    onChange={(e) => setTradeName(e.target.value)}
                                    disabled={!canManageCustomers}
                                    className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="edit-document">{personType === 'PJ' ? 'CNPJ' : 'CPF'}</Label>
                                <Input
                                    id="edit-document"
                                    value={documentInput}
                                    maxLength={personType === 'PJ' ? 18 : 14}
                                    onChange={(e) => setDocumentInput(formatCpfCnpj(e.target.value, personType))}
                                    disabled={!canManageCustomers}
                                    className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="edit-ie">
                                    {personType === 'PJ' ? 'Inscrição Estadual' : 'RG / Órgão Emissor'}
                                </Label>
                                <Input
                                    id="edit-ie"
                                    value={stateRegistration}
                                    onChange={(e) => setStateRegistration(e.target.value)}
                                    disabled={!canManageCustomers}
                                    className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="edit-whatsapp">WhatsApp Principal *</Label>
                                <Input
                                    id="edit-whatsapp"
                                    value={whatsappInput}
                                    maxLength={19}
                                    onChange={(e) => setWhatsappInput(formatPhoneInput(e.target.value))}
                                    onBlur={(e) => setWhatsappInput(formatPhoneInput(e.target.value, true))}
                                    disabled={!canManageCustomers}
                                    required
                                    className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="edit-email">E-mail</Label>
                                <Input
                                    id="edit-email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    disabled={!canManageCustomers}
                                    className="border-neutral-300 bg-white focus-visible:ring-[#EC268F]"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="edit-price-table">Tabela de Preço</Label>
                                <select
                                    id="edit-price-table"
                                    value={priceTableId}
                                    onChange={(e) => setPriceTableId(e.target.value)}
                                    disabled={!canManageCustomers}
                                    className="flex h-10 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#EC268F] focus:outline-none"
                                >
                                    <option value="">Padrão da Gráfica Soares</option>
                                    {customer.priceTable &&
                                        !priceTables.some((t) => t.id === customer.priceTable?.id) && (
                                            <option value={customer.priceTable.id}>
                                                {customer.priceTable.name} (Inativa — vínculo histórico)
                                            </option>
                                        )}
                                    {priceTables.map((table) => (
                                        <option key={table.id} value={table.id}>
                                            {table.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-billing">Faturamento</Label>
                                    <select
                                        id="edit-billing"
                                        value={billingType}
                                        onChange={(e) =>
                                            setBillingType(e.target.value as 'AVISTA' | 'FATURADO_MENSAL')
                                        }
                                        disabled={!canManageCustomers}
                                        className="flex h-10 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#EC268F] focus:outline-none"
                                    >
                                        <option value="AVISTA">À Vista</option>
                                        <option value="FATURADO_MENSAL">Faturado Mensal</option>
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-credit">Limite (R$)</Label>
                                    <Input
                                        id="edit-credit"
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={creditLimit}
                                        onChange={(e) => setCreditLimit(e.target.value)}
                                        disabled={!canManageCustomers}
                                        className="border-neutral-300 bg-white font-mono focus-visible:ring-[#EC268F]"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5 md:col-span-2">
                                <Label htmlFor="edit-notes">Observações Comerciais / Produção</Label>
                                <textarea
                                    id="edit-notes"
                                    rows={3}
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    disabled={!canManageCustomers}
                                    className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#EC268F] focus:outline-none"
                                />
                            </div>

                            {canManageCustomers && (
                                <div className="flex justify-end md:col-span-2">
                                    <Button
                                        type="submit"
                                        disabled={updateCustomer.isPending}
                                        className="bg-[#EC268F] font-semibold text-white hover:bg-[#d41e7e]"
                                    >
                                        <Save className="mr-1.5 h-4 w-4" />
                                        {updateCustomer.isPending ? 'Salvando...' : 'Salvar Alterações'}
                                    </Button>
                                </div>
                            )}
                        </form>
                    </CardContent>
                </Card>
            )}

            {/* Aba 2: Endereços */}
            {activeTab === 'enderecos' && (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                    <div className="space-y-3 lg:col-span-6">
                        {!customer.addresses || customer.addresses.length === 0 ? (
                            <Card className="border-neutral-200 bg-white">
                                <CardContent className="py-8 text-center text-sm text-neutral-500">
                                    Nenhum endereço cadastrado para este cliente.
                                </CardContent>
                            </Card>
                        ) : (
                            customer.addresses.map((addr) => (
                                <Card key={addr.id} className="border-neutral-200 bg-white shadow-sm">
                                    <CardContent className="flex items-start justify-between gap-3 pt-5">
                                        <div className="space-y-1 text-sm">
                                            <Badge variant="outline" className="text-[11px]">
                                                {ADDRESS_TYPE_LABELS[addr.addressType ?? 'AMBOS'] ?? addr.addressType}
                                            </Badge>
                                            <p className="font-semibold text-neutral-900">
                                                {addr.street}, {addr.number}
                                                {addr.complement ? ` — ${addr.complement}` : ''}
                                            </p>
                                            <p className="text-neutral-600">
                                                {addr.neighborhood} • {addr.city}/{addr.state}
                                            </p>
                                            <p className="font-mono text-xs text-neutral-500">
                                                CEP: {addr.zipCode} • Taxa padrão: R${' '}
                                                {Number(addr.defaultDeliveryFee ?? 0).toFixed(2)}
                                            </p>
                                        </div>

                                        {canManageCustomers && addr.id && (
                                            <div className="flex items-center gap-1">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    aria-label="Editar endereço"
                                                    onClick={() => handleStartEditAddress(addr)}
                                                >
                                                    <Pencil className="h-4 w-4 text-neutral-600" />
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    aria-label="Remover endereço"
                                                    onClick={() => handleRemoveAddress(addr.id!)}
                                                    disabled={removeAddress.isPending}
                                                >
                                                    <Trash2 className="h-4 w-4 text-red-600" />
                                                </Button>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            ))
                        )}
                    </div>

                    {canManageCustomers && (
                        <Card className="border-neutral-200 bg-white shadow-sm lg:col-span-6">
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base font-semibold text-neutral-900">
                                    {editingAddressId ? 'Editar Endereço' : 'Adicionar Endereço'}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={handleSaveAddress} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="addr-type">Finalidade</Label>
                                        <select
                                            id="addr-type"
                                            value={addressType}
                                            onChange={(e) =>
                                                setAddressType(e.target.value as 'ENTREGA' | 'COBRANCA' | 'AMBOS')
                                            }
                                            className="flex h-10 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#EC268F] focus:outline-none"
                                        >
                                            <option value="AMBOS">Entrega e Cobrança</option>
                                            <option value="ENTREGA">Entrega</option>
                                            <option value="COBRANCA">Cobrança / NF</option>
                                        </select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="addr-cep">CEP *</Label>
                                        <div className="flex gap-2">
                                            <Input
                                                id="addr-cep"
                                                value={zipCode}
                                                onChange={(e) => setZipCode(e.target.value)}
                                                placeholder="73750-000"
                                                required
                                                className="border-neutral-300 bg-white font-mono"
                                            />
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={handleLookupCep}
                                                disabled={loadingCep}
                                            >
                                                {loadingCep ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Buscar'}
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5 sm:col-span-2">
                                        <Label htmlFor="addr-street">Logradouro *</Label>
                                        <Input
                                            id="addr-street"
                                            value={street}
                                            onChange={(e) => setStreet(e.target.value)}
                                            required
                                            className="border-neutral-300 bg-white"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="addr-number">Número *</Label>
                                        <Input
                                            id="addr-number"
                                            value={number}
                                            onChange={(e) => setNumber(e.target.value)}
                                            required
                                            className="border-neutral-300 bg-white"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="addr-complement">Complemento</Label>
                                        <Input
                                            id="addr-complement"
                                            value={complement}
                                            onChange={(e) => setComplement(e.target.value)}
                                            className="border-neutral-300 bg-white"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="addr-neighborhood">Bairro *</Label>
                                        <Input
                                            id="addr-neighborhood"
                                            value={neighborhood}
                                            onChange={(e) => setNeighborhood(e.target.value)}
                                            required
                                            className="border-neutral-300 bg-white"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="addr-city">Cidade *</Label>
                                        <Input
                                            id="addr-city"
                                            value={city}
                                            onChange={(e) => setCity(e.target.value)}
                                            required
                                            className="border-neutral-300 bg-white"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="addr-state">UF *</Label>
                                        <Input
                                            id="addr-state"
                                            maxLength={2}
                                            value={stateUf}
                                            onChange={(e) => setStateUf(e.target.value.toUpperCase())}
                                            required
                                            className="border-neutral-300 bg-white uppercase"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="addr-fee">Taxa Entrega Padrão (R$)</Label>
                                        <Input
                                            id="addr-fee"
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            value={defaultDeliveryFee}
                                            onChange={(e) => setDefaultDeliveryFee(e.target.value)}
                                            className="border-neutral-300 bg-white font-mono"
                                        />
                                    </div>

                                    <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
                                        {editingAddressId && (
                                            <Button type="button" variant="outline" onClick={resetAddressForm}>
                                                Cancelar edição
                                            </Button>
                                        )}
                                        <Button
                                            type="submit"
                                            disabled={addAddress.isPending || updateAddress.isPending}
                                            className="bg-[#EC268F] font-semibold text-white hover:bg-[#d41e7e]"
                                        >
                                            <Plus className="mr-1.5 h-4 w-4" />
                                            {editingAddressId ? 'Salvar Endereço' : 'Adicionar Endereço'}
                                        </Button>
                                    </div>
                                </form>
                            </CardContent>
                        </Card>
                    )}
                </div>
            )}

            {/* Aba 3: Telefones Extras */}
            {activeTab === 'telefones' && (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                    <Card className="border-neutral-200 bg-white shadow-sm lg:col-span-7">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base font-semibold text-neutral-900">
                                Contatos Vinculados
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2.5">
                            <div className="flex items-center justify-between rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 py-2.5">
                                <div>
                                    <p className="font-mono text-sm font-semibold text-neutral-900">
                                        {customer.whatsapp ? formatPhoneInput(customer.whatsapp, true) : '—'}
                                    </p>
                                    <p className="text-xs text-neutral-500">WhatsApp Principal</p>
                                </div>
                                <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                                    Principal
                                </Badge>
                            </div>

                            {(!customer.phones || customer.phones.length === 0) && (
                                <p className="py-4 text-center text-sm text-neutral-500">
                                    Nenhum telefone secundário vinculado.
                                </p>
                            )}

                            {customer.phones?.map((phone) => (
                                <div
                                    key={phone.id ?? phone.phoneE164}
                                    className="flex items-center justify-between rounded-lg border border-neutral-200 bg-white px-3.5 py-2.5"
                                >
                                    <div>
                                        <p className="font-mono text-sm font-medium text-neutral-900">
                                            {formatPhoneInput(phone.phoneE164, true)}
                                        </p>
                                        <p className="text-xs text-neutral-500">
                                            {phone.label || 'Contato secundário'}
                                            {phone.isWhatsapp ? ' • WhatsApp' : ''}
                                        </p>
                                    </div>
                                    {canManageCustomers && phone.id && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            aria-label="Remover telefone"
                                            onClick={() => handleRemovePhone(phone.id!)}
                                            disabled={removePhone.isPending}
                                        >
                                            <Trash2 className="h-4 w-4 text-red-600" />
                                        </Button>
                                    )}
                                </div>
                            ))}
                        </CardContent>
                    </Card>

                    {canManageCustomers && (
                        <Card className="border-neutral-200 bg-white shadow-sm lg:col-span-5">
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base font-semibold text-neutral-900">
                                    Vincular Novo Telefone
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={handleAddPhone} className="space-y-3">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="new-phone">Telefone (DDD + Número) *</Label>
                                        <Input
                                            id="new-phone"
                                            value={newPhoneNumber}
                                            maxLength={19}
                                            onChange={(e) => setNewPhoneNumber(formatPhoneInput(e.target.value))}
                                            onBlur={(e) => setNewPhoneNumber(formatPhoneInput(e.target.value, true))}
                                            placeholder="+55 61 9 9999-0000"
                                            required
                                            className="border-neutral-300 bg-white font-mono"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="new-phone-label">Rótulo (opcional)</Label>
                                        <Input
                                            id="new-phone-label"
                                            value={newPhoneLabel}
                                            onChange={(e) => setNewPhoneLabel(e.target.value)}
                                            placeholder="Ex.: Financeiro, Arte, Compras"
                                            className="border-neutral-300 bg-white"
                                        />
                                    </div>

                                    <label className="flex items-center gap-2 text-sm text-neutral-700">
                                        <input
                                            type="checkbox"
                                            checked={newPhoneWhatsapp}
                                            onChange={(e) => setNewPhoneWhatsapp(e.target.checked)}
                                        />
                                        Este número possui WhatsApp ativo
                                    </label>

                                    <Button
                                        type="submit"
                                        disabled={addPhone.isPending}
                                        className="w-full bg-[#EC268F] font-semibold text-white hover:bg-[#d41e7e]"
                                    >
                                        <Plus className="mr-1.5 h-4 w-4" />
                                        {addPhone.isPending ? 'Vinculando...' : 'Adicionar Telefone'}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    )}
                </div>
            )}

            {/* Aba 4: Histórico */}
            {activeTab === 'historico' && (
                <Card className="border-neutral-200 bg-white shadow-sm">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base font-semibold text-neutral-900">
                            Auditoria &amp; Vínculos Comerciais
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 text-sm text-neutral-600">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3.5">
                                <p className="text-xs text-neutral-500">Vendedor Responsável</p>
                                <p className="mt-1 font-semibold text-neutral-900">
                                    {customer.sellerName || 'Não atribuído'}
                                </p>
                            </div>
                            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3.5">
                                <p className="text-xs text-neutral-500">Tabela de Preço</p>
                                <p className="mt-1 font-semibold text-neutral-900">
                                    {customer.priceTableName || 'Padrão da Gráfica'}
                                </p>
                            </div>
                            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3.5">
                                <p className="text-xs text-neutral-500">Cadastrado em</p>
                                <p className="mt-1 font-semibold text-neutral-900">
                                    {customer.createdAt
                                        ? new Date(customer.createdAt).toLocaleString('pt-BR')
                                        : '—'}
                                </p>
                            </div>
                        </div>

                        <div className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50/70 p-6 text-center text-xs text-neutral-500">
                            O histórico de Orçamentos, Ordens de Serviço e Títulos Financeiros será exibido aqui
                            assim que os módulos Comercial (Issue #8) e PCP (Issue #9) forem conectados.
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
