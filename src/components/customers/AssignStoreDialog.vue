<template>
  <Dialog
    :visible="visible"
    modal
    :draggable="false"
    :header="`Facturar ${store?.name ?? 'la tienda'} a…`"
    :style="{ width: '36rem' }"
    @update:visible="emit('update:visible', $event)"
  >
    <div class="space-y-4">
      <p class="text-sm text-gray-500">
        Busca la razón social o el RUC al que se le factura la tienda #{{ store?.tienda_id }}. Desde ahora sus
        renovaciones y comisiones se emiten a ese cliente; el armado automático del directorio respeta este vínculo.
      </p>

      <div class="relative">
        <i class="pi pi-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"></i>
        <InputText v-model="query" placeholder="RUC, DNI o razón social" class="w-full pl-10" autofocus aria-label="Buscar cliente" />
      </div>

      <p v-if="loading" class="text-sm text-gray-400"><i class="pi pi-spin pi-spinner mr-2"></i>Buscando…</p>
      <p v-else-if="error" class="text-sm text-red-600">{{ error }}</p>

      <ul v-else-if="customers.length" class="divide-y divide-gray-100 border border-gray-200 rounded-lg max-h-80 overflow-y-auto">
        <li v-for="c in customers" :key="c.id" class="flex items-center justify-between gap-3 px-3 py-2">
          <div class="min-w-0">
            <div class="font-medium text-gray-900 truncate">{{ c.name }}</div>
            <div class="text-xs text-gray-500 font-mono">{{ c.document_type }} {{ c.document }}</div>
            <div v-if="c.stores.length" class="text-xs text-gray-400 truncate">{{ c.stores.map(s => s.name).join(' · ') }}</div>
          </div>
          <Button
            :label="isCurrent(c) ? 'Ya se le factura' : 'Facturarle a este'"
            size="small"
            :outlined="!isCurrent(c)"
            :disabled="isCurrent(c) || saving !== null"
            :loading="saving === c.id"
            @click="assign(c.id)"
          />
        </li>
      </ul>

      <p v-else-if="searched" class="text-sm text-gray-500">Ningún cliente coincide con "{{ searched }}".</p>

      <div v-if="candidateDocument" class="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-gray-300 p-3 text-sm text-gray-600">
        <span>{{ candidateDocument }} no está en el directorio.</span>
        <Button
          :label="`Dar de alta con datos de ${candidateDocument.length === 8 ? 'RENIEC' : 'SUNAT'} y facturarle`"
          icon="pi pi-plus"
          size="small"
          :loading="saving === 0"
          :disabled="saving !== null"
          @click="createAndAssign"
        />
      </div>
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import { searchCustomers, createCustomer, assignCustomerStore, customerErrorMessage, type PlatformCustomer } from '@/api/customers.api'

const props = defineProps<{ visible: boolean; store: { tienda_id: number; name: string } | null }>()
const emit = defineEmits<{ 'update:visible': [boolean]; assigned: [{ customerId: number; name: string }] }>()

const toast = useToast()
const query = ref('')
const searched = ref('')
const loading = ref(false)
const error = ref<string | null>(null)
const customers = ref<PlatformCustomer[]>([])
const saving = ref<number | null>(null)

/** "Por confirmar" y demás documentos de nueves no son un cliente real. */
const isPlaceholder = (c: PlatformCustomer) => /^9+$/.test(c.document)
const isCurrent = (c: PlatformCustomer) => c.stores.some(s => s.tienda_id === props.store?.tienda_id && s.is_current)

const candidateDocument = computed(() => {
  const q = searched.value.trim()
  return /^\d{8}$|^\d{11}$/.test(q) && !customers.value.some(c => c.document === q) ? q : ''
})

watch(() => props.visible, (open) => {
  if (open) {
    query.value = ''
    searched.value = ''
    customers.value = []
    error.value = null
  }
})

let timer: ReturnType<typeof setTimeout> | null = null
let sequence = 0
watch(query, (q) => {
  if (timer) clearTimeout(timer)
  timer = setTimeout(async () => {
    const current = ++sequence
    if (q.trim().length < 2) {
      customers.value = []
      searched.value = ''
      return
    }
    loading.value = true
    error.value = null
    try {
      const data = await searchCustomers(q.trim())
      if (current !== sequence) return
      customers.value = data.customers.filter(c => !isPlaceholder(c))
      searched.value = q.trim()
    } catch (e) {
      if (current === sequence) error.value = customerErrorMessage(e, 'No se pudo buscar')
    } finally {
      if (current === sequence) loading.value = false
    }
  }, 300)
})

async function assign(customerId: number) {
  if (!props.store) return
  saving.value = customerId
  try {
    const customer = await assignCustomerStore(customerId, props.store.tienda_id, true)
    toast.add({ severity: 'success', summary: `${props.store.name} se factura a ${customer.name}`, life: 4000 })
    emit('assigned', { customerId, name: customer.name })
    emit('update:visible', false)
  } catch (e) {
    toast.add({ severity: 'error', summary: customerErrorMessage(e, 'No se pudo asignar'), life: 5000 })
  } finally {
    saving.value = null
  }
}

async function createAndAssign() {
  if (!props.store || !candidateDocument.value) return
  saving.value = 0
  try {
    const created = await createCustomer(candidateDocument.value)
    saving.value = null
    await assign(created.id)
  } catch (e) {
    toast.add({ severity: 'error', summary: customerErrorMessage(e, 'No se pudo dar de alta'), life: 5000 })
    saving.value = null
  }
}
</script>
