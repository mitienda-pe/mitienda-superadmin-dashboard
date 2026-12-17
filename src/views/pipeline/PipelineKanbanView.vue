<template>
  <div class="space-y-6">
    <PipelineSubNav />

    <!-- Filtros -->
    <div class="bg-white rounded-xl border border-gray-200 p-4">
      <div class="flex flex-wrap items-center gap-3">
        <div class="flex-1 min-w-[200px]">
          <span class="p-input-icon-left w-full">
            <i class="pi pi-search" />
            <InputText v-model="search" placeholder="Filtrar por tienda, dueño o correo..." class="w-full" />
          </span>
        </div>

        <Dropdown
          v-model="trial"
          :options="trialOptions"
          optionLabel="label"
          optionValue="value"
          placeholder="Todos los trials"
          class="w-44"
          showClear
          @change="load"
        />

        <label class="flex items-center gap-2 text-sm text-gray-600">
          <InputSwitch v-model="hideEmpty" />
          Ocultar columnas vacías
        </label>

        <Button icon="pi pi-refresh" severity="secondary" outlined :loading="isLoading" @click="load" v-tooltip="'Actualizar'" />
      </div>
      <p class="text-xs text-gray-400 mt-3">
        Arrastra una tarjeta para cambiar su etapa. Una etapa puesta a mano ya no la mueve el cálculo
        automático (salvo al convertir a pago).
      </p>
    </div>

    <div v-if="isLoading && !loaded" class="bg-white rounded-xl border border-gray-200 p-12 text-center">
      <ProgressSpinner style="width: 40px; height: 40px" />
      <p class="text-sm text-gray-500 mt-3">Cargando leads...</p>
    </div>

    <div v-else-if="error" class="bg-white rounded-xl border border-gray-200 p-12 text-center">
      <i class="pi pi-exclamation-triangle text-3xl text-red-400 mb-3"></i>
      <p class="text-sm text-red-600">{{ error }}</p>
      <Button label="Reintentar" icon="pi pi-refresh" size="small" class="mt-3" @click="load" />
    </div>

    <!-- Tablero -->
    <div v-else class="flex gap-4 overflow-x-auto pb-4 items-start">
      <div
        v-for="column in visibleColumns"
        :key="column.value"
        class="w-72 shrink-0 bg-gray-50 rounded-xl border border-gray-200 flex flex-col max-h-[calc(100vh-260px)]"
      >
        <div class="px-3 py-2.5 border-b border-gray-200 flex items-center justify-between">
          <span class="flex items-center gap-2 text-sm font-semibold text-gray-700">
            <span class="w-2.5 h-2.5 rounded-full" :style="{ backgroundColor: column.color }"></span>
            {{ column.label }}
          </span>
          <span class="text-xs font-medium text-gray-500 bg-white border border-gray-200 rounded-full px-2 py-0.5">
            {{ filtered(column.value).length }}
          </span>
        </div>

        <draggable
          :list="board[column.value]"
          item-key="id"
          group="leads"
          :animation="150"
          :disabled="!!search.trim()"
          ghost-class="opacity-40"
          class="flex-1 overflow-y-auto p-2 space-y-2 min-h-[80px]"
          @change="(e: DragChange) => onChange(column.value, e)"
        >
          <template #item="{ element: lead }">
            <div
              v-show="matches(lead)"
              class="bg-white rounded-lg border border-gray-200 p-3 cursor-pointer hover:shadow-sm transition-shadow"
              :class="{ 'opacity-50 pointer-events-none': savingId === lead.id }"
              @click="goToDetail(lead.id)"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-sm font-medium text-gray-900 truncate">{{ lead.name }}</p>
                  <p class="text-xs text-gray-500 truncate">{{ lead.owner_name || leadEmail(lead) || lead.slug }}</p>
                </div>
                <ReadinessScoreBadge :score="lead.readiness_score" :size="30" />
              </div>

              <div class="flex items-center justify-between mt-2">
                <div class="flex items-center gap-2 text-xs text-gray-500">
                  <span :class="daysClass(lead.trial_end)">{{ daysLabel(lead.trial_end) }}</span>
                  <span v-if="lead.published_product_count" v-tooltip="'Productos publicados'">
                    <i class="pi pi-box text-[10px]"></i> {{ lead.published_product_count }}
                  </span>
                  <span v-if="lead.paid_orders" class="text-green-600" v-tooltip="'Ventas pagadas'">
                    <i class="pi pi-shopping-cart text-[10px]"></i> {{ lead.paid_orders }}
                  </span>
                </div>
                <div class="flex items-center" @click.stop>
                  <a
                    v-if="leadWhatsappLink(lead)"
                    :href="leadWhatsappLink(lead)!"
                    target="_blank"
                    rel="noopener"
                    class="p-1.5 rounded hover:bg-green-50"
                    v-tooltip="`WhatsApp ${leadPhone(lead)}`"
                  >
                    <i class="pi pi-whatsapp text-green-600 text-sm"></i>
                  </a>
                  <a
                    v-if="leadEmail(lead)"
                    :href="`mailto:${leadEmail(lead)}`"
                    target="_blank"
                    rel="noopener"
                    class="p-1.5 rounded hover:bg-gray-100"
                    v-tooltip="leadEmail(lead)!"
                  >
                    <i class="pi pi-envelope text-primary text-sm"></i>
                  </a>
                </div>
              </div>
            </div>
          </template>
        </draggable>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import draggable from 'vuedraggable'
import InputText from 'primevue/inputtext'
import Dropdown from 'primevue/dropdown'
import InputSwitch from 'primevue/inputswitch'
import Button from 'primevue/button'
import ProgressSpinner from 'primevue/progressspinner'
import { useToast } from 'primevue/usetoast'
import PipelineSubNav from '@/components/pipeline/PipelineSubNav.vue'
import ReadinessScoreBadge from '@/components/pipeline/ReadinessScoreBadge.vue'
import { getLeads, changeStage } from '@/api/pipeline.api'
import { PIPELINE_STAGES, type PipelineLead, type PipelineStage } from '@/types/pipeline.types'
import { leadEmail, leadPhone, leadWhatsappLink } from '@/utils/contact'

type DragChange = { added?: { element: PipelineLead; newIndex: number } }

const router = useRouter()
const toast = useToast()

const trial = ref<'active' | 'expired' | null>('active')
const trialOptions = [
  { label: 'Vigentes', value: 'active' },
  { label: 'Expirados', value: 'expired' },
]
const search = ref('')
const hideEmpty = ref(false)

const isLoading = ref(false)
const loaded = ref(false)
const error = ref<string | null>(null)
const savingId = ref<number | null>(null)

const board = reactive<Record<PipelineStage, PipelineLead[]>>(
  Object.fromEntries(PIPELINE_STAGES.map(s => [s.value, []])) as unknown as Record<PipelineStage, PipelineLead[]>
)

const visibleColumns = computed(() =>
  hideEmpty.value ? PIPELINE_STAGES.filter(s => filtered(s.value).length > 0) : PIPELINE_STAGES
)

function matches(lead: PipelineLead): boolean {
  const q = search.value.trim().toLowerCase()
  if (!q) return true
  return [lead.name, lead.slug, lead.owner_name, lead.owner_email, lead.email]
    .some(v => v?.toLowerCase().includes(q))
}

function filtered(stage: PipelineStage): PipelineLead[] {
  return board[stage].filter(matches)
}

// El endpoint pagina a máx. 100: se recorren todas las páginas.
async function load() {
  isLoading.value = true
  error.value = null
  try {
    const all: PipelineLead[] = []
    let page = 1
    let totalPages = 1
    do {
      const res = await getLeads({
        trial: trial.value ?? '',
        sort: 'readiness_score',
        order: 'DESC',
        page,
        per_page: 100,
      })
      all.push(...res.data)
      totalPages = res.meta.total_pages
      page++
    } while (page <= totalPages)

    for (const s of PIPELINE_STAGES) board[s.value] = []
    for (const lead of all) (board[lead.pipeline_stage] ?? board.new_signup).push(lead)
    loaded.value = true
  } catch {
    error.value = 'No se pudieron cargar los leads'
  } finally {
    isLoading.value = false
  }
}

async function onChange(stage: PipelineStage, e: DragChange) {
  if (!e.added) return
  const lead = e.added.element
  const from = lead.pipeline_stage
  if (from === stage) return

  savingId.value = lead.id
  try {
    await changeStage(lead.id, { stage, reason: 'Movido en el kanban' })
    lead.pipeline_stage = stage
    const label = PIPELINE_STAGES.find(s => s.value === stage)?.label ?? stage
    toast.add({ severity: 'success', summary: 'Etapa actualizada', detail: `${lead.name} → ${label}`, life: 2500 })
  } catch {
    // Devolver la tarjeta a su columna original.
    board[stage] = board[stage].filter(l => l.id !== lead.id)
    board[from].unshift(lead)
    toast.add({ severity: 'error', summary: 'Error', detail: 'No se pudo cambiar la etapa', life: 5000 })
  } finally {
    savingId.value = null
  }
}

function daysRemaining(trialEnd: string): number {
  const end = new Date(trialEnd + 'T23:59:59')
  return Math.ceil((end.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
}

function daysLabel(trialEnd: string): string {
  const d = daysRemaining(trialEnd)
  return d < 0 ? 'Expirado' : `${d}d`
}

function daysClass(trialEnd: string): string {
  const d = daysRemaining(trialEnd)
  if (d < 0) return 'text-gray-400'
  if (d <= 3) return 'text-red-600 font-medium'
  if (d <= 7) return 'text-orange-500 font-medium'
  return 'text-gray-600'
}

function goToDetail(id: number) {
  router.push(`/pipeline/${id}`)
}

onMounted(load)
</script>
