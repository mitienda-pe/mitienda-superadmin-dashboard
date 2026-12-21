<template>
  <tr class="border-t border-gray-100" :class="rowClass">
    <td class="py-2 pr-3" :class="indent ? 'pl-8' : 'px-3'">
      <button type="button" class="text-left hover:text-primary hover:underline" @click="toggle">
        <i class="pi text-[10px] mr-1 text-gray-400" :class="open ? 'pi-chevron-down' : 'pi-chevron-right'"></i>{{ label }}
      </button>
      <span class="text-xs text-gray-400"> · {{ row.movements }} mov.</span>
    </td>
    <td class="px-3 py-2 text-right tabular-nums">{{ amount(row.PEN, 'PEN') }}</td>
    <td class="px-3 py-2 text-right tabular-nums">{{ amount(row.USD, 'USD') }}</td>
    <td class="px-3 py-2 text-right tabular-nums">{{ amount(row.soles, 'PEN') }}</td>
  </tr>
  <tr v-if="open" class="bg-gray-50">
    <td colspan="4" class="px-3 py-2">
      <p v-if="loading" class="text-xs text-gray-400"><i class="pi pi-spin pi-spinner mr-1"></i>Cargando…</p>
      <p v-else-if="error" class="text-xs text-red-600">{{ error }}</p>
      <p v-else-if="items.length === 0" class="text-xs text-gray-400">Sin movimientos.</p>
      <table v-else class="w-full text-xs">
        <tbody>
          <tr v-for="(item, i) in items" :key="`${item.id}-${i}`" class="border-t border-gray-200 first:border-t-0 text-gray-600">
            <td class="py-1.5 pr-3 whitespace-nowrap">{{ formatDate(item.op_date) }}</td>
            <td class="py-1.5 pr-3 whitespace-nowrap">{{ item.account }}</td>
            <td class="py-1.5 pr-3">
              {{ item.description }}
              <span v-if="item.note" class="text-gray-400"> · {{ item.note }}</span>
            </td>
            <td class="py-1.5 pr-3 text-right tabular-nums whitespace-nowrap">{{ amount(item.amount, item.currency) }}</td>
            <td class="py-1.5 text-right whitespace-nowrap">
              <button type="button" class="text-primary hover:underline" @click="emit('show', item.id)">#{{ item.id }}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </td>
  </tr>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useFormatters } from '@/composables/useFormatters'
import { getBankInflowItems, accountingErrorMessage } from '@/api/accounting.api'
import type { BankInflowAmounts, BankInflowItem } from '@/types/accounting.types'

const props = defineProps<{
  row: BankInflowAmounts & { movements: number }
  label: string
  side: 'in' | 'out'
  groupKey: string
  from: string
  to: string
  indent?: boolean
  rowClass?: string
}>()
const emit = defineEmits<{ show: [movementId: number] }>()

const { formatDate } = useFormatters()

const open = ref(false)
const items = ref<BankInflowItem[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

function amount(value: number, currency: 'PEN' | 'USD') {
  if (value === 0) return '—'
  return `${currency === 'USD' ? 'US$' : 'S/'} ${value.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

let requestId = 0
async function load() {
  const id = ++requestId
  loading.value = true
  error.value = null
  try {
    const result = await getBankInflowItems(props.from, props.to, props.side, props.groupKey)
    if (id === requestId) items.value = result
  } catch (e) {
    if (id === requestId) error.value = accountingErrorMessage(e)
  } finally {
    if (id === requestId) loading.value = false
  }
}

function toggle() {
  open.value = !open.value
  if (open.value) load()
}

// Otro período: lo abierto se recarga con las fechas nuevas.
watch(() => [props.from, props.to], () => { if (open.value) load() })
</script>
