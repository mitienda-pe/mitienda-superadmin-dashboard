import api from './axios'

// Analítica web (Umami) de los sitios propios de la plataforma: la landing
// (mitienda.pe, tiendabox.ec, tiendabox.co) y el panel de tiendas (admin.*).
// Mismos endpoints y respuestas que la analítica web del backoffice.
export type AnalyticsSite = 'landing' | 'backoffice'

const base = (site: AnalyticsSite) => `/superadmin/${site}-analytics`

export interface StatValue {
  value: number
  prev: number
}

export interface SiteStats {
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

export interface SitePageviews {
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

export type SiteMetricType =
  | 'url' | 'referrer' | 'browser' | 'os' | 'device' | 'country' | 'event' | 'utm_campaign' | 'hostname'

type Range = { startAt: number; endAt: number }

const rangeParams = ({ startAt, endAt }: Range) => ({ start_at: startAt, end_at: endAt })

export async function getSiteStats(site: AnalyticsSite, range: Range) {
  const res = await api.get<{ data: SiteStats | null }>(`${base(site)}/stats`, { params: rangeParams(range) })
  return res.data.data
}

export async function getSitePageviews(site: AnalyticsSite, range: Range, unit: string) {
  const res = await api.get<{ data: SitePageviews | null }>(`${base(site)}/pageviews`, { params: { ...rangeParams(range), unit } })
  return res.data.data
}

export async function getSiteMetrics(site: AnalyticsSite, range: Range, type: SiteMetricType) {
  const res = await api.get<{ data: MetricItem[] | null }>(`${base(site)}/metrics`, { params: { ...rangeParams(range), type } })
  return res.data.data ?? []
}

export async function getSiteFunnel(site: AnalyticsSite, range: Range) {
  const res = await api.get<{ data: FunnelStep[] | null }>(`${base(site)}/funnel`, { params: rangeParams(range) })
  return res.data.data ?? []
}

export async function getSiteActive(site: AnalyticsSite) {
  const res = await api.get<{ data: { visitors: number } | null }>(`${base(site)}/active`)
  return res.data.data?.visitors ?? 0
}

/** Todo el panel del período: una hoja por sección (resumen, serie, páginas, fuentes…). */
export async function exportSiteReport(site: AnalyticsSite, range: Range, unit: string, format: 'csv' | 'xlsx') {
  const res = await api.get<Blob>(`${base(site)}/export`, {
    params: { ...rangeParams(range), unit, format },
    responseType: 'blob'
  })
  return res.data
}
