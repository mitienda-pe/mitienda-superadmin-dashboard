import api from './axios'

type Store = { id: number; name: string }

/** Un comprobante vigente que podría reemplazar al anulado. */
export interface ReplacementCandidate {
  id: number
  number: string
  issue_date: string
  total: number
  /** Venta que ya lo usa; null si está libre. */
  plan_row_id: number | null
}

/**
 * Venta de plan vigente con el comprobante anulado.
 * duplicado: el cobro o el comprobante ya son de otra venta: sobra y corre las fechas.
 * reemitida: hay un comprobante nuevo sin venta: solo hay que apuntarla a él.
 * sin_reemplazo: anulada y nada la reemplaza: o no se cobró o se facturó por fuera.
 */
export interface VoidedInvoiceSale {
  tiendaplan_id: number
  tienda: Store
  plan: string | null
  price: number
  start: string
  end: string
  /** false si el período dura 0 días: no corre ninguna fecha. */
  moves_dates: boolean
  charge: string | null
  invoice: { id: number; number: string; issue_date: string; total: number; voided_at: string }
  kind: 'duplicado' | 'reemitida' | 'sin_reemplazo'
  replacement_id: number | null
  candidates: ReplacementCandidate[]
  same_charge_rows: number[]
}

/** Un cargo de Culqi que figura en más de una venta vigente. */
export interface SharedCharge {
  charge: string
  cross_store: boolean
  /** Tienda a la que está conciliado el cobro en el banco. */
  paid_by: { id: number; invoice: string } | null
  rows: {
    tiendaplan_id: number
    tienda: Store
    price: number
    start: string
    end: string
    moves_dates: boolean
    invoice: string | null
    source: string | null
  }[]
}

const BASE = '/superadmin/plan-sale-integrity'

export async function getPlanSaleIntegrity(all = false) {
  const res = await api.get<{ data: { voided: VoidedInvoiceSale[]; shared_charges: SharedCharge[] } }>(BASE, { params: all ? { all: 1 } : {} })
  return res.data.data
}

/** La venta pasa a apuntar al comprobante que reemplazó al anulado. */
export async function repointPlanSale(tiendaplanId: number, invoiceId: number) {
  const res = await api.post<{ message: string }>(`${BASE}/${tiendaplanId}/repoint`, { invoice_id: invoiceId })
  return res.data
}

export function planSaleIntegrityErrorMessage(e: any): string {
  return e?.response?.data?.messages?.error || e?.response?.data?.message || e?.message || 'Error inesperado'
}
