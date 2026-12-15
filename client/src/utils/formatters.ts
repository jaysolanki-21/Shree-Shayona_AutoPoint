export function formatINR(amount: number | undefined | null): string {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return '₹ 0';
  return `₹ ${amount.toLocaleString('en-IN')}`;
}

export function formatKm(km: number | undefined | null): string {
  if (typeof km !== 'number' || Number.isNaN(km)) return '0 km';
  return `${km.toLocaleString('en-IN')} km`;
}

export function formatOwnership(ownership: string | number | undefined): string {
  const val = String(ownership || '1');
  if (val === '1') return '1st Owner';
  if (val === '2') return '2nd Owner';
  if (val === '3') return '3rd Owner';
  if (val === '4') return '4th Owner';
  return '5+ Owners';
}

export function normalizeWhatsAppDigits(phone: string | undefined | null): string {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppUrl(phoneNumber: string | undefined | null, message: string): string {
  const digits = normalizeWhatsAppDigits(phoneNumber);
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function formatDisplayIndianPhone(phone: string | undefined | null): string {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  const ten = digits.length >= 10 ? digits.slice(-10) : digits;
  if (ten.length === 10) {
    return `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`;
  }
  return phone;
}

export function formatTelHref(phone: string | undefined | null): string {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length === 10) return `tel:+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `tel:+${digits}`;
  return `tel:${String(phone).trim().replace(/\s+/g, '')}`;
}

export function formatDateIST(iso: string | Date | undefined | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function formatDateTimeIST(iso: string | Date | undefined | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export const TEN_DIGIT_INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
export const INDIAN_MOBILE_REGEX = /^(?:\+91|91|0)?([6-9]\d{9})$/;
