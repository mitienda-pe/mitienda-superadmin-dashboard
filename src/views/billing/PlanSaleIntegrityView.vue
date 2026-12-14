<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Ventas de planes que no cuadran</h1>
        <p class="text-sm text-gray-500 mt-1 max-w-3xl">
          Ventas vigentes con el comprobante anulado, o con un cargo de Culqi que figura en más de una venta. Las dos
          cosas corren vencimientos sin que nadie lo note: una venta que sobra le suma un período a la tienda y todo lo
          que viene después queda corrido.
        </p>
      </div>
      <div class="flex items-center gap-2">
        <Checkbox v-model="showAll" input-id="show-all" binary @change="load" />
        <label for="show-all" class="text-sm text-gray-600">Incluir las de hace más de un año</label>
      </div>
    </div>

    <p v-if="loading" class="text-sm text-gray-400"><i class="pi pi-spin pi-spinner mr-2"></i>Cargando…</p>
    <p v-else-if="error" class="text-sm text-red-600">{{ error }}</p>

    <template v-else>
      <!-- Comprobante anulado -->
      <section class="space-y-3">
        <h2 class="text-lg font-semibold text-gray-900">Comprobante anulado, venta vigente <span class="text-gray-400 font-normal">({{ voided.length }})</span></h2>
        <p class="text-sm text-gray-500 max-w-3xl">
          Cuando se anula en el panel de Nubefact, el libro marca el comprobante como anulado pero la venta sigue viva.
        </p>

        <div v-if="voided.length === 0" class="bg-white rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-500">
          <i class="pi pi-check-circle text-primary text-2xl mb-2 block"></i>
          Ninguna venta vigente tiene el comprobante anulado.
        </div>

        <div v-else class="bg-white rounded-xl border border-gray-200 overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th class="text-left px-3 py-2">Tienda</th>
                <th class="text-left px-3 py-2">Venta</th>
                <th class="text-left px-3 py-2">Período</th>
                <th class="text-left px-3 py-2">Anulado</th>
                <th class="text-left px-3 py-2">Diagnóstico</th>
                <th class="text-left px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in voided" :key="row.tiendaplan_id" class="border-t border-gray-100 align-top">
                <td class="px-3 py-2">
                  <router-link :to="`/stores/${row.tienda.id}`" class="text-primary hover:underline">{{ row.tienda.name }}</router-link>
                  <div class="text-xs text-gray-400">tienda {{ row.tienda.id }}</div>
                </td>
                <td class="px-3 py-2">
                  #{{ row.tiendaplan_id }} · {{ row.plan ?? '—' }}
                  <div class="text-xs text-gray-500 tabular-nums">{{ formatCurrency(row.price, 2) }}</div>
                </td>
                <td class="px-3 py-2 whitespace-nowrap">
                  {{ formatDate(row.start) }} → {{ formatDate(row.end) }}
                  <div v-if="!row.moves_dates" class="text-xs text-gray-400">0 días: no corre fechas</div>
                </td>
                <td class="px-3 py-2 whitespace-nowrap">
                  {{ row.invoice.number }}
                  <div class="text-xs text-gray-400">emitido {{ formatDate(row.invoice.issue_date) }}</div>
                </td>
                <td class="px-3 py-2 max-w-sm">
                  <span class="text-xs px-2 py-0.5 rounded-full" :class="KIND[row.kind].class">{{ KIND[row.kind].label }}</span>
                  <p class="text-xs text-gray-600 mt-1">{{ diagnosis(row) }}</p>
                </td>
                <td class="px-3 py-2 whitespace-nowrap">
                  <template v-if="row.kind === 'reemitida'">
                    <Dropdown
                      v-if="freeCandidates(row).length > 1"
                      v-model="choice[row.tiendaplan_id]"
                      :options="freeCandidates(row)"
                      option-label="number"
                      option-value="id"
                      placeholder="Elegir comprobante"
                      class="w-44 mb-2"
                    />
                    <Button
                      :label="`Apuntar a ${targetNumber(row) ?? '…'}`"
                      icon="pi pi-link"
                      size="small"
                      :disabled="!target(row)"
                      :loading="saving === row.tiendaplan_id"
                      @click="repoint(row)"
                    />
                  </template>
                  <router-link v-else :to="`/stores/${row.tienda.id}`" class="text-sm text-primary hover:underline">Ver la tienda</router-link>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Mismo cargo en varias ventas -->
      <section class="space-y-3">
        <h2 class="text-lg font-semibold text-gray-900">Un cargo de Culqi en más de una venta <span class="text-gray-400 font-normal">({{ conflicts.length }})</span></h2>
        <p class="text-sm text-gray-500 max-w-3xl">
          Un cobro paga un período de una tienda. Si dos ventas vigentes lo usan y el cargo no alcanza para las dos, una no
          se cobró. La conciliación bancaria dice a qué tienda le entró la plata.
        </p>

        <div v-if="conflicts.length === 0" class="bg-white rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-500">
          <i class="pi pi-check-circle text-primary text-2xl mb-2 block"></i>
          Ningún cargo figura en más de una venta sin explicación.
        </div>

        <div v-for="group in conflicts" :key="group.charge" class="bg-white rounded-xl border border-gray-200 p-4 space-y-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-mono text-sm text-gray-700 break-all">{{ group.charge }}</span>
            <span v-if="group.cross_store" class="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-700">Tiendas distintas</span>
            <span v-else class="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-800">Misma tienda</span>
            <span class="text-xs text-gray-500">{{ chargeSummary(group) }}</span>
          </div>
          <table class="w-full text-sm">
            <tbody>
              <tr v-for="r in group.rows" :key="r.tiendaplan_id" class="border-t border-gray-100" :class="{ 'text-gray-400': r.inert }">
                <td class="py-1.5 pr-3">
                  <router-link :to="`/stores/${r.tienda.id}`" class="text-primary hover:underline">{{ r.tienda.name }}</router-link>
                  <span class="text-xs text-gray-400"> · {{ r.tienda.id }}</span>
                  <span v-if="paidBy(group, r.tienda.id)" class="ml-1 text-xs text-green-700">pagó</span>
                </td>
                <td class="py-1.5 pr-3">#{{ r.tiendaplan_id }}</td>
                <td class="py-1.5 pr-3 whitespace-nowrap">
                  {{ formatDate(r.start) }} → {{ formatDate(r.end) }}
                  <span v-if="!r.moves_dates" class="text-xs text-gray-400">(0 días)</span>
                </td>
                <td class="py-1.5 pr-3 tabular-nums">{{ formatCurrency(r.price, 2) }}</td>
                <td class="py-1.5 pr-3">{{ r.invoice ?? '—' }}</td>
                <td class="py-1.5 text-xs text-gray-500">{{ r.source ?? '' }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <details v-if="explained.length" class="bg-white rounded-xl border border-gray-200 p-4">
          <summary class="cursor-pointer text-sm text-gray-600">
            {{ explained.length }} {{ explained.length === 1 ? 'cargo explicado' : 'cargos explicados' }}: no hay nada que corregir
          </summary>
          <div v-for="group in explained" :key="group.charge" class="mt-3 pt-3 border-t border-gray-100 space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-mono text-xs text-gray-600 break-all">{{ group.charge }}</span>
              <span class="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">{{ group.status === 'suma' ? 'Cubre la suma' : 'Fila vacía' }}</span>
              <span class="text-xs text-gray-500">{{ explanation(group) }}</span>
            </div>
            <div class="text-xs text-gray-500">
              <span v-for="(r, i) in group.rows" :key="r.tiendaplan_id">
                <template v-if="i > 0"> · </template>
                <router-link :to="`/stores/${r.tienda.id}`" class="text-primary hover:underline">{{ r.tienda.name }}</router-link>
                #{{ r.tiendaplan_id }} {{ formatCurrency(r.price, 2) }}{{ r.invoice ? ` (${r.invoice})` : '' }}
              </span>
            </div>
          </div>
        </details>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import Dropdown from 'primevue/dropdown'
import { useToast } from 'primevue/usetoast'
import { useFormatters } from '@/composables/useFormatters'
import {
  getPlanSaleIntegrity, repointPlanSale, planSaleIntegrityErrorMessage,
  type VoidedInvoiceSale, type SharedCharge
} from '@/api/planSaleIntegrity.api'

const toast = useToast()
const { formatDate, formatCurrency } = useFormatters()

const KIND: Record<VoidedInvoiceSale['kind'], { label: string; class: string }> = {
  duplicado: { label: 'Venta duplicada', class: 'bg-red-50 text-red-700' },
  reemitida: { label: 'Reemitida', class: 'bg-gray-100 text-gray-700' },
  sin_reemplazo: { label: 'Sin reemplazo', class: 'bg-amber-50 text-amber-800' }
}

const voided = ref<VoidedInvoiceSale[]>([])
const shared = ref<SharedCharge[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const showAll = ref(false)
const saving = ref<number | null>(null)
const choice = reactive<Record<number, number | null>>({})

const conflicts = computed(() => shared.value.filter((g) => g.status === 'conflicto'))
const explained = computed(() => shared.value.filter((g) => g.status !== 'conflicto'))

function paidBy(group: SharedCharge, tiendaId: number) {
  return group.paid_by.some((p) => p.id === tiendaId)
}

function chargeSummary(group: SharedCharge): string {
  const amount = group.charge_amount !== null ? `Cargo de ${formatCurrency(group.charge_amount, 2)}` : 'Monto del cargo desconocido (antes del banco importado): revisarlo en Culqi'
  if (group.paid_by.length === 0) return `${amount} · sin conciliar en el banco`
  return `${amount} · conciliado con ${group.paid_by.map((p) => `${p.invoice} (tienda ${p.id})`).join(', ')}`
}

function explanation(group: SharedCharge): string {
  if (group.status === 'suma') {
    return `El cargo de ${formatCurrency(group.charge_amount ?? 0, 2)} pagó las ${group.rows.length} ventas juntas.`
  }
  return 'Las demás filas son de S/ 0 y duran 0 días: no cobran ni corren fechas.'
}

function freeCandidates(row: VoidedInvoiceSale) {
  return row.candidates.filter((c) => c.plan_row_id === null)
}

function target(row: VoidedInvoiceSale): number | null {
  return row.replacement_id ?? choice[row.tiendaplan_id] ?? null
}

function targetNumber(row: VoidedInvoiceSale) {
  const id = target(row)
  return row.candidates.find((c) => c.id === id)?.number ?? null
}

function diagnosis(row: VoidedInvoiceSale): string {
  if (row.kind === 'duplicado') {
    const taken = row.candidates.find((c) => c.plan_row_id !== null)
    const other = taken ? `${taken.number} de la venta #${taken.plan_row_id}` : `el mismo cargo de la venta #${row.same_charge_rows[0]}`
    return row.moves_dates
      ? `Sobra: el cobro ya está en ${other}. Anularla y correr hacia atrás las ventas que vienen después.`
      : `Sobra (${other}), pero dura 0 días: no corre fechas.`
  }
  if (row.kind === 'reemitida') {
    const free = freeCandidates(row)
    return free.length === 1
      ? `Se reemitió como ${free[0].number}. La venta está bien; solo apunta al número anulado.`
      : `Hay ${free.length} comprobantes que podrían ser la reemisión: elige cuál.`
  }
  return 'Nada la reemplaza. Confirmar si se cobró: si no, la tienda tiene un período sin pagar; si sí, se facturó por fuera.'
}

async function load() {
  loading.value = true
  error.value = null
  try {
    const data = await getPlanSaleIntegrity(showAll.value)
    voided.value = data.voided
    shared.value = data.shared_charges
  } catch (e) {
    error.value = planSaleIntegrityErrorMessage(e)
  } finally {
    loading.value = false
  }
}

async function repoint(row: VoidedInvoiceSale) {
  const invoiceId = target(row)
  if (!invoiceId) return
  saving.value = row.tiendaplan_id
  try {
    const res = await repointPlanSale(row.tiendaplan_id, invoiceId)
    toast.add({ severity: 'success', summary: 'Venta corregida', detail: res.message, life: 8000 })
    voided.value = voided.value.filter((v) => v.tiendaplan_id !== row.tiendaplan_id)
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo corregir', detail: planSaleIntegrityErrorMessage(e), life: 10000 })
  } finally {
    saving.value = null
  }
}

onMounted(load)
</script>
