import { describe, expect, it } from 'vitest';
import { extendSubscription, generatePassword, subscriptionState } from '../lib/subscription';

const now = new Date('2026-12-10T12:00:00Z');
const inDays = (d: number) => new Date(now.getTime() + d * 864e5).toISOString();

describe('subscriptionState', () => {
  it('sin fecha o pausada = vencida', () => {
    expect(subscriptionState(null, false, now).expired).toBe(true);
    expect(subscriptionState(inDays(20), true, now).expired).toBe(true);
  });
  it('avisa a los 15, 3, 2 y 1 días y no en el medio', () => {
    expect(subscriptionState(inDays(15), false, now)).toMatchObject({ daysLeft: 15, warn: true, expired: false });
    expect(subscriptionState(inDays(10), false, now).warn).toBe(false);
    expect(subscriptionState(inDays(3), false, now).warn).toBe(true);
    expect(subscriptionState(inDays(0.5), false, now)).toMatchObject({ daysLeft: 1, warn: true });
  });
  it('vencida cuando la fecha ya pasó', () => {
    expect(subscriptionState(inDays(-1), false, now)).toMatchObject({ expired: true, daysLeft: 0 });
  });
});

describe('extendSubscription', () => {
  it('suma desde el vencimiento si todavía está vigente', () => {
    expect(extendSubscription('2026-12-20T12:00:00Z', { months: 1 }, now).toISOString()).toBe('2027-01-20T12:00:00.000Z');
  });
  it('suma desde hoy si ya venció', () => {
    expect(extendSubscription('2026-11-01T12:00:00Z', { days: 30 }, now).toISOString()).toBe(inDays(30));
  });
  it('fin de mes no se pasa al mes siguiente', () => {
    const r = extendSubscription('2027-01-31T15:00:00Z', { months: 1 }, now);
    expect(r.getMonth()).toBe(1);
  });
});

it('genera contraseñas distintas y legibles', () => {
  const a = generatePassword(); const b = generatePassword();
  expect(a).toMatch(/^Kiosco-[A-Za-z2-9]{10}$/); expect(a).not.toBe(b);
});
