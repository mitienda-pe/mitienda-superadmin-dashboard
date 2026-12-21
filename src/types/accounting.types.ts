// Contabilidad de gestión: gastos de MiTienda (la empresa), no de un comercio.

export interface ExpenseCategory {
  id: number
  /** Agrupa en el estado de resultados: Planilla, Operación, Impuestos… */
  group_name: string
  name: string
  is_payroll: boolean
  is_active: boolean
  /** Bloque del estado de resultados donde cae. */
  statement_function: StatementFunction
}

export type StatementFunction = 'costo' | 'admin' | 'ventas' | 'financiero' | 'excluido'

/** De dónde sale una línea del estado: con esto se pide su detalle. */
export type IncomeStatementSource =
  | { kind: 'revenue'; key: string }
  | { kind: 'payroll'; function: string; concept: string }
  | { kind: 'expense'; function: string; category: string }

export interface IncomeStatementRow {
  type: 'section' | 'group' | 'line' | 'subtotal' | 'total' | 'result'
  label: string
  /** Un valor por mes, en el orden de `periods`; vacío en los títulos. */
  values: number[]
  total: number | null
  note: string | null
  source?: IncomeStatementSource | null
}

export interface IncomeStatementDetailItem {
  date: string | null
  period: string
  /** Cliente, persona o proveedor. */
  who: string
  document: string | null
  description: string | null
  /** Moneda original, si no era en soles. */
  original: string | null
  /** Con el signo del estado: los gastos en negativo. */
  amount: number
  link: { type: 'expense' | 'invoice' | 'payroll'; id?: number; search?: string; period?: string }
}

export interface IncomeStatementDetail {
  kind: IncomeStatementSource['kind']
  period: string | null
  items: IncomeStatementDetailItem[]
  groups: { who: string; amount: number; count: number }[]
  total: number
  count: number
}

export interface IncomeStatement {
  year: number
  periods: string[]
  rows: IncomeStatementRow[]
  coverage: {
    payroll_months: string[]
    expense_months: string[]
    unclassified: number
    untagged_income: number
  }
  /** Ventas y gastos directos por línea de negocio; lo común no se reparte. */
  by_line?: {
    lines: Array<{ key: string; name: string; revenue: number; direct: number; contribution: number }>
    common_costs: number
    result: number
    tagged_costs: number
  }
}

export type PayeeKind = 'proveedor' | 'empleado'

export interface Payee {
  id: number
  kind: PayeeKind
  document: string
  name: string
  default_category_id: number | null
  default_category_name: string | null
  /** Empleado: lo que se le paga al mes; con esto se genera la planilla. */
  default_amount: number | null
  /** Cómo aparece en el estado de cuenta, separado por comas: sus consumos se vuelven gasto solos. */
  match_terms: string
  notes: string | null
  is_active: boolean
  expense_count: number
}

export interface PayeeInput {
  kind: PayeeKind
  name: string
  document?: string
  default_category_id?: number | null
  default_amount?: number | null
  match_terms?: string
  notes?: string
  is_active?: boolean
}

/** `nota_credito` solo llega por importación del SIRE, con importes negativos. */
export type ExpenseDocumentKind =
  | 'factura' | 'boleta' | 'recibo_honorarios' | 'planilla' | 'sin_comprobante' | 'otro' | 'nota_credito'
export type ExpensePaymentStatus = 'pendiente' | 'parcial' | 'pagado'
export type ExpensePaymentFilter = 'all' | 'open' | 'vencido' | 'pagado'

export interface Expense {
  id: number
  payee_id: number
  payee_name: string
  payee_kind: PayeeKind
  payee_document: string
  category_id: number
  category_name: string
  category_group: string
  document_kind: ExpenseDocumentKind
  document_number: string | null
  issue_date: string
  due_date: string | null
  /** AAAA-MM al que corresponde el gasto; puede no ser el mes de la fecha. */
  period: string
  /** Mes del servicio (devengado) si no es el del comprobante. */
  service_period?: string | null
  currency: 'PEN' | 'USD'
  exchange_rate: number | null
  net: number
  tax: number
  total: number
  description: string | null
  business_line: string | null
  /** 1 vigente, 2 anulado. */
  status: number
  /** null si está anulado. */
  payment_status: ExpensePaymentStatus | null
  paid_amount: number
  balance: number
  is_overdue: boolean
  /** Compra personal con factura a nombre de la empresa: no es un gasto de la empresa. */
  is_personal?: boolean
  source: 'manual' | 'sire' | 'planilla' | 'xml'
  /** Solo en un gasto anulado: por qué, cuándo y quién (null si fue una corrección del sistema). */
  void_reason?: string | null
  voided_at?: string | null
  voided_by_name?: string | null
}

export interface ExpenseInput {
  payee_id: number
  category_id: number
  issue_date: string
  total: number
  tax?: number
  document_kind?: ExpenseDocumentKind
  document_number?: string
  due_date?: string
  period?: string
  service_period?: string
  currency?: 'PEN' | 'USD'
  exchange_rate?: number
  description?: string
  business_line?: string
}

/** Importes en soles; lo que está en dólares va convertido con su tipo de cambio. */
export interface ExpenseSummary {
  expenses: number
  total: number
  net: number
  tax: number
  unpaid_count: number
  unpaid: number
  overdue_count: number
  overdue: number
  /** Compras personales del periodo (no son de la empresa): su IGV se excluye del SIRE. */
  personal?: { count: number; tax: number; total: number }
  by_category: { group_name: string; name: string; expenses: number; net: number; total: number }[]
}

export interface ExpenseFilters {
  period: string
  category_id: number | null
  kind: PayeeKind | ''
  payment: ExpensePaymentFilter
  search: string
  page: number
  /** Los anulados no salen si no se piden. */
  include_voided?: boolean
  /** 'personal': solo las compras personales (no son de la empresa). */
  status?: 'personal' | null
}

/** Resultado de importar (o previsualizar) el registro de compras del SIRE. */
export interface SireImportResult {
  executed: boolean
  read: number
  created: number
  duplicates: number
  new_payees: number
  new_payee_names: string[]
  /** Entran en "Por clasificar": el SIRE no dice para qué fue la compra. */
  unclassified: number
  /** Cargos de banco y notas de crédito: entran como ya pagados. */
  settled: number
  total_pen: number
  by_month: Record<string, number>
  skipped: { id: string; reason: string }[]
}

export interface ExpensePayment {
  id: number
  paid_at: string
  amount: number
  method: string
  reference: string | null
  note: string | null
}

export interface ExpensePayments {
  expense: Expense
  payments: ExpensePayment[]
}

// --- Bancos ---

export interface BankAccount {
  id: number
  bank: string
  name: string
  number: string
  cci: string
  currency: 'PEN' | 'USD'
  /** Último saldo que informó el banco en un archivo importado. */
  balance: number | null
  balance_at: string | null
  is_active: boolean
  movements: number
  /** Movimientos sin conciliar del todo. */
  pending: number
  first_date: string | null
  last_date: string | null
  /** Caja de efectivo: sin estado de cuenta, sus movimientos se anotan a mano; el saldo es la suma de ellos. */
  is_cash?: boolean
}

export interface BankMovementLink {
  id: number
  kind: 'cobro' | 'pago' | 'otro'
  amount: number
  label: string | null
  /** Texto ya armado: "Cobro de F003-1916 · Cliente". */
  text: string
  note: string | null
  invoice_id: number | null
  expense_id: number | null
  /** Comprobante enlazado (factura cobrada o del gasto) y su fecha de emisión. */
  doc_number: string | null
  doc_date: string | null
  payee_name: string | null
  /** El otro lado de una transferencia, cambio o pago de tarjeta. */
  counterpart_movement_id: number | null
  counterpart_account: string | null
  counterpart_date: string | null
  /** La cuota de préstamo que paga (Bancos → "Préstamo" con cuota). */
  loan_installment_id?: number | null
  loan_installment_due?: string | null
  /** «Aporte o retiro de socios»: de qué socio es y qué es. */
  partner_id?: number | null
  partner_kind?: PartnerKind | null
  /** «Impuestos (SUNAT)»: qué tributo y de qué periodo (AAAA-MM). */
  tax?: SunatTax | null
  tax_period?: string | null
}

export type PartnerKind = 'prestamo' | 'adelanto' | 'capital'

/** Lo que se le paga a SUNAT y se elige en Bancos. */
export type SunatTax = 'igv' | 'renta' | 'renta_anual' | 'quinta' | 'essalud' | 'onp' | 'multa'

/**
 * Una parte de un cargo a SUNAT. Con boletas importadas, `payment_ids` (el
 * importe y el periodo salen de ellas); sin boletas, `period` y `amount`.
 */
export interface SunatTaxPart {
  tax: SunatTax
  period?: string
  amount?: number
  payment_ids?: number[]
}

/** Boleta de SUNAT pagada con un cargo del banco, con su tributo puesto a mano o deducido. */
export interface MovementTaxPayment {
  id: number
  order_number: string
  period: string
  amount: number
  tax: SunatTax | 'otro' | null
  tax_inferred: boolean
}

export interface Partner {
  id: number
  name: string
  document: string | null
}

export interface PartnerBalance {
  in: number
  out: number
  /** Préstamos del socio menos lo devuelto: la empresa se lo debe. */
  loans: number
  /** Gastos personales o adelantos menos lo devuelto: el socio se lo debe. */
  advances: number
  capital: number
  /** loans − advances: positivo, la empresa le debe al socio. */
  net: number
}

export interface PartnerMovement {
  link_id: number
  movement_id: number
  date: string
  account: string
  currency: 'PEN' | 'USD'
  description: string
  reference: string | null
  note: string | null
  /** Con el signo del banco: + entró a la empresa, − salió. */
  signed: number
  partner_id: number | null
  kind: PartnerKind | null
}

export interface PartnerLedger {
  partners: Array<Partner & {
    balances: Partial<Record<'PEN' | 'USD', PartnerBalance>>
    movements: PartnerMovement[]
    payroll_payable: { total: number; items: Array<{ expense_id: number; description: string; period: string | null; pending: number }> }
  }>
  unassigned: PartnerMovement[]
  kinds: Record<PartnerKind, string>
}

export interface BankMovement {
  id: number
  account_id: number
  account_name: string
  bank: string
  currency: 'PEN' | 'USD'
  op_date: string
  description: string
  /** Ingreso positivo, salida negativa. */
  amount: number
  itf: number
  reference: string | null
  status: 'pendiente' | 'parcial' | 'conciliado'
  /** Lo que falta conciliar, sin signo. */
  remaining: number
  links: BankMovementLink[]
  /** Anotado a mano en una caja: se puede borrar mientras no esté conciliado. */
  manual?: boolean
  /** Quién pagó, según el reporte de Culqi o Mercado Pago. */
  payer?: BankPayer | null
}

/** Quien pagó un cobro de Culqi o Mercado Pago. */
export interface BankPayer {
  name: string | null
  email: string | null
  document: string | null
  /** Motivo o concepto del cobro (el título del link de pago). */
  note: string | null
}

/** Quien pagó y a qué tiendas apunta su correo o documento. */
export interface BankPayerContext extends BankPayer {
  stores: { id: number; name: string; via: string }[]
  documents: string[]
}

export interface BankMovementFilters {
  account_id: number | null
  period: string
  /** `unpaired`: transferencias, pagos de tarjeta o retiros conciliados sin enlazar el otro lado. */
  status: 'all' | 'pending' | 'done' | 'unpaired'
  direction: '' | 'in' | 'out'
  search: string
  /** Columna del orden; sin ella, lo más reciente primero. */
  sort?: 'op_date' | 'description' | 'amount' | 'status' | 'id'
  dir?: 'asc' | 'desc'
  page: number
}

export interface BankInflowAmounts {
  PEN: number
  USD: number
  /** Todo en soles: los dólares al tipo de venta del día de cada abono. */
  soles: number
}

export interface BankInflowOrigin extends BankInflowAmounts {
  key: string
  label: string
  /** false: se muestra para revisarlo, pero no suma al total. */
  in_total: boolean
  /** Es un cobro a clientes (directo, detracción o vía pasarela). */
  sales: boolean
  movements: number
}

export interface BankInflows {
  from: string
  to: string
  accounts: { id: number; bank: string; name: string; currency: string; last_date: string | null }[]
  origins: BankInflowOrigin[]
  total: BankInflowAmounts
  sales: BankInflowAmounts
  own_transfers: BankInflowAmounts & { movements: number }
  /** Lo que salió, por destino; importes sin signo. `in_total`/`movements` igual que en los orígenes. */
  outflows: {
    destinations: BankInflowOrigin[]
    total: BankInflowAmounts
    own_transfers: BankInflowAmounts & { movements: number }
  }
  /** Lo que entró menos lo que salió. */
  net: BankInflowAmounts
  missing_rates: number
}

/** Una parte de un movimiento detrás de una cifra de "Ingresos y egresos". */
export interface BankInflowItem {
  id: number
  op_date: string
  account: string
  description: string
  note: string | null
  currency: 'PEN' | 'USD'
  amount: number
  soles: number
}

export interface BankMovementSummary {
  movements: number
  pending: number
  inflow: number
  outflow: number
  itf: number
}

export type DetractionRowStatus = 'conciliado' | 'reasignado' | 'anotado' | 'saldo_favor' | 'ya_estaba' | 'no_encontrado' | 'aviso'

export interface DetractionReportRow {
  constancia: string
  period: string
  supplier_ruc: string
  supplier_name: string
  buyer_ruc: string
  buyer_name: string
  date: string
  amount: number
  serie: string
  number: number
  document: string
  /** venta: nos depositaron · compra: depositamos al proveedor */
  side: 'venta' | 'compra' | 'ajena'
  status: DetractionRowStatus
  message: string
  movement_id: number | null
  target_id: number | null
}

export interface DetractionReportResult {
  executed: boolean
  rows: DetractionReportRow[]
  counts: Partial<Record<DetractionRowStatus, number>>
}

export interface BankImportResult {
  executed: boolean
  bank: string
  account_number: string | null
  currency: 'PEN' | 'USD'
  balance: number | null
  account_id: number | null
  account_name: string | null
  will_create_account: boolean
  /** El archivo no dice de qué cuenta es: hay que elegirla. */
  needs_account: boolean
  read: number
  created: number
  duplicates: number
  /** Entraron ya conciliados porque el archivo dice qué son (abonos de Culqi al banco). */
  auto_marked?: number
  /** Ya cargados a los que el archivo les completó quién pagó. */
  payers_filled?: number
  from: string | null
  to: string | null
  inflow: number
  outflow: number
  /** Lo que el archivo trae y no se carga (p. ej. ventas de Culqi en otra moneda). */
  warnings?: string[]
  /** Monedas que trae el archivo (Culqi mezcla soles y dólares): se carga una por vez. */
  currencies?: string[]
}

export interface InvoiceSuggestion {
  id: number
  number: string
  issue_date: string
  customer_name: string
  customer_document: string
  total: number
  open_amount: number
  currency: string
  same_amount: boolean
  net_of_detraction: boolean
  /** El importe del movimiento es la detracción (12 % o 10 %) de este comprobante. */
  detraction_match?: boolean
  /** El RUC de quien depositó es el del cliente. */
  document_match?: boolean
  /** Es de la tienda o del cliente de quien pagó (por su correo o documento). */
  payer_match?: boolean
  name_match: boolean
  number_match: boolean
  /** Este depósito confirma un cobro ya anotado (hoja de ingresos, a mano): no crea otro abono. */
  confirms_payment?: { paid_at: string; method: string | null; amount: number }
  /** Hallada con el buscador: factura en dólares en la cuenta de detracciones (soles). */
  foreign_detraction?: boolean
  /** El depósito en soles es la detracción de esta factura en dólares. */
  usd_detraction?: {
    usd: number
    pct: number
    implied_rate: number
    invoice_rate: number
    official_rate: number | null
    /** Con el TC oficial de la fecha de la factura sale exacto el depósito. */
    rate_match: boolean
  }
  /** Hallada con el buscador: factura en dólares en una cuenta en soles que no es la de detracciones. */
  foreign_pen?: boolean
  /** El depósito en soles paga esta factura en dólares (cuenta que no es la de detracciones). */
  pen_for_usd?: PenForUsdFit
}

/** Un depósito en soles contra el saldo en dólares de una factura. */
export interface PenForUsdFit {
  open_usd: number
  /** Soles del depósito / saldo en dólares. */
  implied_rate: number
  /** Venta SBS del cierre anterior a la fecha del depósito. */
  official_rate: number
  /** < 0: entraron menos soles de los que vale el saldo al TC oficial. */
  deviation: number
  /** Dólares que cubre el depósito al TC oficial (tope: el saldo). */
  usd_at_official: number
  /** Lo que quedaría por cobrar si se abona al TC oficial. */
  shortfall_usd: number
  /** Soles de más (+) o de menos (−) contra el saldo al TC oficial. */
  fx_difference: number
}

/** Gasto pagado que una entrada puede estar devolviendo. */
export interface RefundCandidate {
  id: number
  payee_name: string
  payee_kind: string
  category_name: string
  document_number: string | null
  issue_date: string
  period: string
  description: string | null
  total: number
  paid_amount: number
  currency: 'PEN' | 'USD'
  /** Lo pagado alcanza para devolver lo que falta conciliar del movimiento. */
  fits: boolean
}

export interface ExpenseSuggestion {
  id: number
  payee_name: string
  payee_kind: PayeeKind
  category_name: string
  document_number: string | null
  issue_date: string
  period: string
  total: number
  open_amount: number
  currency: string
  same_amount: boolean
  /** Fecha del pago anotado sin movimiento que esta salida confirma: no crea otro pago. */
  unconfirmed_payment?: string
  name_match: boolean
  description?: string | null
  /** Gasto en soles que se paga desde una cuenta en dólares (un sueldo pagado en parte en dólares). */
  usd_for_pen?: {
    official_rate: number
    soles_at_official: number
    /** Equivalente en soles que trae la glosa ("SUELDO PARCIAL JAVIER 3,380.10"). */
    glosa_soles: number | null
    suggested_soles: number
    /** Dólares del movimiento que se llevan esos soles; si son menos que el movimiento, el resto queda para otro gasto. */
    usd_part: number
    implied_rate: number
  }
}

export type ReconcileInput =
  | { kind: 'cobro'; invoice_id: number; amount?: number }
  | { kind: 'pago'; expense_id: number; amount?: number }
  | { kind: 'pagos'; items: { expense_id: number; amount: number }[] }
  /** Entrada que devuelve parte o todo un gasto ya pagado: el gasto baja a lo que costó. */
  | { kind: 'reembolso'; expense_id: number; amount?: number }
  | { kind: 'gasto'; payee_id: number; category_id: number; document_kind?: string; tax?: number; period?: string; description?: string }
  | { kind: 'otro'; label: string; note?: string; partner_id?: number; partner_kind?: PartnerKind }
  /** «Impuestos (SUNAT)» con lo que se pagó; vuelve a marcar uno ya marcado (reemplaza sus partes). */
  | { kind: 'impuestos'; taxes: SunatTaxPart[]; note?: string }
  | { kind: 'transferencia'; counterpart_id: number }
  | { kind: 'detraccion_usd'; invoice_id: number }
  /** Depósito en soles que paga una factura en dólares; sin usd_amount, se abona todo su saldo. */
  | { kind: 'cobro_soles_usd'; invoice_id: number; usd_amount?: number }
  /** Salida en dólares que paga un gasto en soles; sin soles_amount, los de la glosa o al TC oficial. */
  | { kind: 'pago_usd_soles'; expense_id: number; soles_amount?: number; usd_amount?: number }
  /** Retiro del banco que fue a la caja (o depósito que salió de ella): crea el otro lado en la caja. */
  | { kind: 'caja'; cash_account_id: number }
  /** Débito que paga una cuota de préstamo: la cuota queda pagada. */
  | { kind: 'cuota'; installment_id: number; amount?: number }
  | { kind: 'cliente'; customer_document: string; invoice_ids: number[]; retention?: boolean }

/** Lo que un cliente tiene sin cobrar, de lo más antiguo a lo más nuevo. */
export interface CustomerOpenInvoices {
  customer_name: string
  customer_document: string
  /** Ya entregó comprobantes de retención. */
  retention_agent: boolean
  invoices: {
    id: number
    number: string
    issue_date: string
    due_date: string | null
    total: number
    open_amount: number
    /** Saldo menos el 3 % que retiene un agente; igual al saldo si no aplica. */
    net_of_retention: number
    /** "Por confirmar": puede que ya esté cobrada y falte registrarlo. */
    unconfirmed: boolean
  }[]
}

// --- Planilla ---

export interface PayrollSettings {
  year: number
  /** Son los de un año anterior: falta confirmar los de este. */
  inherited: boolean
  uit: number
  minimum_wage: number
  /** Tasas como fracción: 0.09 es 9 %. */
  essalud_rate: number
  /** Sueldos por gratificación: 0.5 en pequeña empresa. */
  gratification_factor: number
  insurance_cap: number
  life_insurance: number
  /** Remuneraciones diarias de CTS y días de vacaciones por año: 15 y 15 en pequeña empresa. */
  cts_days: number
  vacation_days: number
}

export interface PensionFund {
  id: number
  name: string
  kind: 'afp' | 'onp' | 'ninguno'
  payee_name: string | null
  contribution_rate: number
  insurance_rate: number
  commission_rate: number
  is_active: boolean
}

export interface EmployeeSalary {
  id: number
  effective_from: string
  base_salary: number
  work_condition: number
  family_allowance: boolean
  note: string | null
}

export interface Employee {
  payee_id: number
  name: string
  document: string
  is_active: boolean
  position: string | null
  start_date: string | null
  end_date: string | null
  pension_fund_id: number | null
  pension_name: string | null
  cuspp: string | null
  /** Saldo inicial de vacaciones; sin él no hay saldo que mostrar. */
  vacation_opening_days: number | null
  vacation_opening_date: string | null
  vacation_taken: number
  vacation_balance: number | null
  /** Reparto de su costo en el estado de resultados; suman 100. */
  share_cost: number
  share_admin: number
  share_sales: number
  current_salary: EmployeeSalary | null
  salaries: EmployeeSalary[]
}

/** Cómo salió la retención de renta de quinta del mes. */
export interface IncomeTaxDetail {
  projected: number
  deduction: number
  annual_tax: number
  withheld: number
  divisor: number
  extra: number
  amount: number
}

export interface PayrollLine {
  id: number
  payee_id: number
  payee_name: string
  payee_document: string
  position: string | null
  pension_name: string | null
  days_worked: number
  has_family_allowance: boolean
  /** Lo pactado para el mes; `basic` y `work_condition` son lo pagado según los días. */
  base_salary: number
  work_condition_full: number
  basic: number
  family_allowance: number
  work_condition: number
  commissions: number
  bonus: number
  gratification: number
  gratification_bonus: number
  gratification_manual: boolean
  /** Depósito de CTS del mes: no es parte del neto. */
  cts: number
  cts_manual: boolean
  vacation_days: number
  vacation_pay: number
  /** Lo que se devenga en el mes por cada beneficio, se pague o no. */
  accrual_gratification: number
  accrual_cts: number
  accrual_vacation: number
  accruals: number
  /** Costo con los beneficios cuando se ganan, no cuando se pagan. */
  accrued_cost: number
  taxable: number
  gross: number
  onp: number
  afp_contribution: number
  afp_insurance: number
  afp_commission: number
  /** ONP o AFP: lo retenido para pensiones. */
  pension: number
  income_tax: number
  income_tax_manual: boolean
  income_tax_detail: IncomeTaxDetail | null
  advances: number
  other_deductions: number
  deductions: number
  net: number
  essalud: number
  life_insurance: number
  /** Bruto más aportes del empleador. */
  cost: number
  note: string | null
}

export interface PayrollLineInput {
  days_worked?: number
  base_salary?: number
  work_condition_full?: number
  has_family_allowance?: boolean
  commissions?: number
  bonus?: number
  /** null deja que el sistema la calcule (julio y diciembre). */
  gratification?: number | null
  gratification_bonus?: number
  /** null deja que el sistema la calcule (mayo y noviembre). */
  cts?: number | null
  vacation_days?: number
  advances?: number
  other_deductions?: number
  /** null vuelve al cálculo del sistema. */
  income_tax?: number | null
  note?: string
}

export interface PayrollExpense {
  id: number
  payee_name: string
  category_name: string
  description: string | null
  due_date: string | null
  total: number
  paid_amount: number
  payment_status: 'pendiente' | 'parcial' | 'pagado'
  /** Cada pago con el movimiento del banco que lo concilió (null si se anotó sin banco). */
  payments: PayrollExpensePayment[]
}

export interface PayrollExpensePayment {
  id: number
  paid_at: string
  amount: number
  method: string | null
  reference: string | null
  movement: {
    id: number
    account_name: string
    currency: string
    op_date: string
    amount: number
    /** Lo del movimiento que se aplicó a este pago, en la moneda de la cuenta. */
    applied: number
    description: string
  } | null
}

export interface Payroll {
  period: string
  settings: PayrollSettings
  payroll: { id: number; status: 'borrador' | 'cerrada'; with_expenses: boolean; closed_at: string | null } | null
  lines: PayrollLine[]
  totals: Record<string, number>
  /** Personal del mes que aún no está en la planilla; `problem` dice qué le falta. */
  pending: { payee_id: number; name: string; ready: boolean; problem: string | null }[]
  expenses: PayrollExpense[]
}

export interface PayrollPeriod {
  period: string
  status: 'borrador' | 'cerrada'
  with_expenses: boolean
  people: number
  gross: number
  net: number
  cost: number
}

// --- Flujo de caja ---

export interface CashAccount {
  id: number
  name: string
  currency: 'PEN' | 'USD'
  /** null = el banco no lo informa y nadie lo puso: no suma al saldo inicial. */
  balance: number | null
  balance_at: string | null
  balance_pen: number | null
}

export interface CashFlowLine {
  key: string
  section: 'in' | 'out'
  label: string
  /** Un importe por semana, sin signo. */
  values: number[]
  /** Sale de un promedio, no de un documento: se puede apagar. */
  estimated: boolean
  basis: string
  plan_item_id?: number
}

export interface CashPlanItem {
  id: number
  kind: 'ingreso' | 'egreso'
  name: string
  amount: number
  currency: 'PEN' | 'USD'
  frequency: 'unica' | 'mensual' | 'semanal'
  start_date: string
  end_date: string | null
  note: string | null
  is_active: boolean
}

export type CashPlanItemInput = Omit<CashPlanItem, 'id'>

export interface CashFlow {
  today: string
  weeks: { start: string; end: string }[]
  exchange_rate: number
  accounts: CashAccount[]
  lines: CashFlowLine[]
  notes: { kind: 'receivable' | 'payable'; amount: number; text: string }[]
  loans: LoanSummary[]
  plan_items: CashPlanItem[]
}

/** Un préstamo según su cronograma: da por pagada toda cuota ya vencida, salvo en SUNAT (la paga su boleta). */
export interface LoanSummary {
  id: number
  lender: string
  name: string
  /** SUNAT: número de resolución; banco: número de crédito (o de solicitud). */
  number: string | null
  currency: 'PEN' | 'USD'
  principal: number
  annual_rate: number | null
  installments: number
  paid_count: number
  /** Solo SUNAT: cuotas vencidas sin pagar (siguen dentro de outstanding y remaining). */
  overdue_count: number
  overdue: number
  /** Capital que falta devolver. */
  outstanding: number
  /** Todo lo que falta pagar, con intereses y seguro. */
  remaining: number
  next: { due_date: string; total: number } | null
  last_due: string | null
  /** Del año en curso: el capital no es gasto; el interés y el seguro sí. */
  year_principal: number
  year_interest: number
  year_insurance: number
  /** Cada cuota del cronograma con su estado y con qué se pagó. */
  schedule?: LoanScheduleItem[]
}

export interface LoanScheduleItem {
  /** 0 = cuota inicial (en SUNAT, la de acogimiento). */
  number: number
  due_date: string
  total: number
  paid_at: string | null
  /** vencida: solo SUNAT, vencida sin boleta. Fuera de SUNAT lo vencido se da por pagado. */
  status: 'pagada' | 'vencida' | 'por_vencer'
  /** Boletas de SUNAT ligadas a la cuota y cargos del banco conciliados contra ella. */
  payments: { order_number: string | null; paid_at: string | null; amount: number; movement_id: number | null }[]
}

// --- Beneficios adeudados ---

export type BenefitConcept = 'gratificacion' | 'cts' | 'vacaciones' | 'otro'

export interface BenefitDebtItem {
  /** Cada deuda es un gasto por pagar: sus pagos son los del gasto. */
  expense_id: number
  concept: BenefitConcept
  description: string
  due_date: string
  total: number
  paid: number
  balance: number
}

export interface BenefitDebts {
  people: { payee_id: number; name: string; owed: number; paid: number; balance: number; items: BenefitDebtItem[] }[]
  totals: { owed: number; paid: number; balance: number }
}

/** Arqueo de una caja: lo contado contra lo anotado. */
export interface CashCountResult {
  date: string
  system: number
  counted: number
  difference: number
  /** La diferencia, anotada como movimiento por conciliar (null si cuadró). */
  movement: BankMovement | null
}
