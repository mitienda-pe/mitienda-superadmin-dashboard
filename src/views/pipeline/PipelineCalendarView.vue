<template>
  <div class="space-y-6">
    <PipelineSubNav />

    <!-- Barra: mes + filtros -->
    <div class="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center gap-3">
      <div class="flex items-center gap-1">
        <Button icon="pi pi-chevron-left" severity="secondary" text rounded @click="shiftMonth(-1)" v-tooltip="'Mes anterior'" />
        <Button icon="pi pi-chevron-right" severity="secondary" text rounded @click="shiftMonth(1)" v-tooltip="'Mes siguiente'" />
        <h2 class="text-lg font-semibold text-gray-800 capitalize ml-1 min-w-[170px]">{{ monthLabel }}</h2>
        <Button label="Hoy" size="small" severity="secondary" outlined @click="goToday" />
      </div>

      <div class="flex-1"></div>

      <Dropdown
        v-model="assignee"
        :options="assigneeOptions"
        optionLabel="name"
        optionValue="id"
        placeholder="Todos los responsables"
        class="w-56"
        showClear
        @change="load"
      />

      <label class="flex items-center gap-2 text-sm text-gray-600">
        <InputSwitch v-model="showCompleted" />
        Mostrar completados
      </label>

      <Button icon="pi pi-refresh" severity="secondary" outlined :loading="isLoading" @click="load" v-tooltip="'Actualizar'" />
    </div>

    <div v-if="error" class="bg-white rounded-xl border border-gray-200 p-12 text-center">
      <i class="pi pi-exclamation-triangle text-3xl text-red-400 mb-3"></i>
      <p class="text-sm text-red-600">{{ error }}</p>
      <Button label="Reintentar" icon="pi pi-refresh" size="small" class="mt-3" @click="load" />
    </div>

    <div v-else class="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6 items-start">
      <!-- Grilla del mes -->
      <div class="bg-white rounded-xl border border-gray-200 overflow-hidden relative">
        <div v-if="isLoading" class="absolute inset-0 bg-white/60 z-10 flex items-center justify-center">
          <ProgressSpinner style="width: 36px; height: 36px" />
        </div>

        <div class="grid grid-cols-7 border-b border-gray-200 bg-gray-50">
          <div v-for="d in weekDays" :key="d" class="px-2 py-2 text-xs font-semibold text-gray-500 uppercase text-center">
            {{ d }}
          </div>
        </div>

        <div class="grid grid-cols-7">
          <button
            v-for="cell in cells"
            :key="cell.key"
            type="button"
            class="min-h-[112px] border-b border-r border-gray-100 p-1.5 text-left align-top flex flex-col gap-1 transition-colors focus:outline-none"
            :class="[
              cell.inMonth ? 'bg-white hover:bg-gray-50' : 'bg-gray-50/70 hover:bg-gray-100/70',
              selectedDay === cell.key ? 'ring-2 ring-inset ring-primary' : '',
            ]"
            @click="selectedDay = cell.key"
          >
            <div class="flex items-center justify-between">
              <span
                class="text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full"
                :class="cell.key === today
                  ? 'bg-primary text-white'
                  : cell.inMonth ? 'text-gray-700' : 'text-gray-400'"
              >
                {{ cell.day }}
              </span>
              <span v-if="pendingCount(cell.key) > 0" class="text-[10px] font-semibold text-gray-500">
                {{ pendingCount(cell.key) }}
              </span>
            </div>

            <div
              v-for="fu in visibleForDay(cell.key).slice(0, MAX_CHIPS)"
              :key="fu.id"
              class="text-[11px] leading-tight px-1.5 py-1 rounded truncate flex items-center gap-1"
              :class="chipClass(fu)"
              :title="`${fu.store_name} — ${fu.description}`"
            >
              <span class="w-1.5 h-1.5 rounded-full shrink-0" :style="{ backgroundColor: stageColor(fu.pipeline_stage) }"></span>
              <span class="truncate" :class="fu.completed ? 'line-through' : ''">{{ fu.store_name }}</span>
            </div>
            <span v-if="visibleForDay(cell.key).length > MAX_CHIPS" class="text-[11px] text-gray-500 px-1.5">
              +{{ visibleForDay(cell.key).length - MAX_CHIPS }} más
            </span>
          </button>
        </div>
      </div>

      <!-- Panel lateral -->
      <div class="space-y-6">
        <div class="bg-white rounded-xl border border-gray-200 p-5">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-sm font-semibold text-gray-700 capitalize">{{ selectedDayLabel }}</h3>
            <span class="text-xs text-gray-400">{{ dayItems.length }} seguimiento{{ dayItems.length === 1 ? '' : 's' }}</span>
          </div>

          <div v-if="dayItems.length === 0" class="text-center py-8 text-gray-400 text-sm">
            <i class="pi pi-calendar text-2xl mb-2 block"></i>
            Nada programado este día
          </div>

          <div v-else class="space-y-2">
            <FollowUpRow
              v-for="fu in dayItems"
              :key="fu.id"
              :item="fu"
              :overdue="isOverdue(fu)"
              :busy="completingId === fu.id"
              @complete="complete(fu)"
            />
          </div>
        </div>

        <div v-if="overdue.length > 0" class="bg-white rounded-xl border border-red-200 p-5">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-sm font-semibold text-red-600">
              <i class="pi pi-exclamation-circle mr-1"></i>
              Vencidos sin completar
            </h3>
            <span class="text-xs font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">{{ overdue.length }}</span>
          </div>
          <div class="space-y-2 max-h-[420px] overflow-y-auto">
            <FollowUpRow
              v-for="fu in overdue"
              :key="fu.id"
              :item="fu"
              overdue
              show-date
              :busy="completingId === fu.id"
              @complete="complete(fu)"
              @go-to-day="goToDay(fu.due_date)"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import Dropdown from 'primevue/dropdown'
import InputSwitch from 'primevue/inputswitch'
import Button from 'primevue/button'
import ProgressSpinner from 'primevue/progressspinner'
import { useToast } from 'primevue/usetoast'
import PipelineSubNav from '@/components/pipeline/PipelineSubNav.vue'
import { getFollowUpsCalendar, completeFollowUp, listSuperAdmins } from '@/api/pipeline.api'
import { PIPELINE_STAGES } from '@/types/pipeline.types'
import type { CalendarFollowUp, PipelineStage, SuperAdminUser } from '@/types/pipeline.types'

const MAX_CHIPS = 3
const weekDays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

const toast = useToast()

// Todas las fechas se manejan como 'YYYY-MM-DD' en hora local: new Date('2026-12-11')
// se interpreta en UTC y en Lima cae el día anterior.
function toKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}
function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const today = ref(toKey(new Date()))
const cursor = ref(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
const selectedDay = ref(today.value)
const assignee = ref<number | null>(null)
const showCompleted = ref(true)
const superAdmins = ref<SuperAdminUser[]>([])

const items = ref<CalendarFollowUp[]>([])
const overdue = ref<CalendarFollowUp[]>([])
const isLoading = ref(false)
const error = ref<string | null>(null)
const completingId = ref<number | null>(null)

const assigneeOptions = computed(() => [{ id: 0, name: 'Sin asignar' }, ...superAdmins.value])

const monthLabel = computed(() =>
  cursor.value.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })
)

// Semanas de lunes a domingo que cubren el mes visible.
const cells = computed(() => {
  const first = cursor.value
  const start = new Date(first)
  start.setDate(first.getDate() - ((first.getDay() + 6) % 7))
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)
  const end = new Date(last)
  end.setDate(last.getDate() + (6 - ((last.getDay() + 6) % 7)))

  const out: { key: string; day: number; inMonth: boolean }[] = []
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    out.push({ key: toKey(d), day: d.getDate(), inMonth: d.getMonth() === first.getMonth() })
  }
  return out
})

const byDay = computed(() => {
  const map = new Map<string, CalendarFollowUp[]>()
  for (const fu of items.value) {
    const list = map.get(fu.due_date) ?? []
    list.push(fu)
    map.set(fu.due_date, list)
  }
  return map
})

function visibleForDay(key: string): CalendarFollowUp[] {
  const list = byDay.value.get(key) ?? []
  const filtered = showCompleted.value ? list : list.filter(f => !f.completed)
  // Pendientes primero.
  return [...filtered].sort((a, b) => Number(a.completed) - Number(b.completed))
}

function pendingCount(key: string): number {
  return (byDay.value.get(key) ?? []).filter(f => !f.completed).length
}

const dayItems = computed(() => visibleForDay(selectedDay.value))

const selectedDayLabel = computed(() => {
  const label = fromKey(selectedDay.value).toLocaleDateString('es-PE', {
    weekday: 'long', day: 'numeric', month: 'long',
  })
  return selectedDay.value === today.value ? `Hoy, ${label}` : label
})

function isOverdue(fu: CalendarFollowUp): boolean {
  return !fu.completed && fu.due_date < today.value
}

function stageColor(stage: PipelineStage | null): string {
  return PIPELINE_STAGES.find(s => s.value === stage)?.color ?? '#9ca3af'
}

function chipClass(fu: CalendarFollowUp): string {
  if (fu.completed) return 'bg-gray-100 text-gray-400'
  if (isOverdue(fu)) return 'bg-red-50 text-red-700'
  if (fu.due_date === today.value) return 'bg-primary/10 text-gray-800 font-medium'
  return 'bg-gray-100 text-gray-700'
}

async function load() {
  const first = cells.value[0].key
  const last = cells.value[cells.value.length - 1].key
  isLoading.value = true
  error.value = null
  try {
    const res = await getFollowUpsCalendar({ from: first, to: last, assignee: assignee.value })
    items.value = res.data?.items ?? []
    overdue.value = res.data?.overdue ?? []
    if (res.data?.today) today.value = res.data.today
  } catch {
    error.value = 'No se pudieron cargar los seguimientos'
  } finally {
    isLoading.value = false
  }
}

function shiftMonth(delta: number) {
  cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + delta, 1)
  const firstOfMonth = toKey(cursor.value)
  const sameMonthAsToday = today.value.slice(0, 7) === firstOfMonth.slice(0, 7)
  selectedDay.value = sameMonthAsToday ? today.value : firstOfMonth
  load()
}

function goToday() {
  goToDay(today.value)
}

function goToDay(key: string) {
  const d = fromKey(key)
  const target = new Date(d.getFullYear(), d.getMonth(), 1)
  const changed = target.getTime() !== cursor.value.getTime()
  cursor.value = target
  selectedDay.value = key
  if (changed) load()
}

async function complete(fu: CalendarFollowUp) {
  completingId.value = fu.id
  try {
    await completeFollowUp(fu.id)
    const hit = items.value.find(f => f.id === fu.id)
    if (hit) {
      hit.completed = true
      hit.completed_at = new Date().toISOString()
    }
    overdue.value = overdue.value.filter(f => f.id !== fu.id)
    toast.add({ severity: 'success', summary: 'Seguimiento completado', life: 2000 })
  } catch {
    toast.add({ severity: 'error', summary: 'No se pudo completar', life: 3000 })
  } finally {
    completingId.value = null
  }
}

onMounted(async () => {
  load()
  try {
    const res = await listSuperAdmins()
    superAdmins.value = res.data ?? []
  } catch {
    // Sin la lista solo se pierde el filtro por responsable.
  }
})

// Fila de seguimiento (panel del día y vencidos).
const FollowUpRow = defineComponent({
  props: {
    item: { type: Object as () => CalendarFollowUp, required: true },
    overdue: { type: Boolean, default: false },
    showDate: { type: Boolean, default: false },
    busy: { type: Boolean, default: false },
  },
  emits: ['complete', 'go-to-day'],
  setup(props, { emit }) {
    const stageLabel = (stage: PipelineStage | null) =>
      PIPELINE_STAGES.find(s => s.value === stage)?.label ?? null

    return () => {
      const fu = props.item
      const label = stageLabel(fu.pipeline_stage)
      const dateLabel = fromKey(fu.due_date).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })

      return h('div', {
        class: [
          'flex items-start gap-2 p-2.5 rounded-lg border',
          fu.completed ? 'border-gray-100 bg-gray-50/60' : props.overdue ? 'border-red-100 bg-red-50/40' : 'border-gray-100',
        ],
      }, [
        fu.completed
          ? h('i', { class: 'pi pi-check-circle text-green-500 text-sm mt-0.5 shrink-0' })
          : h('button', {
              type: 'button',
              title: 'Marcar como completado',
              disabled: props.busy,
              class: 'mt-0.5 shrink-0 w-5 h-5 rounded border-2 border-gray-300 hover:border-primary transition-colors flex items-center justify-center disabled:opacity-50',
              onClick: () => emit('complete'),
            }, props.busy ? [h('i', { class: 'pi pi-spin pi-spinner text-[10px] text-gray-400' })] : []),
        h('div', { class: 'flex-1 min-w-0' }, [
          h(RouterLink, {
            to: `/pipeline/${fu.tienda_id}`,
            class: 'text-sm font-medium text-gray-800 hover:text-primary truncate block',
          }, () => fu.store_name),
          h('p', {
            class: ['text-xs mt-0.5', fu.completed ? 'text-gray-400 line-through' : 'text-gray-600'],
          }, fu.description),
          h('div', { class: 'flex flex-wrap items-center gap-2 mt-1.5' }, [
            props.showDate
              ? h('button', {
                  type: 'button',
                  class: 'text-[10px] px-1.5 py-0.5 rounded-full font-medium bg-red-100 text-red-600 hover:bg-red-200',
                  title: 'Ver ese día en el calendario',
                  onClick: () => emit('go-to-day'),
                }, dateLabel)
              : null,
            label
              ? h('span', { class: 'text-[10px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-600 flex items-center gap-1' }, [
                  h('span', { class: 'w-1.5 h-1.5 rounded-full', style: { backgroundColor: stageColor(fu.pipeline_stage) } }),
                  label,
                ])
              : null,
            h('span', { class: 'text-[10px] text-gray-400' }, fu.user_name),
          ]),
        ]),
      ])
    }
  },
})
</script>
