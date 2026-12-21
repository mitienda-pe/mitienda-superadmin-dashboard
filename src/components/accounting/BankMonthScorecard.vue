<template>
  <div class="bg-white rounded-xl border border-gray-200 p-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-1">
        <Button icon="pi pi-chevron-left" text rounded size="small" aria-label="Mes anterior" @click="shift(-1)" />
        <span class="text-sm font-semibold text-gray-800 capitalize w-36 text-center">{{ monthLabel }}</span>
        <Button icon="pi pi-chevron-right" text rounded size="small" aria-label="Mes siguiente" :disabled="isCurrentMonth" @click="shift(1)" />
      </div>
      <Button label="Ver detalle" icon="pi pi-chart-bar" size="small" text @click="emit('detail', range[0], range[1])" />
    </div>

    <p v-if="error" class="text-sm text-red-600 mt-2">{{ error }}</p>

    <div v-else class="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-3" :class="{ 'opacity-50': loading }">
      <div>
        <div class="text-xs text-gray-500">Entró a la empresa</div>
        <div class="text-2xl font-bold text-gray-900 tabular-nums">{{ data ? money(data.total.soles) : '—' }}</div>
        <div v-if="data" class="text-xs text-gray-400 mt-1">
          Cobros a clientes {{ money(data.sales.soles) }}
          <template v-if="loans > 0"> · préstamos {{ money(loans) }}</template>
        </div>
      </div>
      <div>
        <div class="text-xs text-gray-500">Salió de la empresa</div>
        <div class="text-2xl font-bold text-gray-900 tabular-nums">{{ data ? money(data.outflows.total.soles) : '—' }}</div>
        <div v-if="data" class="text-xs text-gray-400 mt-1">Pagos a proveedores y gastos {{ money(payments) }}</div>
      </div>
      <div>
        <div class="text-xs text-gray-500">Neto</div>
        <div class="text-2xl font-bold tabular-nums" :class="data && data.net.soles < 0 ? 'text-red-600' : 'text-primary'">
          {{ data ? signed(data.net.soles) : '—' }}
        </div>
        <div v-if="data" class="text-xs mt-1" :class="pending > 0 ? 'text-orange-600' : 'text-gray-400'">
          <template v-if="pending > 0">{{ pending }} movimientos sin conciliar incluidos</template>
          <template v-else>Sin contar transferencias entre cuentas propias</template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Button from 'primevue/button'
import { getBankInflows, accountingErrorMessage } from '@/api/accounting.api'
import type { BankInflows } from '@/types/accounting.types'

const emit = defineEmits<{ detail: [from: string, to: string] }>()

const today = new Date()
const month = ref(new Date(today.getFullYear(), today.getMonth(), 1))
const data = ref<BankInflows | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)

function iso(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const isCurrentMonth = computed(() => month.value.getFullYear() === today.getFullYear() && month.value.getMonth() === today.getMonth())
const range = computed<[string, string]>(() => {
  const m = month.value
  const last = new Date(m.getFullYear(), m.getMonth() + 1, 0)
  return [iso(m), iso(isCurrentMonth.value ? today : last)]
})
const monthLabel = computed(() => month.value.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' }))

const loans = computed(() => data.value?.origins.find((o) => o.key === 'prestamos')?.soles ?? 0)
const payments = computed(() => data.value?.outflows.destinations.find((o) => o.key === 'pagos')?.soles ?? 0)
const pending = computed(() => {
  if (!data.value) return 0
  const count = (list: BankInflows['origins']) => list.find((o) => o.key === 'sin_conciliar')?.movements ?? 0
  return count(data.value.origins) + count(data.value.outflows.destinations)
})

function money(value: number) {
  return `S/ ${value.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function signed(value: number) {
  return (value < 0 ? '−' : '+') + money(Math.abs(value))
}

function shift(delta: number) {
  month.value = new Date(month.value.getFullYear(), month.value.getMonth() + delta, 1)
}

let requestId = 0
async function load() {
  const id = ++requestId
  loading.value = true
  error.value = null
  try {
    const result = await getBankInflows(...range.value)
    if (id === requestId) data.value = result
  } catch (e) {
    if (id === requestId) error.value = accountingErrorMessage(e)
  } finally {
    if (id === requestId) loading.value = false
  }
}

watch(range, load, { immediate: true })
</script>
