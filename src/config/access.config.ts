// Qué parte del panel ve cada rol. El API es quien decide de verdad
// (App\Libraries\SuperAdminAccess); esto solo evita mostrar entradas que
// responderían 403.
//
//   master                → todo
//   desarrollo            → plataforma, emisión y cobros (no contabilidad)
//   ventas                → emisión, ver comprobantes, conciliar ingresos en Bancos y el pipeline de trials
//   soporte_ventas        → lo de ventas más el alta y la ficha de las tiendas (sin lo técnico)
//   contabilidad          → cobros y contabilidad
//   contabilidad_lectura  → cobros y contabilidad, sin modificar
//   programa              → solo las tiendas del programa de su partner (Tu Empresa)
//
// La valoración (`valuation`) es solo de Master: usa sueldos comerciales y de soporte.

export type PanelArea = 'platform' | 'stores' | 'billing' | 'finance' | 'collections' | 'reconcile' | 'accounting' | 'programs' | 'pipeline' | 'valuation'

export const ALL_AREAS: PanelArea[] = ['platform', 'stores', 'billing', 'finance', 'collections', 'reconcile', 'accounting', 'programs', 'pipeline', 'valuation']

/** La ficha de las tiendas, su alta y lo comercial de su plan. */
const STORES_PATHS = ['/stores']

/** Emitir: ventas de planes (y su renovación), comisiones, emisión manual. */
const BILLING_PATHS = ['/billing/emit', '/billing/plan-sales', '/billing/culqi-charges', '/billing/plan-sale-integrity', '/billing/commission-period', '/billing/payment-links']

/** Lo emitido y lo cobrado: comprobantes, abonos, líneas, conceptos, etiquetas, ingresos. */
const FINANCE_PATHS = [
  '/billing/invoices', '/billing/commissions', '/billing/ledger', '/billing/concepts', '/billing/tags', '/billing/income',
  '/billing/projects'
]

/** Bancos: para conciliar ingresos alcanza con `reconcile` (dentro, se ve solo lo suyo). */
const RECONCILE_PATHS = ['/accounting/banks']

/** Contabilidad de la empresa: gastos, planilla, resultados, flujo de caja. */
const ACCOUNTING_PATHS = ['/accounting']

/** Directorio de clientes (quien paga) y sus tiendas: lo ve quien trabaja con comprobantes. */
const CUSTOMERS_PATHS = ['/customers']

/** Programas de convenio (Tu Empresa) y sus tiendas inscritas. */
const PROGRAMS_PATHS = ['/programs']

/** Pipeline de trials: seguimiento comercial de las pruebas gratis. */
const PIPELINE_PATHS = ['/pipeline']

/** Valoración de la empresa (solo Master). */
const VALUATION_PATHS = ['/valuation']

function under(path: string, bases: string[]): boolean {
  return bases.some(base => path === base || path.startsWith(`${base}/`))
}

export function areaOfPath(path: string): PanelArea {
  if (under(path, STORES_PATHS)) return 'stores'
  if (under(path, BILLING_PATHS)) return 'billing'
  if (under(path, FINANCE_PATHS)) return 'finance'
  if (under(path, CUSTOMERS_PATHS)) return 'finance'
  if (under(path, RECONCILE_PATHS)) return 'reconcile'
  if (under(path, ACCOUNTING_PATHS)) return 'accounting'
  if (under(path, PROGRAMS_PATHS)) return 'programs'
  if (under(path, PIPELINE_PATHS)) return 'pipeline'
  if (under(path, VALUATION_PATHS)) return 'valuation'
  return 'platform'
}

/** A dónde va cada quien al entrar: la primera pantalla que su rol puede ver. */
export function homePathFor(areas: string[]): string {
  if (areas.includes('platform')) return '/dashboard'
  if (areas.includes('billing')) return '/billing/plan-sales'
  if (areas.includes('finance')) return '/billing/invoices'
  if (areas.includes('accounting')) return '/accounting/expenses'
  if (areas.includes('reconcile')) return '/accounting/banks'
  if (areas.includes('programs')) return '/programs'
  return '/access-denied'
}
