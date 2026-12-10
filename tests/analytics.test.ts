import { describe, expect, it } from 'vitest';
import { buildRecommendations, type DashboardProduct, type DashboardWeekday } from '../lib/analytics';

const weekdays: DashboardWeekday[] = [
  { day: 'Domingo', value: 0, sales: 0 }, { day: 'Lunes', value: 100, sales: 1 }, { day: 'Martes', value: 0, sales: 0 },
  { day: 'Miércoles', value: 0, sales: 0 }, { day: 'Jueves', value: 0, sales: 0 }, { day: 'Viernes', value: 500, sales: 4 }, { day: 'Sábado', value: 0, sales: 0 },
];

describe('analytics recommendations', () => {
  it('detects a product weekday pattern from observed units', () => {
    const product: DashboardProduct = { id: '1', name: 'Gaseosa', brand: '', units: 10, revenue: 1000, stock: 20, avgDailyUnits: 1, weekdayUnits: { Viernes: 6, Lunes: 2, Miércoles: 2 } };
    expect(buildRecommendations([product], weekdays).some((item) => item.title.includes('Viernes'))).toBe(true);
  });

  it('does not invent product advice when there are no sales', () => {
    const product: DashboardProduct = { id: '1', name: 'Sin ventas', brand: '', units: 0, revenue: 0, stock: 20, avgDailyUnits: 0, weekdayUnits: {} };
    const noSales = weekdays.map((row) => ({ ...row, value: 0, sales: 0 }));
    expect(buildRecommendations([product], noSales)[0].title).toContain('no hay datos');
  });
});
