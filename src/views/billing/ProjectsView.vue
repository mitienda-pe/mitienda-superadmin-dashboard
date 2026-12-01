<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Proyectos</h1>
        <p class="text-sm text-gray-500 mt-1 max-w-3xl">
          Desarrollos, diseños e integraciones a la medida que se cobran por cuotas o por hitos. Montos sin IGV: lo
          facturado y lo cobrado salen de los comprobantes de cada cuota.
        </p>
      </div>
      <Button v-if="canWrite" label="Nuevo proyecto" icon="pi pi-plus" @click="openCreate" />
    </div>

    <!-- Totales de la cartera abierta, por moneda -->
    <div v-if="totalsList.length" class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div v-for="t in totalsList" :key="t.currency" class="bg-white rounded-xl border border-gray-200 p-4">
        <div class="text-xs uppercase tracking-wide text-gray-400 mb-2">Cartera abierta · {{ t.currency === 'USD' ? 'dólares' : 'soles' }} · sin IGV</div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <div><div class="text-gray-500">Contratado</div><div class="font-semibold tabular-nums">{{ money(t.amount, t.currency) }}</div></div>
          <div><div class="text-gray-500">Cobrado</div><div class="font-semibold tabular-nums text-green-700">{{ money(t.collected, t.currency) }}</div></div>
          <div><div class="text-gray-500">Por cobrar</div><div class="font-semibold tabular-nums" :class="t.to_collect > 0 ? 'text-amber-700' : ''">{{ money(t.to_collect, t.currency) }}</div></div>
          <div><div class="text-gray-500">Por facturar</div><div class="font-semibold tabular-nums">{{ money(t.to_invoice, t.currency) }}</div></div>
        </div>
      </div>
    </div>

    <!-- Por facturar: una factura por cliente -->
    <div v-if="toInvoice.length" class="bg-white rounded-xl border border-amber-200 p-4 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="font-semibold text-gray-900">Por facturar hasta fin de mes</h2>
          <p class="text-sm text-gray-500">Cuotas que vencen hasta el {{ formatDate(monthEnd) }} e hitos listos. Una factura por cliente; cada línea queda unida a su cuota.</p>
        </div>
      </div>
      <div v-for="g in toInvoice" :key="`${g.customer_id}-${g.currency}`" class="rounded-lg border border-gray-200">
        <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-gray-50 rounded-t-lg">
          <div class="text-sm">
            <span class="font-medium text-gray-900">{{ g.client.name }}</span>
            <span class="text-gray-500 font-mono text-xs ml-1">{{ g.client.document_number }}</span>
          </div>
          <div class="flex items-center gap-3">
            <span class="text-sm tabular-nums">{{ money(selectedTotal(g), g.currency) }} <span class="text-gray-500">+ IGV</span></span>
            <Button
              v-if="canWrite"
              label="Preparar factura"
              icon="pi pi-file-plus"
              size="small"
              :disabled="!selectedLines(g).length"
              @click="prepare(g)"
            />
          </div>
        </div>
        <ul class="divide-y divide-gray-100">
          <li v-for="l in g.lines" :key="l.installment_id" class="flex items-center gap-3 px-3 py-2 text-sm">
            <Checkbox v-model="picked[l.installment_id]" binary :inputId="`pick-${l.installment_id}`" />
            <label :for="`pick-${l.installment_id}`" class="flex-1 min-w-0">
              <span class="text-gray-900">{{ l.description }}</span>
              <span class="ml-2 text-xs" :class="l.overdue ? 'text-amber-700' : 'text-gray-500'">
                {{ l.kind === 'hito' ? 'hito listo' : (l.overdue ? `venció el ${formatDate(l.due_date)}` : `vence el ${formatDate(l.due_date)}`) }}
              </span>
            </label>
            <span class="tabular-nums whitespace-nowrap">{{ money(l.amount, g.currency) }}</span>
          </li>
        </ul>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-3">
      <SelectButton v-model="status" :options="STATUS_FILTERS" optionLabel="label" optionValue="value" :allowEmpty="false" @change="load" />
      <span class="relative">
        <i class="pi pi-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"></i>
        <InputText v-model="q" placeholder="Proyecto, cliente o RUC" class="pl-10 w-72" aria-label="Buscar proyecto" @keyup.enter="load" />
      </span>
    </div>

    <p v-if="loading" class="text-sm text-gray-400"><i class="pi pi-spin pi-spinner mr-2"></i>Cargando…</p>
    <p v-else-if="error" class="text-sm text-red-600">{{ error }}</p>
    <div v-else-if="!projects.length" class="bg-white rounded-xl border border-gray-200 p-8 text-center text-sm text-gray-500">
      No hay proyectos {{ status === 'abiertos' ? 'abiertos' : 'con ese filtro' }}.
    </div>

    <div v-else class="bg-white rounded-xl border border-gray-200 overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="text-xs uppercase text-gray-500 bg-gray-50">
          <tr>
            <th class="text-left px-4 py-2">Proyecto</th>
            <th class="text-left px-4 py-2">Avance</th>
            <th class="text-right px-4 py-2">Contratado</th>
            <th class="text-right px-4 py-2">Cobrado</th>
            <th class="text-right px-4 py-2">Por cobrar</th>
            <th class="text-right px-4 py-2">Por facturar</th>
            <th class="text-left px-4 py-2">Próxima cuota</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in projects" :key="p.id" class="border-t border-gray-100 align-top hover:bg-gray-50">
            <td class="px-4 py-2.5">
              <router-link :to="`/billing/projects/${p.id}`" class="font-medium text-gray-900 hover:text-primary">{{ p.name }}</router-link>
              <div class="text-xs text-gray-500">
                {{ p.customer_name }}
                <span class="ml-1 inline-flex rounded-full px-2 py-0.5" :class="PROJECT_STATUS[p.status].cls">{{ PROJECT_STATUS[p.status].label }}</span>
                <span v-if="p.estimated" class="ml-1 text-amber-700" v-tooltip.top="'Armado desde facturas pasadas: confirma el monto contratado'">· monto estimado</span>
                <span v-if="Math.abs(p.plan_gap) >= 0.01" class="ml-1 text-amber-700">· el plan {{ p.plan_gap > 0 ? 'no cubre' : 'excede' }} {{ money(Math.abs(p.plan_gap), p.currency) }}</span>
              </div>
            </td>
            <td class="px-4 py-2.5 min-w-[9rem]">
              <div class="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                <div class="h-full bg-primary" :style="{ width: pct(p) + '%' }"></div>
              </div>
              <div class="text-xs text-gray-500 mt-1">{{ p.invoiced_count }}/{{ p.installment_count }} facturadas</div>
            </td>
            <td class="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{{ money(p.balance.amount, p.currency) }}</td>
            <td class="px-4 py-2.5 text-right tabular-nums whitespace-nowrap text-green-700">{{ money(p.balance.collected, p.currency) }}</td>
            <td class="px-4 py-2.5 text-right tabular-nums whitespace-nowrap" :class="p.balance.to_collect > 0 ? 'text-amber-700 font-medium' : 'text-gray-400'">{{ money(p.balance.to_collect, p.currency) }}</td>
            <td class="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">
              {{ money(p.balance.to_invoice, p.currency) }}
              <div v-if="p.balance.due_to_invoice > 0" class="text-xs text-amber-700">{{ money(p.balance.due_to_invoice, p.currency) }} ya vencido</div>
            </td>
            <td class="px-4 py-2.5 text-xs whitespace-nowrap">
              <template v-if="p.next">
                <div>{{ p.next.seq }}/{{ p.installment_count }} · {{ money(p.next.amount, p.currency) }}</div>
                <div class="text-gray-500">{{ p.next.kind === 'hito' ? (p.next.status === 'por_facturar' ? 'hito listo' : 'hito') : formatDate(p.next.due_date) }}</div>
              </template>
              <span v-else class="text-gray-400">—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Alta -->
    <Dialog v-model:visible="creating" header="Nuevo proyecto" modal :draggable="false" :style="{ width: '40rem' }">
      <div class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-600 mb-1" for="customer-search">Cliente *</label>
          <div v-if="form.customer" class="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2 text-sm">
            <span>{{ form.customer.name }} <span class="text-gray-500 font-mono text-xs">{{ form.customer.document }}</span></span>
            <Button icon="pi pi-times" text rounded size="small" severity="secondary" aria-label="Cambiar cliente" @click="form.customer = null" />
          </div>
          <template v-else>
            <InputText id="customer-search" v-model="customerQuery" placeholder="Razón social o RUC" class="w-full" />
            <ul v-if="customerResults.length" class="mt-1 border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-48 overflow-y-auto">
              <li v-for="c in customerResults" :key="c.id">
                <button type="button" class="w-full text-left px-3 py-2 text-sm hover:bg-gray-50" @click="pickCustomer(c)">
                  {{ c.name }} <span class="text-gray-500 font-mono text-xs">{{ c.document }}</span>
                </button>
              </li>
            </ul>
          </template>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-600 mb-1" for="project-name">Nombre *</label>
          <InputText id="project-name" v-model="form.name" class="w-full" maxlength="200" placeholder="Así sale en la factura: «Integración SeaFacil»" />
        </div>
        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1" for="project-currency">Moneda</label>
            <Dropdown inputId="project-currency" v-model="form.currency" :options="['PEN', 'USD']" class="w-full" />
          </div>
          <div class="col-span-2">
            <label class="block text-sm font-medium text-gray-600 mb-1" for="project-amount">Monto contratado, sin IGV *</label>
            <InputNumber inputId="project-amount" v-model="form.amount" mode="decimal" :minFractionDigits="2" :maxFractionDigits="2" class="w-full" />
          </div>
        </div>
        <div class="rounded-lg bg-gray-50 p-3 space-y-2">
          <div class="text-sm font-medium text-gray-700">Plan de cuotas</div>
          <div class="grid grid-cols-3 gap-3">
            <div>
              <label class="block text-xs text-gray-600 mb-1" for="plan-count">Cuotas</label>
              <InputNumber inputId="plan-count" v-model="form.count" :min="1" :max="60" class="w-full" />
            </div>
            <div>
              <label class="block text-xs text-gray-600 mb-1" for="plan-first">Primera cuota</label>
              <InputText id="plan-first" v-model="form.first_date" type="date" class="w-full" />
            </div>
            <div>
              <label class="block text-xs text-gray-600 mb-1" for="plan-every">Cada (meses)</label>
              <InputNumber inputId="plan-every" v-model="form.every_months" :min="1" :max="12" class="w-full" />
            </div>
          </div>
          <p class="text-xs text-gray-500">
            {{ planPreview }} Los hitos sin fecha se agregan después, en la ficha del proyecto.
          </p>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-600 mb-1" for="project-notes">Notas</label>
          <Textarea id="project-notes" v-model="form.notes" rows="2" class="w-full" placeholder="Propuesta, alcance, acuerdos de pago…" />
        </div>
      </div>
      <template #footer>
        <Button label="Cancelar" text severity="secondary" @click="creating = false" />
        <Button label="Crear proyecto" :loading="saving" :disabled="!form.customer || !form.name.trim() || !form.amount" @click="create" />
      </template>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Dropdown from 'primevue/dropdown'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import SelectButton from 'primevue/selectbutton'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import { useAuthStore } from '@/stores/auth.store'
import { searchCustomers, type PlatformCustomer } from '@/api/customers.api'
import Checkbox from 'primevue/checkbox'
import {
  getProjects, createProject, getToInvoice, projectErrorMessage, money, PROJECT_STATUS, EMIT_DRAFT_KEY,
  type Project, type ToInvoiceGroup
} from '@/api/projects.api'

const router = useRouter()
const toast = useToast()
const authStore = useAuthStore()
const canWrite = computed(() => authStore.canWrite('finance'))

const STATUS_FILTERS = [
  { label: 'Abiertos', value: 'abiertos' },
  { label: 'Terminados', value: 'terminado' },
  { label: 'Cancelados', value: 'cancelado' },
  { label: 'Todos', value: '' }
]
const status = ref('abiertos')
const q = ref('')
const projects = ref<Project[]>([])
const totals = ref<Record<string, { amount: number; invoiced: number; collected: number; to_invoice: number; to_collect: number }>>({})
const loading = ref(false)
const error = ref<string | null>(null)

const totalsList = computed(() => Object.entries(totals.value).map(([currency, t]) => ({ currency, ...t })))

function formatDate(value: string | null): string {
  if (!value) return '—'
  const [y, m, d] = value.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}
function pct(p: Project): number {
  return p.balance.amount > 0 ? Math.min(100, Math.round((p.balance.invoiced / p.balance.amount) * 100)) : 0
}

// --- Por facturar ---
const toInvoice = ref<ToInvoiceGroup[]>([])
const picked = reactive<Record<number, boolean>>({})
const monthEnd = (() => {
  const d = new Date()
  return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0))
})()
function selectedLines(g: ToInvoiceGroup) {
  return g.lines.filter(l => picked[l.installment_id])
}
function selectedTotal(g: ToInvoiceGroup): number {
  return Math.round(selectedLines(g).reduce((s, l) => s + l.amount, 0) * 100) / 100
}
/** Deja el borrador al formulario de emisión manual, que hace la vista previa y emite. */
function prepare(g: ToInvoiceGroup) {
  const draft = {
    client: g.client,
    currency: g.currency,
    lines: selectedLines(g).map(l => ({ installment_id: l.installment_id, code: l.code ?? '', description: l.description, amount: l.amount, tags: l.tags }))
  }
  try {
    sessionStorage.setItem(EMIT_DRAFT_KEY, JSON.stringify(draft))
  } catch {
    toast.add({ severity: 'error', summary: 'El navegador no deja guardar el borrador', life: 5000 })
    return
  }
  router.push({ path: '/billing/emit', query: { from: 'projects' } })
}

async function load() {
  loading.value = true
  error.value = null
  try {
    const [data, groups] = await Promise.all([
      getProjects({ status: status.value || undefined, q: q.value.trim() || undefined }),
      getToInvoice()
    ])
    projects.value = data.projects
    totals.value = data.totals
    toInvoice.value = groups
    for (const g of groups) for (const l of g.lines) picked[l.installment_id] ??= true
  } catch (e) {
    error.value = projectErrorMessage(e, 'No se pudieron cargar los proyectos')
  } finally {
    loading.value = false
  }
}

// --- Alta ---
const creating = ref(false)
const saving = ref(false)
const form = reactive({
  customer: null as PlatformCustomer | null,
  name: '',
  currency: 'PEN' as 'PEN' | 'USD',
  amount: null as number | null,
  count: 1 as number | null,
  first_date: '',
  every_months: 1 as number | null,
  notes: ''
})
const customerQuery = ref('')
const customerResults = ref<PlatformCustomer[]>([])

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function openCreate() {
  const next = new Date()
  next.setMonth(next.getMonth() + 1, 1)
  Object.assign(form, { customer: null, name: '', currency: 'PEN', amount: null, count: 1, first_date: iso(next), every_months: 1, notes: '' })
  customerQuery.value = ''
  customerResults.value = []
  creating.value = true
}
function pickCustomer(c: PlatformCustomer) {
  form.customer = c
  customerResults.value = []
}

let timer: ReturnType<typeof setTimeout> | null = null
watch(customerQuery, (value) => {
  if (timer) clearTimeout(timer)
  timer = setTimeout(async () => {
    if (value.trim().length < 2) {
      customerResults.value = []
      return
    }
    try {
      customerResults.value = (await searchCustomers(value.trim())).customers.filter(c => !/^9+$/.test(c.document)).slice(0, 10)
    } catch {
      customerResults.value = []
    }
  }, 300)
})

const planPreview = computed(() => {
  const count = form.count ?? 0
  if (!form.amount || count < 1) return ''
  const each = Math.floor((form.amount / count) * 100) / 100
  return count === 1
    ? `Una cuota de ${money(form.amount, form.currency)} + IGV.`
    : `${count} cuotas de ${money(each, form.currency)} + IGV, cada ${form.every_months ?? 1} ${(form.every_months ?? 1) === 1 ? 'mes' : 'meses'}.`
})

async function create() {
  if (!form.customer || !form.amount) return
  saving.value = true
  try {
    const project = await createProject({
      customer_id: form.customer.id,
      name: form.name.trim(),
      currency: form.currency,
      amount: form.amount,
      start_date: form.first_date || null,
      notes: form.notes.trim() || null,
      plan: form.first_date && form.count ? { count: form.count, first_date: form.first_date, every_months: form.every_months ?? 1 } : undefined
    })
    creating.value = false
    router.push(`/billing/projects/${project.id}`)
  } catch (e) {
    toast.add({ severity: 'error', summary: projectErrorMessage(e, 'No se pudo crear el proyecto'), life: 6000 })
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>
