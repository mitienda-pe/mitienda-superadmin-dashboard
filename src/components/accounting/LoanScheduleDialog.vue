<template>
  <Dialog :draggable="false" v-model:visible="visible" :header="isBank ? 'Cargar préstamo del banco' : 'Cargar fraccionamiento de SUNAT'" modal :style="{ width: '44rem' }" :breakpoints="{ '768px': '96vw' }">
    <div class="space-y-3">
      <p v-if="isBank" class="text-sm text-gray-600">
        El PDF del <b>cronograma de pagos del BCP</b> (o el estado de cuenta de la línea Capital de Trabajo de BBVA) con su clave.
        El número del crédito, la tasa y el desgravamen salen del PDF. Si el crédito ya está cargado, se reemplazan sus cuotas
        y las pagadas siguen pagadas.
      </p>
      <p v-else class="text-sm text-gray-600">
        El cronograma de la resolución, en CSV: una cuota por fila con <b>número; vencimiento; amortización; interés; total</b>
        (fechas DD/MM/AAAA). Si el número ya está cargado, se reemplazan sus cuotas y las pagadas siguen pagadas.
      </p>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <template v-if="isBank">
          <InputText v-model="form.password" type="password" autocomplete="off" placeholder="Clave del PDF (p. ej. el RUC)" class="w-full" @keyup.enter="preview" />
          <InputText v-model="form.name" placeholder="Nombre (opcional)" class="w-full" />
        </template>
        <template v-else>
          <InputText v-model="form.name" placeholder="Nombre, p. ej. Fraccionamiento IGV 05-2026" class="w-full" />
          <InputText v-model="form.number" placeholder="N.º de documento (0230…)" class="w-full" />
        </template>
      </div>
      <div class="flex items-center gap-3">
        <input type="file" :accept="isBank ? '.pdf,application/pdf' : '.csv,text/csv'" class="block w-full text-sm text-gray-600" @change="onFile" />
        <Button :label="isBank ? 'Leer PDF' : 'Leer CSV'" icon="pi pi-file" size="small" severity="secondary" outlined :loading="saving" :disabled="!form.file" @click="preview" />
      </div>

      <div v-if="result" class="space-y-2 text-sm">
        <p v-if="isBank">
          <b>{{ result.name }}</b> · {{ result.lender }} n.º {{ result.number }}
          <template v-if="result.annual_rate !== null"> · TEA {{ result.annual_rate }} %</template>
          <template v-if="result.disbursed_at"> · desembolsado el {{ formatDate(result.disbursed_at) }}</template>
        </p>
        <p>
          <b>{{ result.installments.length }}</b> cuotas, del {{ formatDate(result.first_due) }} al {{ formatDate(result.last_due) }}
          · capital {{ money(result.principal) }} · interés {{ money(result.interest) }}
          <template v-if="result.insurance > 0"> · desgravamen {{ money(result.insurance) }}</template>
          · total {{ money(result.total) }}
          · <span :class="result.created ? 'text-gray-600' : 'text-amber-700'">{{ result.created ? 'nuevo' : 'ya existe: se reemplazan sus cuotas' }}</span>
        </p>
        <div class="max-h-60 overflow-y-auto border border-gray-200 rounded-lg">
          <table class="w-full text-xs">
            <thead class="bg-gray-50 text-gray-500 sticky top-0">
              <tr>
                <th class="px-2 py-1 text-left font-medium">N.º</th>
                <th class="px-2 py-1 text-left font-medium">Vence</th>
                <th class="px-2 py-1 text-right font-medium">Amortización</th>
                <th class="px-2 py-1 text-right font-medium">Interés</th>
                <th class="px-2 py-1 text-right font-medium">Cuota</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              <tr v-for="i in result.installments" :key="i.number">
                <td class="px-2 py-1">{{ i.number }}</td>
                <td class="px-2 py-1 whitespace-nowrap">{{ formatDate(i.due_date) }}</td>
                <td class="px-2 py-1 text-right tabular-nums">{{ money(i.principal) }}</td>
                <td class="px-2 py-1 text-right tabular-nums">{{ money(i.interest) }}</td>
                <td class="px-2 py-1 text-right tabular-nums">{{ money(i.total) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
    <template #footer>
      <Button label="Cancelar" text @click="visible = false" />
      <Button label="Cargar" icon="pi pi-check" :loading="saving" :disabled="!result" @click="save" />
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import InputText from 'primevue/inputtext'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import { useToast } from 'primevue/usetoast'
import { importLoanSchedule, accountingErrorMessage, type LoanScheduleImport } from '@/api/accounting.api'

/** bank: PDF del banco (BCP o línea BBVA), se ve en Flujo de caja; sunat: CSV de un fraccionamiento. */
const props = defineProps<{ kind: 'bank' | 'sunat' }>()
const emit = defineEmits<{ loaded: [] }>()

const toast = useToast()
const visible = ref(false)
const saving = ref(false)
const form = reactive({ name: '', number: '', password: '', file: null as File | null })
const result = ref<LoanScheduleImport | null>(null)
const isBank = computed(() => props.kind === 'bank')

function money(amount: number): string {
  return `S/ ${amount.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatDate(date: string): string {
  const [y, m, d] = date.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

function open() {
  Object.assign(form, { name: '', number: '', password: '', file: null })
  result.value = null
  visible.value = true
}

function onFile(event: Event) {
  form.file = (event.target as HTMLInputElement).files?.[0] ?? null
  result.value = null
}

async function preview() {
  if (!form.file) return
  result.value = null
  saving.value = true
  try {
    result.value = (await importLoanSchedule(form.file, form.name, form.number, false, form.password)).data
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo leer', detail: accountingErrorMessage(e), life: 7000 })
  } finally {
    saving.value = false
  }
}

async function save() {
  if (!form.file) return
  saving.value = true
  try {
    const res = await importLoanSchedule(form.file, form.name, form.number, true, form.password)
    toast.add({ severity: 'success', summary: res.message, life: 6000 })
    visible.value = false
    emit('loaded')
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo cargar', detail: accountingErrorMessage(e), life: 7000 })
  } finally {
    saving.value = false
  }
}

defineExpose({ open })
</script>
