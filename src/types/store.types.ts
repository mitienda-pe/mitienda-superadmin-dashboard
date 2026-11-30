// Phase 2: Store listing + detail types

export type StoreFlag = 'internal' | 'corporate' | null
export type StoreStatus = 'vigente' | 'vencido'

/**
 * A qué servidor resuelve el hostname público de la tienda. Lo escribe el cron
 * `stores:check-migration` en la API; no se edita a mano.
 *
 * - `nuevo`: storefront Nuxt 3.
 * - `legacy`: storefront viejo (CI3 / Apache). Es lo que falta migrar.
 * - `nxdomain`: dominio propio que ya no resuelve. Cuenta como migrada — el
 *   comprador entra por el subdominio, que está en el server nuevo.
 * - `externo`: IP de terceros (CDN, proxy, hosting propio). Hay que mirarla.
 * - `null`: nunca chequeada.
 */
export type StorefrontDnsStatus = 'nuevo' | 'legacy' | 'nxdomain' | 'externo' | 'error' | null

export interface StorefrontStatus {
  status: StorefrontDnsStatus
  /** null cuando nunca se chequeó. */
  migrated: boolean | null
  ip: string | null
  checked_at: string | null
  legacy_orders_30d: number
  last_legacy_order: string | null
  /**
   * DNS ya en el server nuevo pero siguen entrando pedidos creados fuera de CI4:
   * cutover a medias. Mirar `last_legacy_order` antes de alarmarse — una tienda
   * recién migrada arrastra su cola de pedidos dentro de la ventana de 30 días.
   */
  mismatch: boolean
}

export interface StoreListItem {
  id: number
  name: string
  slug: string
  domain: string | null
  logo: string | null
  created_at: string
  flag: StoreFlag
  status: StoreStatus
  storefront: StorefrontStatus
  seniority_months: number
  owner_name: string | null
  owner_email: string | null
  /** Quien paga: razón social y documento de su última renovación. */
  billing_customer_id?: number | null
  billing_name?: string | null
  billing_document?: string | null
  plan: string
  plan_detail: string
  plan_category: 'large' | 'medium' | 'small' | 'micro'
  plan_price: number
  plan_period: string
  plan_period_qty: number
  plan_expires_at: string | null
  current_month_sales: number
  prev_month_sales: number
  change_percent: number
  current_month_orders: number
  prev_month_orders: number
  last_order: string | null
  product_count: number
  health_score: number
  classification: 'healthy' | 'observation' | 'at_risk' | 'critical'
}

export interface StoreListMeta {
  current_page: number
  per_page: number
  total: number
  total_pages: number
  plan_categories?: string[]
}

export interface StoreListFilters {
  search: string
  plan: string
  classification: string
  status: string
  flag: string
  /** migrado | pendiente | mismatch | sin_datos | nuevo | legacy | nxdomain | externo */
  storefront: string
  sort: string
  order: 'ASC' | 'DESC'
  page: number
  per_page: number
}

export interface StorePlan {
  name: string
  price: number
  mrr: number
  period: string
  started_at: string
  expires_at: string
  days_remaining: number
  plan_id: number
  max_items: number
  max_pages: number
  max_users: number
  payment_note: string
}

export interface StoreConfig {
  flag: StoreFlag
  blocked: boolean
  is_test: boolean
  ssl_enabled: boolean
  domain: string | null
  domain_verified: boolean
  marketplace: boolean
  directory: boolean
  group_id: number
  fb_integration: boolean
  payment_alert: boolean
  umami_website_id: string | null
}

export type StoreConfigUpdate = Partial<StoreConfig> & { name?: string }

export interface StorePlanConfigUpdate {
  plan_id?: number
  expires_at?: string
  price?: number
  max_items?: number
  max_pages?: number
  max_users?: number
  payment_note?: string
  /** Obligatorio si cambia expires_at: queda en la bitácora del plan. */
  reason?: string
}

export interface StoreSales {
  current_month: number
  prev_month: number
  change_percent: number
  current_month_orders: number
  prev_month_orders: number
  last_order: string | null
  lifetime_total: number
  lifetime_orders: number
}

export interface StoreDetail {
  id: number
  name: string
  slug: string
  logo: string | null
  url: string
  email: string | null
  phone: string | null
  ruc: string | null
  razon_social: string | null
  created_at: string
  owner_name: string | null
  owner_email: string | null
  config: StoreConfig
  plan: StorePlan | null
  sales: StoreSales
  product_count: number
  health_score: number
  classification: 'healthy' | 'observation' | 'at_risk' | 'critical'
}

export interface DailySales {
  date: string
  sales: number
  orders: number
}

export interface StoreOrder {
  id: number
  order_number: string | null
  reference_code: string | null
  date: string
  total: number
  paid: boolean
  status: string
  customer_name: string
  customer_email: string | null
  item_count: number
}

export type PlanPaymentStatus = 'pendiente' | 'cobrado' | 'incobrable' | 'sin_cargo' | 'sin_clasificar'

export interface SubscriptionHistory {
  id: number
  plan_name: string
  price: number
  mrr: number
  period: string
  started_at: string
  expires_at: string
  status: 'active' | 'expired' | 'inactive'
  /** tiendaplan_status crudo: 1 activa, 3 reemplazada, 9 checkout sin completar */
  raw_status: number
  registered_at: string | null
  observation: string | null
  payment_note: string | null
  /** Vencimiento que corresponde por la duración del plan */
  expected_expires_at: string | null
  /** Días de más (+) o de menos (−) frente al esperado */
  expiry_diff_days: number | null
  expiry_mismatch: boolean
  invoiced: boolean
  invoice: string | null
  payment: {
    status: PlanPaymentStatus
    date: string | null
    method: string | null
    reference: string | null
    /** pasarela · superadmin · backfill (inferido, sin verificar) */
    source: string | null
    /** Fecha límite de pago de un cobro pendiente */
    due_date: string | null
  }
}

export interface PlanChange {
  id: number
  plan_row_id: number
  /** 'alta' o fechainicio · fechafinal · status · precio · plan_id · plandetalle_id · cobro_estado */
  field: string
  old_value: string | null
  new_value: string | null
  days_delta: number | null
  /** superadmin · comando · externo (panel legacy o SQL a mano) */
  origin: string | null
  user_id: number | null
  user_name: string | null
  reason: string | null
  db_user: string | null
  created_at: string
}

/** Cambio de la tienda fuera de su plan, hecho desde el superadmin. */
export interface StoreAdminEvent {
  id: number
  action: 'config' | 'blocked' | 'modules'
  /** config/blocked: {columna: [antes, después]}; modules: {added: [...], removed: [...]} */
  changes: Record<string, unknown>
  reason: string | null
  usuario_id: number | null
  user_name: string | null
  created_at: string
}

export interface PlanChangesResult {
  granted_days: number
  removed_days: number
  changes: PlanChange[]
}

export interface PlanPaymentUpdate {
  status: 'cobrado' | 'pendiente'
  date?: string
  method?: string
  reference?: string
  /** Solo pendiente: sin ella se conserva la fecha límite que tenía */
  due_date?: string
  note?: string
}

export interface TopProduct {
  name: string
  quantity_sold: number
  revenue: number
  order_count: number
}

// Alta manual de tiendas (superadmin)

export interface AvailablePlanDetail {
  plandetalle_id: number
  precio: number
}

export interface AvailablePlan {
  plan_id: number
  plan_titulo: string
  plan_descripcion: string
  max_items: number
  max_pages: number
  max_users: number
  is_superadmin: boolean
  has_pos: boolean
  monthly: AvailablePlanDetail | null
  annual: AvailablePlanDetail | null
}

export interface CreateStorePayload {
  business_name: string
  admin_name: string
  email: string
  phone?: string
  ruc?: string
  razon_social?: string
  address?: string
  // Ubigeo opcional de la sucursal (solo necesario si despachará pedidos)
  ubigeo?: number
  dpto?: string
  prov?: string
  dist?: string
  country?: string
  plan_id: number
  // Add-on PDV sobre un plan e-commerce (1 caja, +S/30/mes o +S/300/año)
  include_pos?: boolean
  subscription_type: 'trial' | 'paid'
  billing_frequency: 'monthly' | 'annual'
  start_date: string
  end_date: string
}

export interface CreateStoreResult {
  store_id: number
  slug: string
  usuario_id: number
  email_sent: boolean
  attached_existing_user: boolean
}

/**
 * Usuarios, sucursales y cajeros de una tienda (GET stores/:id/team), para
 * cobrar adicionales. `max_users` 0 = sin límite. Los cajeros PIN no ocupan
 * cupo de usuarios: son otra tabla y otro espacio de IDs.
 */
export interface StoreTeamSummary {
  users: number
  max_users: number
  /** 'store' si la tienda tiene un cupo propio, 'plan' si usa el del plan. */
  max_users_source: 'store' | 'plan'
  extra_users: number
  plan_name: string | null
  branches: number
  branches_published: number
  branches_with_cashiers: number
  cashiers_active: number
  failed_pin_30d: number
  /** Cupo de empleados del POS (todos los roles): incluidos del plan + adicionales. */
  pos_employees?: PosEmployeesQuota
}

/**
 * `limited` false = el plan no limita (PDV, planes sin el campo): `limit` y
 * `available` vienen en null. Los adicionales se cobran aparte y no se
 * pierden al renovar el plan.
 */
export interface PosEmployeesQuota {
  limited: boolean
  included: number
  extra: number
  limit: number | null
  active: number
  available: number | null
  can_add: boolean
  plan_name: string | null
}

export interface StoreTeamUser {
  id: number
  name: string
  email: string
  role_id: number
  role: string
  created_at: string | null
  last_login_any_store: string | null
  last_login_this_store: string | null
  logins_30d: number
  /** 0 = sin alcance por sucursal (ve todas). */
  branches_assigned: number
}

export interface StoreTeamBranch {
  id: number
  name: string
  address: string
  published: boolean
  warehouse: boolean
  cashiers: number
}

export interface StoreTeamCashier {
  id: number
  name: string
  role: string
  active: boolean
  last_login: string | null
  logins_30d: number
}

export interface StoreTeam {
  summary: StoreTeamSummary
  users: StoreTeamUser[]
  branches: StoreTeamBranch[]
  cashiers: StoreTeamCashier[]
}
