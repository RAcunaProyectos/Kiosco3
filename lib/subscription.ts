/** Días antes del vencimiento en los que se avisa al dueño que renueve. */
export const WARNING_DAYS = [15, 3, 2, 1];
const DAY = 24 * 60 * 60 * 1000;

export type SubscriptionState = { endsAt: string | null; daysLeft: number; expired: boolean; warn: boolean };

/** Estado de la suscripción: días que quedan (redondeado hacia arriba), si venció y si toca avisar hoy. */
export function subscriptionState(endsAt: string | null | undefined, paused = false, now = new Date()): SubscriptionState {
  if (!endsAt || paused) return { endsAt: endsAt ?? null, daysLeft: 0, expired: true, warn: false };
  const ms = new Date(endsAt).getTime() - now.getTime();
  if (!(ms > 0)) return { endsAt, daysLeft: 0, expired: true, warn: false };
  const daysLeft = Math.ceil(ms / DAY);
  return { endsAt, daysLeft, expired: false, warn: WARNING_DAYS.includes(daysLeft) };
}

/** Nueva fecha de vencimiento al cargar tiempo: suma desde el vencimiento actual, o desde hoy si ya venció. */
export function extendSubscription(currentEnd: string | null | undefined, add: { months?: number; days?: number }, now = new Date()): Date {
  const current = currentEnd ? new Date(currentEnd) : null;
  const base = new Date(current && current.getTime() > now.getTime() ? current : now);
  if (add.months) {
    const day = base.getDate();
    base.setMonth(base.getMonth() + add.months);
    if (base.getDate() < day) base.setDate(0); // 31/1 + 1 mes = 28/2, no 3/3
  }
  if (add.days) base.setTime(base.getTime() + add.days * DAY);
  return base;
}

/** Texto corto para mostrar el vencimiento. */
export function describeSubscription(state: SubscriptionState): string {
  if (state.expired) return 'Vencida';
  if (state.daysLeft === 1) return 'Vence mañana';
  return `Vence en ${state.daysLeft} días`;
}

/** Contraseña inicial fácil de dictar o copiar (sin 0/O ni 1/l). */
export function generatePassword(length = 10): string {
  const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(length); crypto.getRandomValues(bytes);
  return 'Kiosco-' + Array.from(bytes, (b) => chars[b % chars.length]).join('');
}
