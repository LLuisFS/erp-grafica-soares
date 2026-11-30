/** Remove todos os caracteres não numéricos antes de formatar ou enviar à API. */
export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/** Formata CPF (`xxx.xxx.xxx-xx`) ou CNPJ (`xx.xxx.xxx/xxxx-xx`), inclusive progressivamente durante a digitação. */
export function formatCpfCnpj(value: string, personType?: 'PF' | 'PJ'): string {
  const maxDigits = personType === 'PF' ? 11 : 14;
  const digits = onlyDigits(value).slice(0, maxDigits);

  if (!digits) return '';

  const isCpf = personType === 'PF' || (personType !== 'PJ' && digits.length <= 11);

  if (isCpf) {
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
    if (digits.length <= 9) {
      return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    }
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
  }

  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  }
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
}

/**
 * Formata telefone no padrão `+xx xx x xxxx-xxxx` (celular BR com DDI) ou `+xx xx xxxx-xxxx` (fixo).
 * Quando `forceDdi` é true (ex.: exibição ou onBlur), prefixa `55` automaticamente em números de 10/11 dígitos.
 */
export function formatPhoneInput(value: string, forceDdi = false): string {
  let digits = onlyDigits(value).slice(0, 13);
  if (!digits) return '';

  if (forceDdi && (digits.length === 10 || digits.length === 11)) {
    digits = `55${digits}`;
  }

  const hasDdi = digits.startsWith('55') && digits.length > 11;
  const startsWith55Typing = digits.startsWith('55') && digits.length >= 3;

  if (hasDdi || startsWith55Typing) {
    const ddi = digits.slice(0, 2);
    const ddd = digits.slice(2, 4);
    const rest = digits.slice(4);

    if (!ddd) return `+${ddi}`;
    if (!rest) return `+${ddi} ${ddd}`;

    if (rest.length <= 4) {
      return `+${ddi} ${ddd} ${rest}`;
    }
    if (rest.length <= 8) {
      return `+${ddi} ${ddd} ${rest.slice(0, 4)}-${rest.slice(4)}`;
    }
    return `+${ddi} ${ddd} ${rest.slice(0, 1)} ${rest.slice(1, 5)}-${rest.slice(5, 9)}`;
  }

  // Digitação sem DDI (10 ou 11 dígitos)
  const ddd = digits.slice(0, 2);
  const rest = digits.slice(2);
  if (digits.length <= 2) return digits;
  if (rest.length <= 4) return `${ddd} ${rest}`;
  if (rest.length <= 8) return `${ddd} ${rest.slice(0, 4)}-${rest.slice(4)}`;
  return `${ddd} ${rest.slice(0, 1)} ${rest.slice(1, 5)}-${rest.slice(5, 9)}`;
}
