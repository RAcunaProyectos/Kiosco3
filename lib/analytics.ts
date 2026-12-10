export type DashboardProduct = {
  id: string;
  name: string;
  brand: string;
  measure?: number | null;
  unit?: string | null;
  units: number;
  revenue: number;
  /** Ganancia bruta del producto; null si no tiene costo cargado. */
  profit?: number | null;
  stock: number;
  avgDailyUnits: number;
  weekdayUnits: Record<string, number>;
};

export type DashboardWeekday = { day: string; value: number; sales: number };
export type DashboardHour = { hour: string; value: number; sales: number };
export type DashboardPayment = { method: string; value: number; sales: number };
export type DashboardRecommendation = { level: 'warning' | 'info'; title: string; detail: string };
export type DashboardData = {
  salesCount: number;
  revenue: number;
  average: number;
  credit: number;
  /** Ganancia bruta de los productos vendidos que tienen costo cargado. */
  profit: number;
  /** Parte de la facturación (en $) cuyos productos tienen costo cargado: indica qué tan completa es la ganancia. */
  costedRevenue: number;
  itemsRevenue: number;
  daily: { day: string; value: number }[];
  recent: { id: string; time: string; method: string; total: number }[];
  topProducts: DashboardProduct[];
  weekdays: DashboardWeekday[];
  hours: DashboardHour[];
  payments: DashboardPayment[];
  recommendations: DashboardRecommendation[];
  source: 'local-empty' | 'cloud';
};

const weekdayLabels = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/** Builds recommendations from observed kiosk data. It deliberately returns no product-specific advice without sales. */
export function buildRecommendations(products: DashboardProduct[], weekdays: DashboardWeekday[]): DashboardRecommendation[] {
  if (!products.length || !weekdays.some((row) => row.sales > 0)) {
    return [{ level: 'info', title: 'Todavía no hay datos suficientes', detail: 'Registrá ventas para que el sistema detecte qué productos, días y horarios necesitan más stock.' }];
  }

  const recommendations: DashboardRecommendation[] = [];
  for (const product of products.slice(0, 8)) {
    if (product.avgDailyUnits > 0 && product.stock <= Math.max(1, product.avgDailyUnits * 3)) {
      const days = product.stock <= 0 ? 'No queda stock' : `Quedan aproximadamente ${Math.max(0, Math.floor(product.stock / product.avgDailyUnits))} días de cobertura`;
      const target = Math.ceil(product.avgDailyUnits * 7); const suggested = Math.max(0, target - product.stock);
      recommendations.push({ level: 'warning', title: `Reponer ${product.name}`, detail: `${days}, con un consumo promedio de ${product.avgDailyUnits.toFixed(1)} unidades por día. Para cubrir una semana, sumá aproximadamente ${suggested} unidades.` });
    }
    const totalUnits = Object.values(product.weekdayUnits).reduce((sum, value) => sum + value, 0);
    const strongest = Object.entries(product.weekdayUnits).sort(([, a], [, b]) => b - a)[0];
    if (strongest && totalUnits >= 4 && strongest[1] / totalUnits >= 0.4) {
      const presentation = product.measure && product.unit ? ` (${product.measure} ${product.unit})` : '';
      recommendations.push({ level: 'info', title: `Reforzá ${product.name}${presentation} los ${strongest[0]}`, detail: `Ese día concentra ${Math.round((strongest[1] / totalUnits) * 100)}% de sus unidades vendidas en el período.` });
    }
  }

  if (!recommendations.length) {
    const strongestDay = [...weekdays].sort((a, b) => b.value - a.value)[0];
    if (strongestDay?.value > 0) recommendations.push({ level: 'info', title: `Mayor facturación: ${strongestDay.day}`, detail: `Concentró ${formatNumber(strongestDay.value)} en el período seleccionado. Usá este patrón para planificar compras y personal.` });
  }
  return recommendations.slice(0, 6);
}

function formatNumber(value: number) { return new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(value); }

export { weekdayLabels };
