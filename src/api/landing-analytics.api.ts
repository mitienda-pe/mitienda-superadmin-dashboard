import api from './axios'

// Analítica web de la landing (mitienda.pe, tiendabox.ec, tiendabox.co) desde
// Umami. Mismos endpoints y respuestas que la analítica web del backoffice,
// pero contra el website de la landing.
const BASE = '/superadmin/landing-analytics'

export interface StatValue {
  value: number
  prev: number
}

export interface LandingStats {
  pageviews: StatValue
  visitors: StatValue
  visits: StatValue
  bounces: StatValue
  totaltime: StatValue
}

export interface SeriesPoint {
  x: string
  y: number
}

export interface LandingPageviews {
  pageviews: SeriesPoint[]
  sessions: SeriesPoint[]
}

export interface MetricItem {
  x: string
  y: number
}

export interface FunnelStep {
  step: string
  count: number
  rate: number
}

export type LandingMetricType =
  | 'url' | 'referrer' | 'browser' | 'os' | 'device' | 'country' | 'event' | 'utm_campaign' | 'hostname'

type Range = { startAt: number; endAt: number }

const rangeParams = ({ startAt, endAt }: Range) => ({ start_at: startAt, end_at: endAt })

export async function getLandingStats(range: Range) {
  const res = await api.get<{ data: LandingStats | null }>(`${BASE}/stats`, { params: rangeParams(range) })
  return res.data.data
}

export async function getLandingPageviews(range: Range, unit: string) {
  const res = await api.get<{ data: LandingPageviews | null }>(`${BASE}/pageviews`, { params: { ...rangeParams(range), unit } })
  return res.data.data
}

export async function getLandingMetrics(range: Range, type: LandingMetricType) {
  const res = await api.get<{ data: MetricItem[] | null }>(`${BASE}/metrics`, { params: { ...rangeParams(range), type } })
  return res.data.data ?? []
}

export async function getLandingFunnel(range: Range) {
  const res = await api.get<{ data: FunnelStep[] | null }>(`${BASE}/funnel`, { params: rangeParams(range) })
  return res.data.data ?? []
}

export async function getLandingActive() {
  const res = await api.get<{ data: { visitors: number } | null }>(`${BASE}/active`)
  return res.data.data?.visitors ?? 0
}

/** Todo el panel del período: una hoja por sección (resumen, serie, páginas, fuentes…). */
export async function exportLandingReport(range: Range, unit: string, format: 'csv' | 'xlsx') {
  const res = await api.get<Blob>(`${BASE}/export`, {
    params: { ...rangeParams(range), unit, format },
    responseType: 'blob'
  })
  return res.data
}
