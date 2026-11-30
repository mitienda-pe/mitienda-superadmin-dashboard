import api from './axios'
import type {
  StoreListItem, StoreListMeta, StoreListFilters,
  StoreDetail, DailySales, StoreOrder,
  SubscriptionHistory, TopProduct, StoreFlag,
  StoreConfigUpdate, StorePlanConfigUpdate,
  AvailablePlan, CreateStorePayload, CreateStoreResult,
  PlanChangesResult, PlanPaymentUpdate, StoreTeam, StoreAdminEvent, PosEmployeesQuota
} from '@/types/store.types'

export async function getStoresList(filters: Partial<StoreListFilters> = {}) {
  const params: Record<string, string | number> = {}
  if (filters.search) params.search = filters.search
  if (filters.plan) params.plan = filters.plan
  if (filters.classification) params.classification = filters.classification
  if (filters.status) params.status = filters.status
  if (filters.flag) params.flag = filters.flag
  if (filters.storefront) params.storefront = filters.storefront
  if (filters.sort) params.sort = filters.sort
  if (filters.order) params.order = filters.order
  if (filters.page) params.page = filters.page
  if (filters.per_page) params.per_page = filters.per_page

  const res = await api.get<{ success: boolean; data: StoreListItem[]; meta: StoreListMeta }>(
    '/superadmin/dashboard/stores',
    { params }
  )
  return res.data
}

export async function getStoreDetail(storeId: number) {
  const res = await api.get<{ success: boolean; data: StoreDetail }>(
    `/superadmin/dashboard/stores/${storeId}`
  )
  return res.data
}

export async function getStoreSales(storeId: number) {
  const res = await api.get<{ success: boolean; data: DailySales[] }>(
    `/superadmin/dashboard/stores/${storeId}/sales`
  )
  return res.data
}

export async function getStoreOrders(storeId: number) {
  const res = await api.get<{ success: boolean; data: StoreOrder[] }>(
    `/superadmin/dashboard/stores/${storeId}/orders`
  )
  return res.data
}

export async function getSubscriptionHistory(storeId: number) {
  const res = await api.get<{ success: boolean; data: SubscriptionHistory[] }>(
    `/superadmin/dashboard/stores/${storeId}/subscription-history`
  )
  return res.data
}

/** Bitácora de vigencia: cada alta y cambio de fechas, estado, precio o cobro. */
export async function getPlanChanges(storeId: number) {
  const res = await api.get<{ success: boolean; data: PlanChangesResult }>(
    `/superadmin/dashboard/stores/${storeId}/plan-changes`
  )
  return res.data
}

/** Confirma el cobro de una fila de plan o la devuelve a pendiente. */
export async function updatePlanPayment(storeId: number, planRowId: number, data: PlanPaymentUpdate) {
  const res = await api.put<{ success: boolean; message: string }>(
    `/superadmin/dashboard/stores/${storeId}/plans/${planRowId}/payment`,
    data
  )
  return res.data
}

export async function getStoreTeam(storeId: number) {
  const res = await api.get<{ success: boolean; data: StoreTeam }>(
    `/superadmin/dashboard/stores/${storeId}/team`
  )
  return res.data
}

/** Cajeros POS adicionales (cobrados aparte). Queda en la bitácora de la tienda. */
export async function updateStorePosEmployees(storeId: number, extra: number, reason?: string) {
  const res = await api.put<{ success: boolean; message: string; data: PosEmployeesQuota }>(
    `/superadmin/dashboard/stores/${storeId}/pos-employees`,
    reason ? { extra, reason } : { extra }
  )
  return res.data
}

export async function getTopProducts(storeId: number) {
  const res = await api.get<{ success: boolean; data: TopProduct[] }>(
    `/superadmin/dashboard/stores/${storeId}/top-products`
  )
  return res.data
}

export async function updateStoreFlag(storeId: number, flag: StoreFlag) {
  const res = await api.put<{ success: boolean; message: string }>(
    `/superadmin/dashboard/stores/${storeId}/flag`,
    { flag }
  )
  return res.data
}

/** `reason` es obligatorio si cambia el bloqueo: queda en la bitácora de la tienda. */
export async function updateStoreConfig(storeId: number, data: StoreConfigUpdate, reason?: string) {
  const res = await api.put<{ success: boolean; message: string }>(
    `/superadmin/dashboard/stores/${storeId}/config`,
    reason ? { ...data, reason } : data
  )
  return res.data
}

/**
 * Activa Umami a mano para una tienda que la regla automática deja fuera (las
 * pruebas, p. ej. del programa Tu Empresa). Si ya tenía, devuelve el existente.
 */
export async function provisionStoreAnalytics(storeId: number) {
  const res = await api.post<{
    success: boolean
    message: string
    data: { umami_website_id: string; created: boolean }
  }>(`/superadmin/dashboard/stores/${storeId}/analytics/provision`, {})
  return res.data
}

/** Bitácora de bloqueos, estado, configuración y módulos de la tienda. */
export async function getStoreAdminEvents(storeId: number) {
  const res = await api.get<{ success: boolean; data: StoreAdminEvent[] }>(
    `/superadmin/dashboard/stores/${storeId}/admin-events`
  )
  return res.data
}

export async function updateStorePlanConfig(storeId: number, data: StorePlanConfigUpdate) {
  const res = await api.put<{ success: boolean; message: string }>(
    `/superadmin/dashboard/stores/${storeId}/plan-config`,
    data
  )
  return res.data
}

export async function getAvailablePlans() {
  const res = await api.get<{ success: boolean; data: AvailablePlan[] }>(
    '/superadmin/dashboard/plans/available'
  )
  return res.data
}

export interface RenewStorePlanPayload {
  plandetalle_id: number
  price?: number
  payment_note?: string
  /** Precio de lista con el descuento del programa; el API lo calcula y lo marca como usado. */
  apply_program_discount?: boolean
  /** 3 o 6: se vende por esa cantidad de meses partiendo del precio mensual. */
  months?: number
  /**
   * Obligatorio: registrar la renovación ya no la da por pagada. Pendiente =
   * activa hasta la fecha límite y se factura a crédito.
   */
  payment: PlanPaymentUpdate
  /** Receptor del comprobante. Si no viene, se hereda el de la fila vigente. */
  billing?: PlanBillingData
}

export interface PlanBillingData {
  document_number: string
  business_name: string
  first_name: string
  last_name: string
  email: string
}

/** Fila vigente de la tienda: de dónde parte el diálogo de renovación. */
export interface RenewalContext {
  store_id: number
  store_name: string
  plan_id: number
  plan: string
  frequency: 'monthly' | 'annual'
  /** Duración del plan vigente en meses (1, 3, 6, 12…). */
  months?: number
  price: number
  is_trial: boolean
  expires_at: string | null
  /** Descuento de un programa de convenio (Tu Empresa): solo plan anual, una vez. */
  program_discount?: { enrollment_id: number; program: string; percent: number } | null
  billing: PlanBillingData
  /** A quién se le factura esta tienda según el directorio de clientes. */
  customer?: { id: number; document: string; document_type: 'RUC' | 'DNI' | 'OTRO'; name: string; email: string | null } | null
}

/** Un depósito sin conciliar que podría ser el pago de una renovación. */
export interface RenewalDeposit {
  id: number
  op_date: string
  amount: number
  reference: string | null
  description: string
  account_name: string
  bank: string
  /** Calza con el 88 % del precio (el cliente retuvo la detracción). */
  net_of_detraction: boolean
}

export async function getRenewalDeposits(storeId: number, amount: number) {
  const res = await api.get<{ data: RenewalDeposit[] }>(`/superadmin/dashboard/stores/${storeId}/renewal-deposits`, { params: { amount } })
  return res.data.data
}

export async function getRenewalContext(storeId: number) {
  const res = await api.get<{ success: boolean; data: RenewalContext }>(
    `/superadmin/dashboard/stores/${storeId}/renewal-context`
  )
  return res.data
}

export interface RenewStorePlanResult {
  tiendaplan_id: number
  plan_id: number
  plan_titulo: string
  tiendaplan_fechainicio: string
  tiendaplan_fechafinal: string
  tiendaplan_precio: number
  payment_status: string
  payment_due_date: string | null
}

/**
 * Renovación manual de plan (legacy): inserta una fila nueva en tiendasplanes
 * extendiendo desde el vencimiento vigente, preservando add-ons/módulos.
 */
export async function renewStorePlan(storeId: number, payload: RenewStorePlanPayload) {
  const res = await api.post<{ success: boolean; message: string; data: RenewStorePlanResult }>(
    `/superadmin/dashboard/stores/${storeId}/renew`,
    payload
  )
  return res.data
}

/**
 * Baja manual de tienda: expira el plan vigente (fechafinal = ayer) dejándola
 * inactiva de inmediato. Reversible con renewStorePlan.
 */
export async function expireStorePlan(storeId: number, reason?: string) {
  const res = await api.post<{
    success: boolean
    message: string
    data: { tiendaplan_id: number; tiendaplan_fechafinal: string }
  }>(
    `/superadmin/dashboard/stores/${storeId}/expire`,
    reason ? { reason } : {}
  )
  return res.data
}

export async function createStore(payload: CreateStorePayload) {
  const res = await api.post<{ success: boolean; message: string; data: CreateStoreResult }>(
    '/superadmin/dashboard/stores',
    payload
  )
  return res.data
}

export type InvitationEstado = 'activado' | 'pendiente' | 'expirado' | 'sin_invitacion'

export interface InvitationStatus {
  usuario_id: number | null
  email: string | null
  estado: InvitationEstado
  token: { sent_at: string | null; expires_at: string | null; used_at: string | null } | null
  ultimo_ingreso: string | null
  email_delivery: {
    status: string // sent | failed | bounced | complained
    sent_at: number | null
    opened_at: number | null
    open_count: number
    template: string | null
  } | null
}

export async function getInvitationStatus(storeId: number) {
  const res = await api.get<{ success: boolean; data: InvitationStatus }>(
    `/superadmin/dashboard/stores/${storeId}/invitation-status`
  )
  return res.data
}

export async function resendStoreInvitation(storeId: number) {
  const res = await api.post<{ success: boolean; message: string; email_sent: boolean }>(
    `/superadmin/dashboard/stores/${storeId}/resend-invitation`,
    {}
  )
  return res.data
}
