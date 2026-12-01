<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Clientes</h1>
      <p class="text-sm text-gray-500 mt-1 max-w-3xl">
        Quien paga (la razón social y el RUC a los que se factura) y sus tiendas. Busca por cualquier dato: RUC o DNI,
        razón social, nombre comercial, subdominio, dominio, número de tienda, o el correo, teléfono o nombre de quien
        la contrató.
      </p>
    </div>

    <div class="relative max-w-2xl">
      <i class="pi pi-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"></i>
      <InputText v-model="query" placeholder="RUC, razón social, tienda, dominio, correo o teléfono…" class="w-full pl-10" autofocus />
    </div>

    <div v-if="canCreate" class="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-gray-300 p-3 text-sm text-gray-600 max-w-2xl">
      <span>{{ candidateDocument }} no está en el directorio.</span>
      <Button :label="`Dar de alta con datos de ${candidateDocument.length === 8 ? 'RENIEC' : 'SUNAT'}`" icon="pi pi-plus" size="small" :loading="creating" @click="create" />
    </div>

    <div v-if="loading" class="text-sm text-gray-400"><i class="pi pi-spin pi-spinner mr-2"></i>Buscando…</div>
    <div v-else-if="error" class="text-sm text-red-600">{{ error }}</div>
    <div v-else-if="searched && !results.customers.length && !results.stores_without_customer.length" class="text-sm text-gray-500">
      Sin resultados para "{{ searched }}".
    </div>

    <div v-if="results.customers.length" class="space-y-3">
      <div
        v-for="c in sortedCustomers"
        :key="c.id"
        class="bg-white rounded-xl border p-4"
        :class="isPlaceholder(c) ? 'border-amber-200' : 'border-gray-200'"
      >
        <div v-if="isPlaceholder(c)" class="mb-2 text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2">
          <i class="pi pi-exclamation-triangle mr-1"></i>
          No es un cliente real: reúne las tiendas cuya venta se registró sin RUC ni DNI
          ({{ c.stores.length }} en total). Usa <strong>Asignar a un cliente</strong> en la tienda para decir a quién se le factura.
        </div>
        <div class="flex flex-wrap items-start justify-between gap-3">
          <router-link :to="`/customers/${c.id}`" class="min-w-0 group">
            <div class="font-semibold text-gray-900 group-hover:text-primary">{{ c.name }}</div>
            <div class="text-xs text-gray-500 font-mono">{{ c.document_type }} {{ c.document }}</div>
            <div v-if="c.email || c.phone" class="text-xs text-gray-500 mt-0.5">{{ [c.email, c.phone].filter(Boolean).join(' · ') }}</div>
          </router-link>
          <div class="text-right text-xs text-gray-500">
            <div>{{ c.invoice_count }} comprobantes · {{ money(c.billed) }}</div>
            <div v-if="c.last_seen">Último movimiento {{ formatDate(c.last_seen) }}</div>
          </div>
        </div>
        <div v-if="c.stores.length" class="mt-3 flex flex-wrap gap-2">
          <div
            v-for="s in visibleStores(c)"
            :key="s.tienda_id"
            class="inline-flex items-center rounded-lg border text-sm"
            :class="s.is_current ? 'border-gray-300 text-gray-800' : 'border-dashed border-gray-200 text-gray-500'"
          >
            <router-link
              :to="`/stores/${s.tienda_id}`"
              class="inline-flex items-center gap-2 px-3 py-1.5 hover:text-primary"
              :title="s.is_current ? 'Se le factura con este documento' : 'Se le facturó con este documento antes'"
            >
              <i class="pi pi-shop text-xs"></i>
              <span>{{ s.name }}</span>
              <span class="text-xs text-gray-400">{{ s.domain || `${s.slug}.mitienda.pe` }}</span>
              <span v-if="s.plan" class="text-xs" :class="s.active ? 'text-green-700' : 'text-gray-400'">
                {{ s.plan }}{{ s.active ? '' : ' · vencido' }}
              </span>
            </router-link>
            <Button
              v-if="canWrite"
              :label="isPlaceholder(c) ? 'Asignar a un cliente' : undefined"
              icon="pi pi-user-edit"
              size="small"
              text
              :severity="isPlaceholder(c) ? undefined : 'secondary'"
              class="!py-1 !px-2 border-l border-gray-200 rounded-none"
              v-tooltip.top="isPlaceholder(c) ? undefined : 'Facturar esta tienda a otro cliente'"
              :aria-label="`Facturar ${s.name} a otro cliente`"
              @click="openAssign(s)"
            />
          </div>
          <button
            v-if="hiddenStores(c) > 0"
            type="button"
            class="text-xs text-gray-500 hover:text-primary px-2"
            @click="expanded[c.id] = !expanded[c.id]"
          >{{ expanded[c.id] ? 'Mostrar solo las que coinciden' : `y ${hiddenStores(c)} tiendas más que no coinciden` }}</button>
        </div>
        <div v-else class="mt-2 text-xs text-gray-400">Sin tienda vinculada (comprobantes emitidos a mano).</div>
      </div>
    </div>

    <div v-if="results.stores_without_customer.length" class="bg-white rounded-xl border border-gray-200 p-4">
      <div class="text-sm font-medium text-gray-800 mb-2">Tiendas que nunca se facturaron</div>
      <div class="flex flex-wrap gap-2">
        <div
          v-for="s in results.stores_without_customer"
          :key="s.tienda_id"
          class="inline-flex items-center rounded-lg border border-gray-200 text-sm text-gray-700"
        >
          <router-link :to="`/stores/${s.tienda_id}`" class="inline-flex items-center gap-2 px-3 py-1.5 hover:text-primary">
            <i class="pi pi-shop text-xs"></i>{{ s.name }}
            <span class="text-xs text-gray-400">{{ s.domain || `${s.slug}.mitienda.pe` }}</span>
            <span v-if="s.contact" class="text-xs text-gray-500">· {{ s.contact }}</span>
          </router-link>
          <Button
            v-if="canWrite"
            label="Asignar a un cliente"
            icon="pi pi-user-edit"
            size="small"
            text
            class="!py-1 !px-2 border-l border-gray-200 rounded-none"
            @click="openAssign(s)"
          />
        </div>
      </div>
    </div>

    <AssignStoreDialog v-model:visible="assignVisible" :store="assignStore" @assigned="run(query)" />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import InputText from 'primevue/inputtext'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import { useAuthStore } from '@/stores/auth.store'
import { searchCustomers, createCustomer, customerErrorMessage, type PlatformCustomer, type CustomerStore } from '@/api/customers.api'
import AssignStoreDialog from '@/components/customers/AssignStoreDialog.vue'

const route = useRoute()
const router = useRouter()
const query = ref(typeof route.query.q === 'string' ? route.query.q : '')
const searched = ref('')
const loading = ref(false)
const error = ref<string | null>(null)
const results = reactive<{ customers: PlatformCustomer[]; stores_without_customer: CustomerStore[] }>({ customers: [], stores_without_customer: [] })

const toast = useToast()
const authStore = useAuthStore()
const creating = ref(false)
const canWrite = computed(() => authStore.canWrite('billing') || authStore.canWrite('finance'))

// "Por confirmar" (documento de nueves) no es un cliente: junta las tiendas
// vendidas sin documento. Va al final y solo con las tiendas que coinciden.
const isPlaceholder = (c: PlatformCustomer) => /^9+$/.test(c.document)
const sortedCustomers = computed(() => [...results.customers].sort((a, b) => Number(isPlaceholder(a)) - Number(isPlaceholder(b))))
const expanded = reactive<Record<number, boolean>>({})

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}
function matches(s: CustomerStore): boolean {
  const q = normalize(searched.value)
  return q !== '' && [s.name, s.slug, s.domain ?? '', String(s.tienda_id), s.contact ?? '', s.contact_email ?? ''].some(v => normalize(v).includes(q))
}
function visibleStores(c: PlatformCustomer): CustomerStore[] {
  if (!isPlaceholder(c) || expanded[c.id]) return c.stores
  const hit = c.stores.filter(matches)
  return hit
}
function hiddenStores(c: PlatformCustomer): number {
  return isPlaceholder(c) ? c.stores.length - c.stores.filter(matches).length : 0
}

const assignVisible = ref(false)
const assignStore = ref<{ tienda_id: number; name: string } | null>(null)
function openAssign(s: CustomerStore) {
  assignStore.value = { tienda_id: s.tienda_id, name: s.name }
  assignVisible.value = true
}

/** Lo buscado, si es un RUC o DNI que todavía no tiene ficha. */
const candidateDocument = computed(() => {
  const digits = searched.value.replace(/\D/g, '')
  return /^\d{8}$|^\d{11}$/.test(searched.value.trim()) ? digits : ''
})
const canCreate = computed(() =>
  (authStore.canWrite('billing') || authStore.canWrite('finance'))
  && !loading.value
  && candidateDocument.value !== ''
  && !results.customers.some(c => c.document === candidateDocument.value)
)
async function create() {
  creating.value = true
  try {
    const customer = await createCustomer(candidateDocument.value)
    router.push(`/customers/${customer.id}`)
  } catch (e: any) {
    toast.add({ severity: 'error', summary: customerErrorMessage(e, 'No se pudo dar de alta'), life: 5000 })
  } finally {
    creating.value = false
  }
}

function money(value: number): string {
  return `S/ ${value.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
function formatDate(value: string): string {
  const [y, m, d] = value.split('-')
  return `${d}/${m}/${y}`
}

let timer: ReturnType<typeof setTimeout> | null = null
let sequence = 0
async function run(q: string) {
  const current = ++sequence
  if (q.trim().length < 2) {
    results.customers = []
    results.stores_without_customer = []
    searched.value = ''
    return
  }
  loading.value = true
  error.value = null
  try {
    const data = await searchCustomers(q.trim())
    if (current !== sequence) return
    results.customers = data.customers
    results.stores_without_customer = data.stores_without_customer
    searched.value = q.trim()
  } catch (e: any) {
    error.value = e?.response?.data?.message || 'No se pudo buscar'
  } finally {
    if (current === sequence) loading.value = false
  }
}

watch(query, (q) => {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    router.replace({ query: q.trim() ? { q: q.trim() } : {} })
    run(q)
  }, 350)
}, { immediate: true })
</script>
