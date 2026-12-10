<template>
  <div class="rounded-lg border border-gray-200 p-3 space-y-2">
    <div class="text-sm font-medium text-gray-700">{{ title }}</div>
    <div v-if="loading" class="text-sm text-gray-400">Buscando boletas de SUNAT…</div>

    <!-- Con boletas importadas: el tributo de cada una -->
    <template v-else-if="boletas.length">
      <p class="text-xs text-gray-500">
        Este cargo pagó {{ boletas.length === 1 ? 'una boleta' : `${boletas.length} boletas` }} de SUNAT. Indica el tributo de cada una
        ("auto" = deducido por monto frente a lo calculado del mes). Se guarda también en Impuestos.
      </p>
      <table class="w-full text-sm">
        <tbody class="divide-y divide-gray-100">
          <tr v-for="b in boletas" :key="b.id">
            <td class="py-1.5 text-gray-600 whitespace-nowrap">Periodo {{ periodText(b.period) }}</td>
            <td class="py-1.5 text-xs text-gray-400 font-mono">orden {{ b.order_number }}</td>
            <td class="py-1.5 pl-2">
              <Dropdown v-model="boletaTax[b.id]" :options="taxOptions" optionLabel="label" optionValue="value" placeholder="Tributo" class="w-48 text-xs" inputClass="text-xs py-1" />
              <span v-if="b.tax_inferred && boletaTax[b.id] === b.tax" class="ml-1 text-xs text-gray-400">auto</span>
            </td>
            <td class="py-1.5 text-right tabular-nums">{{ money(b.amount) }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="boletaTotal > available + 0.004" class="text-xs text-amber-700">
        Las boletas suman {{ money(boletaTotal) }} y al movimiento le quedan {{ money(available) }}: revisa que sean de este cargo.
      </p>
    </template>

    <!-- Sin boletas: tributo, periodo e importe a mano -->
    <template v-else>
      <p class="text-xs text-gray-500">
        No hay boletas de SUNAT importadas para este cargo. Indica qué se pagó; si fue más de un tributo, agrega una línea por cada uno.
      </p>
      <div v-for="(row, k) in rows" :key="k" class="grid grid-cols-12 gap-2 items-center">
        <Dropdown v-model="row.tax" :options="taxOptions" optionLabel="label" optionValue="value" placeholder="Tributo" class="col-span-5" />
        <InputText v-model="row.period" type="month" class="col-span-3" />
        <InputNumber v-model="row.amount" mode="decimal" :minFractionDigits="2" :maxFractionDigits="2" :min="0" class="col-span-3" inputClass="w-full text-right" />
        <Button v-if="rows.length > 1" icon="pi pi-times" text rounded size="small" severity="secondary" class="col-span-1" @click="rows.splice(k, 1)" />
      </div>
      <div class="flex items-center justify-between text-xs">
        <Button label="Otro tributo" icon="pi pi-plus" text size="small" @click="addRow" />
        <span :class="Math.abs(left) > 0.004 ? 'text-amber-700' : 'text-gray-500'">
          {{ left > 0.004 ? `Queda ${money(left)} sin repartir` : left < -0.004 ? `Pasa por ${money(-left)}` : 'Repartido completo' }}
        </span>
      </div>
    </template>

    <p v-if="error" class="text-sm text-red-600">{{ error }}</p>
    <div v-if="!loading" class="flex justify-end">
      <Button :label="saveLabel" size="small" icon="pi pi-check" :loading="saving" @click="submit" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Button from 'primevue/button'
import Dropdown from 'primevue/dropdown'
import InputText from 'primevue/inputtext'
import InputNumber from 'primevue/inputnumber'
import { getBankSuggestions, reconcileBankMovement, accountingErrorMessage } from '@/api/accounting.api'
import type { BankMovement, BankMovementLink, MovementTaxPayment, SunatTax, SunatTaxPart } from '@/types/accounting.types'

const props = defineProps<{
  movementId: number
  currency: string
  /** Fecha del cargo: el periodo por defecto es el mes anterior. */
  opDate: string
  /** Lo que se puede repartir: lo que falta conciliar más lo ya marcado como impuestos. */
  available: number
  taxLabels: Partial<Record<SunatTax, string>>
  /** Partes ya marcadas, para cambiarlas. */
  existing?: BankMovementLink[]
  note?: string
  title: string
  saveLabel: string
}>()
const emit = defineEmits<{ saved: [result: { message: string; data: BankMovement; undo?: string }] }>()

const boletas = ref<MovementTaxPayment[]>([])
const boletaTax = reactive<Record<number, SunatTax | null>>({})
const rows = ref<{ tax: SunatTax | null; period: string; amount: number | null }[]>([])
const loading = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)

const taxOptions = computed(() => Object.entries(props.taxLabels).map(([value, label]) => ({ value, label })))
const boletaTotal = computed(() => boletas.value.reduce((t, b) => t + b.amount, 0))
const left = computed(() => Math.round((props.available - rows.value.reduce((t, r) => t + (r.amount ?? 0), 0)) * 100) / 100)

function money(value: number) {
  return `${props.currency === 'USD' ? 'US$' : 'S/'} ${value.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function periodText(period: string) {
  return `${period.slice(5)}/${period.slice(0, 4)}`
}

/** Lo de un mes se paga al mes siguiente. */
function previousMonth(date: string) {
  const d = new Date(`${date.slice(0, 7)}-01T00:00:00`)
  d.setMonth(d.getMonth() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function addRow() {
  rows.value.push({ tax: null, period: rows.value.at(-1)?.period ?? previousMonth(props.opDate), amount: left.value > 0 ? left.value : null })
}

onMounted(async () => {
  const marked = (props.existing ?? []).filter(l => l.label === 'impuestos' && l.tax)
  rows.value = marked.length
    ? marked.map(l => ({ tax: l.tax ?? null, period: l.tax_period ?? previousMonth(props.opDate), amount: l.amount }))
    : [{ tax: null, period: previousMonth(props.opDate), amount: props.available }]

  loading.value = true
  try {
    boletas.value = (await getBankSuggestions(props.movementId)).tax_payments ?? []
    for (const b of boletas.value) {
      boletaTax[b.id] = b.tax && b.tax !== 'otro' ? b.tax : null
    }
  } catch (e) {
    error.value = accountingErrorMessage(e)
  } finally {
    loading.value = false
  }
})

function parts(): SunatTaxPart[] | string {
  if (boletas.value.length) {
    if (boletas.value.some(b => !boletaTax[b.id])) return 'Indica el tributo de cada boleta'
    // Una parte por tributo y periodo, con sus boletas.
    const grouped = new Map<string, SunatTaxPart>()
    for (const b of boletas.value) {
      const tax = boletaTax[b.id] as SunatTax
      const key = `${tax}|${b.period}`
      if (!grouped.has(key)) grouped.set(key, { tax, payment_ids: [] })
      grouped.get(key)!.payment_ids!.push(b.id)
    }
    return [...grouped.values()]
  }
  if (rows.value.some(r => !r.tax)) return 'Indica el tributo de cada línea'
  if (rows.value.some(r => !/^\d{4}-\d{2}$/.test(r.period))) return 'Indica el periodo de cada línea'
  if (rows.value.some(r => !r.amount || r.amount <= 0)) return 'Indica el importe de cada línea'
  if (left.value < -0.004) return 'Los tributos suman más que el movimiento'
  return rows.value.map(r => ({ tax: r.tax as SunatTax, period: r.period, amount: r.amount as number }))
}

async function submit() {
  const taxes = parts()
  if (typeof taxes === 'string') {
    error.value = taxes
    return
  }
  saving.value = true
  error.value = null
  try {
    emit('saved', await reconcileBankMovement(props.movementId, { kind: 'impuestos', taxes, note: props.note?.trim() || undefined }))
  } catch (e) {
    error.value = accountingErrorMessage(e)
  } finally {
    saving.value = false
  }
}
</script>
