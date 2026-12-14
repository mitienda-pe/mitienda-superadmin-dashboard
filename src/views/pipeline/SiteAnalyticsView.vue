<template>
  <div class="p-6">
    <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">{{ config.title }}</h1>
        <p class="text-gray-600 mt-1">
          {{ config.subtitle }}
          <span v-if="activeVisitors > 0" class="ml-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
            <span class="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
            {{ activeVisitors }} en línea
          </span>
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <Dropdown v-model="selectedPeriod" :options="periodOptions" optionLabel="label" optionValue="value" class="w-48" />
        <Calendar
          v-if="selectedPeriod === 'custom'"
          v-model="customRange"
          selectionMode="range"
          :showIcon="true"
          :manualInput="false"
          :maxDate="today"
          dateFormat="dd/mm/yy"
          placeholder="Elige el rango"
          class="w-64"
        />
        <Button
          icon="pi pi-download"
          :label="exporting ? 'Exportando...' : 'Exportar'"
          severity="secondary"
          outlined
          :loading="exporting"
          :disabled="loading || exporting"
          aria-haspopup="true"
          aria-controls="landing_export_menu"
          @click="exportMenu?.toggle($event)"
        />
        <Menu ref="exportMenu" id="landing_export_menu" :model="exportMenuItems" :popup="true" />
      </div>
    </div>

    <div v-if="loading" class="flex justify-center items-center py-20">
      <i class="pi pi-spin pi-spinner text-4xl text-primary"></i>
    </div>

    <div v-else-if="error" class="bg-white rounded-xl border border-red-200 p-8 text-center">
      <i class="pi pi-exclamation-triangle text-3xl text-red-400 mb-3 block"></i>
      <p class="text-red-600 mb-4">{{ error }}</p>
      <Button label="Reintentar" size="small" @click="fetchData" />
    </div>

    <div v-else class="space-y-6">
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div v-for="kpi in kpis" :key="kpi.label" class="bg-white rounded-xl border border-gray-200 p-5">
          <p class="text-sm text-gray-500 mb-1">{{ kpi.label }}</p>
          <p class="text-2xl font-bold text-gray-900">{{ kpi.value }}</p>
          <p v-if="kpi.stat" class="text-xs mt-1" :class="changePercent(kpi.stat) >= 0 ? 'text-green-600' : 'text-red-600'">
            <i :class="changePercent(kpi.stat) >= 0 ? 'pi pi-arrow-up' : 'pi pi-arrow-down'" class="text-[10px]"></i>
            {{ Math.abs(changePercent(kpi.stat)) }}% vs período anterior
          </p>
        </div>
      </div>

      <div class="bg-white rounded-xl border border-gray-200 p-6">
        <h3 class="text-sm font-semibold text-gray-700 uppercase tracking-wider mb-4">Visitantes y páginas vistas</h3>
        <v-chart v-if="chartLabels.length" :option="chartOption" :autoresize="true" style="height: 300px" />
        <div v-else class="h-64 flex items-center justify-center text-gray-400">Sin datos para el período seleccionado</div>
      </div>

      <div class="bg-white rounded-xl border border-gray-200 p-6">
        <div class="flex items-start justify-between gap-4 mb-4">
          <h3 class="text-sm font-semibold text-gray-700 uppercase tracking-wider">{{ config.funnelTitle }}</h3>
          <p class="text-xs text-gray-400 max-w-md text-right">
            Eventos registrados desde el {{ config.eventsSince }}. Son conteos de eventos: alguien que repite un paso cuenta dos veces.
          </p>
        </div>
        <div class="space-y-3">
          <div v-for="(step, idx) in funnel" :key="step.step" class="flex items-center gap-4">
            <div class="w-44 text-sm text-gray-700 shrink-0">{{ step.step }}</div>
            <div class="flex-1">
              <div class="flex items-center gap-3">
                <div class="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
                  <div
                    class="h-6 rounded-full bg-primary transition-all flex items-center justify-end pr-2"
                    :style="{ width: Math.max(Math.min(step.rate, 100), step.count > 0 ? 2 : 0) + '%', opacity: 1 - idx * 0.12 }"
                  >
                    <span v-if="step.rate > 15" class="text-xs font-medium text-white">{{ formatNumber(step.count) }}</span>
                  </div>
                </div>
                <span class="text-sm font-medium text-gray-600 w-24 text-right">
                  {{ formatNumber(step.count) }} · {{ step.rate }}%
                </span>
              </div>
              <div v-if="idx > 0 && funnel[idx - 1].count > 0" class="text-xs text-gray-400 mt-0.5">
                {{ stepConversion(step, funnel[idx - 1]) }}% del paso anterior
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MetricsCard title="Páginas más visitadas" :items="metrics.url" :format-label="formatPage" />
        <MetricsCard title="Fuentes de tráfico" :items="metrics.referrer" :format-label="formatReferrer" />
        <MetricsCard title="Campañas UTM" :items="metrics.utm_campaign" :format-label="c => c || '(sin campaña)'" empty-text="Sin campañas registradas" />
        <MetricsCard title="Dominio" :items="metrics.hostname" />
        <MetricsCard title="Países" :items="metrics.country" :format-label="formatCountry" />
        <MetricsCard title="Dispositivos" :items="metrics.device" :format-label="formatDevice" />
        <MetricsCard title="Navegadores" :items="metrics.browser" />
        <MetricsCard title="Eventos" :items="metrics.event" :format-label="formatEvent" empty-text="Sin eventos registrados" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import Dropdown from 'primevue/dropdown'
import Calendar from 'primevue/calendar'
import Button from 'primevue/button'
import Menu from 'primevue/menu'
import { useToast } from 'primevue/usetoast'
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import MetricsCard from '@/components/pipeline/MetricsCard.vue'
import {
  exportSiteReport,
  getSiteActive,
  getSiteFunnel,
  getSiteMetrics,
  getSitePageviews,
  getSiteStats,
  type AnalyticsSite,
  type FunnelStep,
  type SiteMetricType,
  type SiteStats,
  type MetricItem,
  type StatValue
} from '@/api/site-analytics.api'

use([LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer])

const props = defineProps<{ site: AnalyticsSite }>()

// Lo que cambia entre sitios: textos, etiquetas de eventos y nombre del archivo.
const SITES: Record<AnalyticsSite, {
  title: string
  subtitle: string
  funnelTitle: string
  eventsSince: string
  eventLabels: Record<string, string>
  exportPrefix: string
}> = {
  landing: {
    title: 'Tráfico de la landing',
    subtitle: 'mitienda.pe, tiendabox.ec y tiendabox.co, medido con Umami (sin cookies)',
    funnelTitle: 'Embudo del registro',
    eventsSince: '10-dic-2026',
    eventLabels: {
      registro_inicio: 'Iniciaron el registro',
      registro_verificado: 'Verificaron su correo',
      registro_cuenta_creada: 'Crearon la cuenta',
      registro_completado: 'Configuraron su tienda'
    },
    exportPrefix: 'trafico_landing'
  },
  backoffice: {
    title: 'Uso del panel de tiendas',
    subtitle: 'admin.mitienda.pe, admin.tiendabox.ec y admin.tiendabox.co: todas las tiendas (en prueba y de pago), sin el equipo de MiTienda',
    funnelTitle: 'Embudo del alta de producto',
    eventsSince: '14-dic-2026',
    eventLabels: {
      producto_alta_abierta: 'Abrieron Nuevo producto',
      producto_creado: 'Crearon el producto',
      producto_alta_invalida: 'Intentaron guardar con errores',
      producto_foto_rechazada: 'Foto rechazada'
    },
    exportPrefix: 'uso_panel'
  }
}
const config = computed(() => SITES[props.site])

const METRIC_TYPES: SiteMetricType[] = ['url', 'referrer', 'utm_campaign', 'hostname', 'country', 'device', 'browser', 'event']

const toast = useToast()
const today = new Date()
const DAY_MS = 24 * 60 * 60 * 1000

const stats = ref<SiteStats | null>(null)
const metrics = ref<Partial<Record<SiteMetricType, MetricItem[]>>>({})
const funnel = ref<FunnelStep[]>([])
const chartLabels = ref<string[]>([])
const pageviewsSeries = ref<number[]>([])
const visitorsSeries = ref<number[]>([])
const activeVisitors = ref(0)
const loading = ref(true)
const error = ref<string | null>(null)
const exporting = ref(false)
const exportMenu = ref<InstanceType<typeof Menu> | null>(null)
let activeInterval: ReturnType<typeof setInterval> | null = null

const selectedPeriod = ref('30d')
const customRange = ref<Date[] | null>(null)
const periodOptions = [
  { label: 'Hoy', value: 'today' },
  { label: 'Ayer', value: 'yesterday' },
  { label: 'Últimos 7 días', value: '7d' },
  { label: 'Últimos 30 días', value: '30d' },
  { label: 'Este mes', value: 'this_month' },
  { label: 'Mes anterior', value: 'last_month' },
  { label: 'Últimos 90 días', value: '90d' },
  { label: 'Rango personalizado', value: 'custom' }
]

const hasCompleteCustomRange = computed(() =>
  Array.isArray(customRange.value) && customRange.value[0] instanceof Date && customRange.value[1] instanceof Date
)

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime()

// La granularidad sale del ancho del rango: seis meses por día son 180 puntos ilegibles.
function unitForSpan(spanMs: number): string {
  if (spanMs <= 2 * DAY_MS) return 'hour'
  if (spanMs <= 60 * DAY_MS) return 'day'
  if (spanMs <= 365 * DAY_MS) return 'week'
  return 'month'
}

// Los períodos cerrados (ayer, mes anterior) terminan cuando terminan, no ahora.
function dateRange() {
  const now = new Date()
  let startAt: number
  let endAt = now.getTime()

  switch (selectedPeriod.value) {
    case 'today':
      startAt = startOfDay(now)
      break
    case 'yesterday': {
      const y = new Date(now)
      y.setDate(y.getDate() - 1)
      startAt = startOfDay(y)
      endAt = endOfDay(y)
      break
    }
    case '7d':
      startAt = endAt - 7 * DAY_MS
      break
    case '90d':
      startAt = endAt - 90 * DAY_MS
      break
    case 'this_month':
      startAt = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
      break
    case 'last_month':
      startAt = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime()
      endAt = endOfDay(new Date(now.getFullYear(), now.getMonth(), 0))
      break
    case 'custom':
      if (hasCompleteCustomRange.value) {
        const [from, to] = customRange.value as Date[]
        startAt = startOfDay(from)
        endAt = Math.min(endOfDay(to), now.getTime())
      } else {
        startAt = endAt - 30 * DAY_MS
      }
      break
    default:
      startAt = endAt - 30 * DAY_MS
  }

  return { startAt, endAt, unit: unitForSpan(endAt - startAt) }
}

function formatNumber(n?: number): string {
  return (n || 0).toLocaleString('es-PE')
}

function changePercent(stat: StatValue): number {
  if (!stat.prev) return stat.value ? 100 : 0
  return Math.round(((stat.value - stat.prev) / stat.prev) * 100)
}

const kpis = computed(() => {
  const s = stats.value
  const visits = s?.visits?.value || 0
  const seconds = visits ? Math.round((s?.totaltime.value || 0) / visits) : 0
  return [
    { label: 'Visitantes', value: formatNumber(s?.visitors.value), stat: s?.visitors },
    { label: 'Páginas vistas', value: formatNumber(s?.pageviews.value), stat: s?.pageviews },
    { label: 'Tasa de rebote', value: `${visits ? Math.round((s!.bounces.value / visits) * 100) : 0}%`, stat: undefined },
    { label: 'Tiempo promedio', value: seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`, stat: undefined }
  ]
})

const chartOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  legend: { bottom: 0, data: ['Visitantes', 'Páginas vistas'], textStyle: { fontSize: 12 } },
  grid: { left: '3%', right: '4%', bottom: '12%', top: '4%', containLabel: true },
  xAxis: {
    type: 'category',
    data: chartLabels.value,
    axisLabel: { rotate: chartLabels.value.length > 15 ? 45 : 0, fontSize: 11 }
  },
  yAxis: { type: 'value', axisLabel: { fontSize: 11 }, minInterval: 1 },
  series: [
    {
      name: 'Visitantes',
      type: 'line',
      smooth: true,
      data: visitorsSeries.value,
      lineStyle: { color: '#00b2a6', width: 2 },
      itemStyle: { color: '#00b2a6' },
      areaStyle: { color: 'rgba(0, 178, 166, 0.12)' }
    },
    {
      name: 'Páginas vistas',
      type: 'line',
      smooth: true,
      data: pageviewsSeries.value,
      lineStyle: { color: '#64748b', width: 2 },
      itemStyle: { color: '#64748b' }
    }
  ]
}))

function stepConversion(step: FunnelStep, prev: FunnelStep): number {
  return Math.min(100, Math.round(step.count / prev.count * 100)) || 0
}

function formatPage(url: string): string {
  return url === '/' ? 'Inicio' : url
}

function formatReferrer(ref: string): string {
  return ref.replace(/^https?:\/\//, '').replace(/\/$/, '')
}

function formatDevice(device: string): string {
  return ({ desktop: 'Escritorio', mobile: 'Móvil', tablet: 'Tablet', laptop: 'Laptop' } as Record<string, string>)[device] || device
}

const countryNames = new Intl.DisplayNames(['es'], { type: 'region' })
function formatCountry(code: string): string {
  try {
    return countryNames.of(code) || code
  } catch {
    return code
  }
}

function formatEvent(event: string): string {
  return config.value.eventLabels[event] || event
}

async function fetchData() {
  loading.value = true
  error.value = null
  const { startAt, endAt, unit } = dateRange()
  const range = { startAt, endAt }

  try {
    const [statsData, series, funnelData, ...metricLists] = await Promise.all([
      getSiteStats(props.site, range),
      getSitePageviews(props.site, range, unit),
      getSiteFunnel(props.site, range),
      ...METRIC_TYPES.map(type => getSiteMetrics(props.site, range, type))
    ])

    stats.value = statsData
    funnel.value = funnelData
    metrics.value = Object.fromEntries(METRIC_TYPES.map((type, i) => [type, metricLists[i]]))

    const pv = series?.pageviews ?? []
    chartLabels.value = pv.map(p => {
      const d = new Date(p.x)
      return unit === 'hour'
        ? d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
        : d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })
    })
    pageviewsSeries.value = pv.map(p => p.y)
    visitorsSeries.value = (series?.sessions ?? []).map(s => s.y)
  } catch (e: any) {
    error.value = e?.response?.data?.message || 'No se pudo cargar la analítica'
  } finally {
    loading.value = false
  }
}

async function fetchActive() {
  try {
    activeVisitors.value = await getSiteActive(props.site)
  } catch {
    // El contador en vivo es accesorio: si falla, no se muestra.
  }
}

// Hora local a propósito: `toISOString()` es UTC y correría el día en Perú.
function stamp(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
}

async function handleExport(format: 'csv' | 'xlsx') {
  exporting.value = true
  const { startAt, endAt, unit } = dateRange()
  try {
    const blob = await exportSiteReport(props.site, { startAt, endAt }, unit, format)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${config.value.exportPrefix}_${stamp(startAt)}_${stamp(endAt)}.${format}`
    a.click()
    URL.revokeObjectURL(url)
  } catch (e: any) {
    toast.add({ severity: 'error', summary: 'Error al exportar', detail: e?.response?.data?.message || 'No se pudo generar el archivo', life: 5000 })
  } finally {
    exporting.value = false
  }
}

const exportMenuItems = [
  { label: 'Excel (.xlsx)', icon: 'pi pi-file-excel', command: () => handleExport('xlsx') },
  { label: 'CSV', icon: 'pi pi-file', command: () => handleExport('csv') }
]

onMounted(() => {
  fetchData()
  fetchActive()
  activeInterval = setInterval(fetchActive, 30000)
})

onUnmounted(() => {
  if (activeInterval) clearInterval(activeInterval)
})

watch(selectedPeriod, period => {
  // Con "Rango personalizado" recién elegido no hay fechas: se espera al Calendar.
  if (period === 'custom' && !hasCompleteCustomRange.value) return
  fetchData()
})

// /pipeline/landing ↔ /pipeline/backoffice reusan esta misma instancia.
watch(() => props.site, () => {
  activeVisitors.value = 0
  void fetchData()
  void fetchActive()
})

watch(customRange, () => {
  if (selectedPeriod.value === 'custom' && hasCompleteCustomRange.value) fetchData()
})
</script>
