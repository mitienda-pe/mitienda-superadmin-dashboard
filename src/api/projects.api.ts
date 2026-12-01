import api from './axios'

export type ProjectStatus = 'propuesta' | 'en_curso' | 'terminado' | 'cancelado'
export type InstallmentStatus = 'pendiente' | 'por_facturar' | 'facturada' | 'cobrada'

/** Saldos de un proyecto. Todo SIN IGV. */
export interface ProjectBalance {
  amount: number
  planned: number
  invoiced: number
  collected: number
  to_invoice: number
  to_collect: number
  /** De lo por facturar, lo que ya venció o es un hito listo. */
  due_to_invoice: number
}

export interface ProjectInstallment {
  id: number
  seq: number
  label: string | null
  /** Texto de la línea de la factura: "Flujo de Rutina (6/6)". */
  line: string
  kind: 'fecha' | 'hito'
  due_date: string | null
  amount: number
  ready_at: string | null
  notes: string | null
  status: InstallmentStatus
  invoice: { id: number; number: string; date: string; net: number; total: number; collected: number } | null
}

export interface Project {
  id: number
  customer_id: number
  customer_name: string | null
  customer_document: string | null
  tienda_id: number | null
  tienda_name?: string | null
  name: string
  description: string | null
  currency: 'PEN' | 'USD'
  status: ProjectStatus
  start_date: string | null
  /** Armado desde el histórico: el total falta confirmarlo. */
  estimated: boolean
  notes: string | null
  balance: ProjectBalance
  /** Contratado menos planificado: si no es cero, el plan no cuadra. */
  plan_gap: number
  installment_count: number
  invoiced_count: number
  next: { seq: number; due_date: string | null; kind: 'fecha' | 'hito'; amount: number; status: InstallmentStatus } | null
  installments?: ProjectInstallment[]
}

export interface ProjectInput {
  customer_id?: number
  tienda_id?: number | null
  name?: string
  description?: string | null
  currency?: 'PEN' | 'USD'
  amount?: number
  status?: ProjectStatus
  start_date?: string | null
  notes?: string | null
  plan?: PlanInput
}

export interface PlanInput {
  count: number
  first_date: string
  every_months: number
}

export interface InstallmentInput {
  kind: 'fecha' | 'hito'
  label: string | null
  due_date: string | null
  amount: number
  notes?: string | null
}

const BASE = '/superadmin/projects'

export async function getProjects(params: { status?: string; customer_id?: number; q?: string } = {}) {
  const res = await api.get<{ data: { projects: Project[]; totals: Record<string, Omit<ProjectBalance, 'planned' | 'due_to_invoice'>>; statuses: Record<ProjectStatus, string> } }>(BASE, { params })
  return res.data.data
}

export async function getProject(id: number) {
  return (await api.get<{ data: Project }>(`${BASE}/${id}`)).data.data
}

export async function createProject(input: ProjectInput) {
  return (await api.post<{ data: Project }>(BASE, input)).data.data
}

export async function updateProject(id: number, input: ProjectInput) {
  return (await api.put<{ data: Project }>(`${BASE}/${id}`, input)).data.data
}

export async function deleteProject(id: number) {
  await api.delete(`${BASE}/${id}`)
}

export async function generateProjectPlan(id: number, plan: PlanInput) {
  return (await api.post<{ data: Project }>(`${BASE}/${id}/plan`, plan)).data.data
}

export async function addInstallment(projectId: number, input: InstallmentInput) {
  return (await api.post<{ data: Project }>(`${BASE}/${projectId}/installments`, input)).data.data
}

export async function updateInstallment(id: number, input: Partial<InstallmentInput>) {
  return (await api.put<{ data: Project }>(`${BASE}/installments/${id}`, input)).data.data
}

export async function deleteInstallment(id: number) {
  return (await api.delete<{ data: Project }>(`${BASE}/installments/${id}`)).data.data
}

export async function markInstallmentReady(id: number, ready: boolean) {
  return (await api.post<{ data: Project }>(`${BASE}/installments/${id}/ready`, { ready })).data.data
}

export function projectErrorMessage(e: any, fallback: string): string {
  const data = e?.response?.data
  const messages = data?.messages
  if (messages && typeof messages === 'object') {
    const first = Object.values(messages)[0]
    if (typeof first === 'string') return first
  }
  return data?.message || fallback
}

export function money(value: number, currency: string): string {
  const sign = value < 0 ? '−' : ''
  return `${sign}${currency === 'USD' ? 'US$' : 'S/'} ${Math.abs(value).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export const INSTALLMENT_STATUS: Record<InstallmentStatus, { label: string; cls: string }> = {
  pendiente: { label: 'Pendiente', cls: 'bg-gray-100 text-gray-600' },
  por_facturar: { label: 'Por facturar', cls: 'bg-amber-50 text-amber-800' },
  facturada: { label: 'Facturada', cls: 'bg-sky-50 text-sky-800' },
  cobrada: { label: 'Cobrada', cls: 'bg-green-50 text-green-700' }
}

export const PROJECT_STATUS: Record<ProjectStatus, { label: string; cls: string }> = {
  propuesta: { label: 'Propuesta', cls: 'bg-gray-100 text-gray-600' },
  en_curso: { label: 'En curso', cls: 'bg-primary/10 text-primary' },
  terminado: { label: 'Terminado', cls: 'bg-green-50 text-green-700' },
  cancelado: { label: 'Cancelado', cls: 'bg-red-50 text-red-700' }
}
