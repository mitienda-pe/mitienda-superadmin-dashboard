<template>
  <div class="space-y-6">
    <router-link to="/billing/projects" class="text-sm text-gray-500 hover:text-primary"><i class="pi pi-arrow-left text-xs mr-1"></i>Proyectos</router-link>

    <p v-if="loading" class="text-sm text-gray-400"><i class="pi pi-spin pi-spinner mr-2"></i>Cargando…</p>
    <p v-else-if="error" class="text-sm text-red-600">{{ error }}</p>

    <template v-else-if="project">
      <!-- Cabecera -->
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="min-w-0">
          <h1 class="text-2xl font-bold text-gray-900">{{ project.name }}</h1>
          <div class="text-sm text-gray-500 mt-1">
            <router-link :to="`/customers/${project.customer_id}`" class="text-primary hover:underline">{{ project.customer_name }}</router-link>
            <span class="font-mono text-xs ml-1">{{ project.customer_document }}</span>
            <template v-if="project.tienda_id"> · tienda {{ project.tienda_name ?? `#${project.tienda_id}` }}</template>
            <span class="ml-2 inline-flex rounded-full px-2 py-0.5 text-xs" :class="PROJECT_STATUS[project.status].cls">{{ PROJECT_STATUS[project.status].label }}</span>
          </div>
          <p v-if="project.description" class="text-sm text-gray-600 mt-2 max-w-3xl whitespace-pre-line">{{ project.description }}</p>
        </div>
        <div v-if="canWrite" class="flex gap-2">
          <Button label="Editar" icon="pi pi-pencil" size="small" outlined @click="openEdit" />
          <Button v-if="project.invoiced_count === 0" icon="pi pi-trash" size="small" text severity="danger" aria-label="Borrar proyecto" @click="remove" />
        </div>
      </div>

      <div v-if="project.estimated" class="rounded-lg bg-amber-50 text-amber-800 text-sm px-4 py-2">
        El monto contratado se dedujo de las facturas pasadas. Confírmalo en <strong>Editar</strong>.
      </div>

      <!-- Saldos -->
      <div class="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div v-for="card in cards" :key="card.label" class="bg-white rounded-xl border border-gray-200 p-3">
          <div class="text-xs text-gray-500">{{ card.label }}</div>
          <div class="text-lg font-semibold tabular-nums" :class="card.cls">{{ money(card.value, project.currency) }}</div>
          <div v-if="card.hint" class="text-xs text-gray-500">{{ card.hint }}</div>
        </div>
      </div>
      <p class="text-xs text-gray-500 -mt-3">Montos sin IGV. La factura le suma el IGV a cada cuota.</p>

      <div v-if="Math.abs(project.plan_gap) >= 0.01" class="rounded-lg bg-amber-50 text-amber-800 text-sm px-4 py-2">
        Las cuotas suman {{ money(project.balance.planned, project.currency) }} y lo contratado es {{ money(project.balance.amount, project.currency) }}:
        {{ project.plan_gap > 0 ? 'faltan' : 'sobran' }} {{ money(Math.abs(project.plan_gap), project.currency) }}.
        <button v-if="canWrite" type="button" class="underline ml-1" @click="openPlan">Rehacer el plan</button>
      </div>

      <!-- Cuotas -->
      <div class="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-semibold text-gray-900">Cuotas e hitos</h2>
          <div v-if="canWrite" class="flex gap-2">
            <Button label="Generar cuotas" icon="pi pi-calendar" size="small" outlined @click="openPlan" />
            <Button label="Agregar cuota o hito" icon="pi pi-plus" size="small" outlined @click="openInstallment(null)" />
          </div>
        </div>

        <p v-if="!project.installments?.length" class="text-sm text-gray-500">Sin cuotas todavía. Genera el plan o agrega un hito.</p>
        <div v-else class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="text-xs uppercase text-gray-500 bg-gray-50">
              <tr>
                <th class="text-left px-3 py-2">#</th>
                <th class="text-left px-3 py-2">Línea en la factura</th>
                <th class="text-left px-3 py-2">Vence</th>
                <th class="text-right px-3 py-2">Monto</th>
                <th class="text-left px-3 py-2">Estado</th>
                <th class="text-left px-3 py-2">Comprobante</th>
                <th v-if="canWrite" class="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="i in project.installments" :key="i.id" class="border-t border-gray-100 align-top">
                <td class="px-3 py-2 text-gray-500">{{ i.seq }}</td>
                <td class="px-3 py-2">
                  {{ i.line }}
                  <div v-if="i.notes" class="text-xs text-gray-500">{{ i.notes }}</div>
                </td>
                <td class="px-3 py-2 whitespace-nowrap">
                  <template v-if="i.kind === 'hito'">
                    <span class="text-xs text-gray-500">Hito</span>
                    <div v-if="i.due_date" class="text-xs text-gray-400">estimado {{ formatDate(i.due_date) }}</div>
                  </template>
                  <template v-else>{{ formatDate(i.due_date) }}</template>
                </td>
                <td class="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                  {{ money(i.amount, project.currency) }}
                  <div class="text-xs text-gray-400">+ IGV {{ money(round(i.amount * 1.18), project.currency) }}</div>
                </td>
                <td class="px-3 py-2">
                  <span class="inline-flex rounded-full px-2 py-0.5 text-xs" :class="INSTALLMENT_STATUS[i.status].cls">{{ INSTALLMENT_STATUS[i.status].label }}</span>
                </td>
                <td class="px-3 py-2 text-xs">
                  <template v-if="i.invoice">
                    <div class="font-mono">{{ i.invoice.number }}</div>
                    <div class="text-gray-500">{{ formatDate(i.invoice.date) }} · cobrado {{ money(i.invoice.collected, project.currency) }}</div>
                  </template>
                  <span v-else class="text-gray-400">—</span>
                </td>
                <td v-if="canWrite" class="px-3 py-2 whitespace-nowrap text-right">
                  <Button
                    v-if="i.kind === 'hito' && !i.invoice"
                    :label="i.ready_at ? 'Quitar listo' : 'Marcar listo'"
                    size="small"
                    text
                    :severity="i.ready_at ? 'secondary' : undefined"
                    v-tooltip.top="i.ready_at ? 'Volver a pendiente' : 'El hito se cumplió: queda por facturar'"
                    @click="toggleReady(i)"
                  />
                  <Button icon="pi pi-pencil" size="small" text severity="secondary" :aria-label="`Editar ${i.line}`" @click="openInstallment(i)" />
                  <Button v-if="!i.invoice" icon="pi pi-trash" size="small" text severity="danger" :aria-label="`Quitar ${i.line}`" @click="removeInstallment(i)" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-if="project.notes" class="bg-white rounded-xl border border-gray-200 p-4">
        <h2 class="font-semibold text-gray-900 mb-1">Notas</h2>
        <p class="text-sm text-gray-600 whitespace-pre-line">{{ project.notes }}</p>
      </div>
    </template>

    <!-- Editar proyecto -->
    <Dialog v-model:visible="editing" header="Editar proyecto" modal :draggable="false" :style="{ width: '38rem' }">
      <div class="space-y-3">
        <div>
          <label class="block text-sm font-medium text-gray-600 mb-1" for="edit-name">Nombre</label>
          <InputText id="edit-name" v-model="edit.name" class="w-full" maxlength="200" />
          <p class="text-xs text-gray-500 mt-1">Es el texto de cada línea de la factura.</p>
        </div>
        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1" for="edit-status">Estado</label>
            <Dropdown inputId="edit-status" v-model="edit.status" :options="statusOptions" optionLabel="label" optionValue="value" class="w-full" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1" for="edit-currency">Moneda</label>
            <Dropdown inputId="edit-currency" v-model="edit.currency" :options="['PEN', 'USD']" class="w-full" :disabled="(project?.invoiced_count ?? 0) > 0" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1" for="edit-amount">Contratado sin IGV</label>
            <InputNumber inputId="edit-amount" v-model="edit.amount" mode="decimal" :minFractionDigits="2" :maxFractionDigits="2" class="w-full" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1" for="edit-start">Inicio</label>
            <InputText id="edit-start" v-model="edit.start_date" type="date" class="w-full" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1" for="edit-store">N.º de tienda (opcional)</label>
            <InputNumber inputId="edit-store" v-model="edit.tienda_id" :useGrouping="false" class="w-full" />
          </div>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-600 mb-1" for="edit-description">Descripción</label>
          <Textarea id="edit-description" v-model="edit.description" rows="3" class="w-full" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-600 mb-1" for="edit-notes">Notas</label>
          <Textarea id="edit-notes" v-model="edit.notes" rows="2" class="w-full" />
        </div>
      </div>
      <template #footer>
        <Button label="Cancelar" text severity="secondary" @click="editing = false" />
        <Button label="Guardar" :loading="saving" @click="saveEdit" />
      </template>
    </Dialog>

    <!-- Generar cuotas -->
    <Dialog v-model:visible="planning" header="Generar cuotas" modal :draggable="false" :style="{ width: '32rem' }">
      <div class="space-y-3">
        <p class="text-sm text-gray-600">
          Reparte lo que falta planificar ({{ money(remainingToPlan, project?.currency ?? 'PEN') }} sin IGV) en cuotas iguales.
          Las cuotas ya facturadas no se tocan; las demás se reemplazan.
        </p>
        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="block text-xs text-gray-600 mb-1" for="gen-count">Cuotas</label>
            <InputNumber inputId="gen-count" v-model="plan.count" :min="1" :max="60" class="w-full" />
          </div>
          <div>
            <label class="block text-xs text-gray-600 mb-1" for="gen-first">Primera</label>
            <InputText id="gen-first" v-model="plan.first_date" type="date" class="w-full" />
          </div>
          <div>
            <label class="block text-xs text-gray-600 mb-1" for="gen-every">Cada (meses)</label>
            <InputNumber inputId="gen-every" v-model="plan.every_months" :min="1" :max="12" class="w-full" />
          </div>
        </div>
      </div>
      <template #footer>
        <Button label="Cancelar" text severity="secondary" @click="planning = false" />
        <Button label="Generar" :loading="saving" :disabled="!plan.count || !plan.first_date" @click="savePlan" />
      </template>
    </Dialog>

    <!-- Cuota o hito -->
    <Dialog v-model:visible="installmentVisible" :header="installmentEditing ? 'Editar cuota' : 'Agregar cuota o hito'" modal :draggable="false" :style="{ width: '32rem' }">
      <div class="space-y-3">
        <template v-if="!installmentEditing?.invoice">
          <SelectButton v-model="inst.kind" :options="KIND_OPTIONS" optionLabel="label" optionValue="value" :allowEmpty="false" />
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1" for="inst-label">{{ inst.kind === 'hito' ? 'Hito *' : 'Texto propio (opcional)' }}</label>
            <InputText id="inst-label" v-model="inst.label" class="w-full" maxlength="200" :placeholder="inst.kind === 'hito' ? 'Entrega UAT' : 'Vacío = «Cuota n/m»'" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-sm font-medium text-gray-600 mb-1" for="inst-date">{{ inst.kind === 'hito' ? 'Fecha estimada' : 'Vence *' }}</label>
              <InputText id="inst-date" v-model="inst.due_date" type="date" class="w-full" />
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-600 mb-1" for="inst-amount">Monto sin IGV *</label>
              <InputNumber inputId="inst-amount" v-model="inst.amount" mode="decimal" :minFractionDigits="2" :maxFractionDigits="2" class="w-full" />
            </div>
          </div>
        </template>
        <p v-else class="text-sm text-gray-500">La cuota ya está facturada en {{ installmentEditing.invoice.number }}: solo se puede cambiar la nota.</p>
        <div>
          <label class="block text-sm font-medium text-gray-600 mb-1" for="inst-notes">Nota</label>
          <InputText id="inst-notes" v-model="inst.notes" class="w-full" maxlength="255" />
        </div>
      </div>
      <template #footer>
        <Button label="Cancelar" text severity="secondary" @click="installmentVisible = false" />
        <Button label="Guardar" :loading="saving" @click="saveInstallment" />
      </template>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Dropdown from 'primevue/dropdown'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import SelectButton from 'primevue/selectbutton'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import { useConfirm } from 'primevue/useconfirm'
import { useAuthStore } from '@/stores/auth.store'
import {
  getProject, updateProject, deleteProject, generateProjectPlan, addInstallment, updateInstallment, deleteInstallment,
  markInstallmentReady, projectErrorMessage, money, INSTALLMENT_STATUS, PROJECT_STATUS,
  type Project, type ProjectInstallment, type ProjectStatus
} from '@/api/projects.api'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const confirm = useConfirm()
const authStore = useAuthStore()
const canWrite = computed(() => authStore.canWrite('finance'))

const project = ref<Project | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const saving = ref(false)

const KIND_OPTIONS = [
  { label: 'Cuota con fecha', value: 'fecha' },
  { label: 'Hito', value: 'hito' }
]
const statusOptions = Object.entries(PROJECT_STATUS).map(([value, s]) => ({ value, label: s.label }))

function formatDate(value: string | null): string {
  if (!value) return '—'
  const [y, m, d] = value.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}
function round(v: number): number {
  return Math.round(v * 100) / 100
}

const cards = computed(() => {
  const b = project.value?.balance
  if (!b) return []
  return [
    { label: 'Contratado', value: b.amount, cls: 'text-gray-900', hint: '' },
    { label: 'Facturado', value: b.invoiced, cls: 'text-gray-900', hint: `${project.value!.invoiced_count}/${project.value!.installment_count} cuotas` },
    { label: 'Cobrado', value: b.collected, cls: 'text-green-700', hint: '' },
    { label: 'Por cobrar', value: b.to_collect, cls: b.to_collect > 0 ? 'text-amber-700' : 'text-gray-900', hint: 'facturado y sin cobrar' },
    { label: 'Por facturar', value: b.to_invoice, cls: 'text-gray-900', hint: b.due_to_invoice > 0 ? `${money(b.due_to_invoice, project.value!.currency)} ya vencido` : '' }
  ]
})

const remainingToPlan = computed(() => {
  const p = project.value
  if (!p) return 0
  const invoiced = (p.installments ?? []).filter(i => i.invoice).reduce((s, i) => s + i.amount, 0)
  return round(p.balance.amount - invoiced)
})

async function load() {
  const id = Number(route.params.id)
  if (!id) return
  loading.value = project.value === null
  error.value = null
  try {
    project.value = await getProject(id)
  } catch (e) {
    error.value = projectErrorMessage(e, 'No se pudo cargar el proyecto')
  } finally {
    loading.value = false
  }
}

async function run(action: () => Promise<Project>, ok?: string) {
  saving.value = true
  try {
    project.value = await action()
    if (ok) toast.add({ severity: 'success', summary: ok, life: 3000 })
    return true
  } catch (e) {
    toast.add({ severity: 'error', summary: projectErrorMessage(e, 'No se pudo guardar'), life: 6000 })
    return false
  } finally {
    saving.value = false
  }
}

// --- Editar ---
const editing = ref(false)
const edit = reactive({
  name: '', status: 'en_curso' as ProjectStatus, currency: 'PEN' as 'PEN' | 'USD', amount: null as number | null,
  start_date: '', tienda_id: null as number | null, description: '', notes: ''
})
function openEdit() {
  const p = project.value!
  Object.assign(edit, {
    name: p.name, status: p.status, currency: p.currency, amount: p.balance.amount, start_date: p.start_date ?? '',
    tienda_id: p.tienda_id, description: p.description ?? '', notes: p.notes ?? ''
  })
  editing.value = true
}
async function saveEdit() {
  const ok = await run(() => updateProject(project.value!.id, {
    name: edit.name.trim(), status: edit.status, currency: edit.currency, amount: edit.amount ?? 0,
    start_date: edit.start_date || null, tienda_id: edit.tienda_id || null,
    description: edit.description.trim() || null, notes: edit.notes.trim() || null
  }), 'Proyecto guardado')
  if (ok) editing.value = false
}
function remove() {
  confirm.require({
    header: 'Borrar proyecto',
    message: `Se borra «${project.value!.name}» con sus cuotas. No tiene nada facturado.`,
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: 'Borrar',
    rejectLabel: 'Cancelar',
    acceptClass: 'p-button-danger',
    accept: async () => {
      try {
        await deleteProject(project.value!.id)
        router.push('/billing/projects')
      } catch (e) {
        toast.add({ severity: 'error', summary: projectErrorMessage(e, 'No se pudo borrar'), life: 6000 })
      }
    }
  })
}

// --- Plan ---
const planning = ref(false)
const plan = reactive({ count: 1 as number | null, first_date: '', every_months: 1 as number | null })
function openPlan() {
  const pending = (project.value?.installments ?? []).filter(i => !i.invoice)
  plan.count = Math.max(1, pending.length)
  plan.first_date = pending.find(i => i.due_date)?.due_date ?? ''
  plan.every_months = 1
  planning.value = true
}
async function savePlan() {
  const ok = await run(() => generateProjectPlan(project.value!.id, { count: plan.count ?? 1, first_date: plan.first_date, every_months: plan.every_months ?? 1 }), 'Cuotas generadas')
  if (ok) planning.value = false
}

// --- Cuotas ---
const installmentVisible = ref(false)
const installmentEditing = ref<ProjectInstallment | null>(null)
const inst = reactive({ kind: 'fecha' as 'fecha' | 'hito', label: '', due_date: '', amount: null as number | null, notes: '' })
function openInstallment(i: ProjectInstallment | null) {
  installmentEditing.value = i
  Object.assign(inst, i
    ? { kind: i.kind, label: i.label ?? '', due_date: i.due_date ?? '', amount: i.amount, notes: i.notes ?? '' }
    : { kind: 'fecha', label: '', due_date: '', amount: null, notes: '' })
  installmentVisible.value = true
}
async function saveInstallment() {
  const input = { kind: inst.kind, label: inst.label.trim() || null, due_date: inst.due_date || null, amount: inst.amount ?? 0, notes: inst.notes.trim() || null }
  const ok = installmentEditing.value
    ? await run(() => updateInstallment(installmentEditing.value!.id, input), 'Cuota guardada')
    : await run(() => addInstallment(project.value!.id, input), 'Cuota agregada')
  if (ok) installmentVisible.value = false
}
function removeInstallment(i: ProjectInstallment) {
  confirm.require({
    header: 'Quitar cuota',
    message: `Se quita «${i.line}» (${money(i.amount, project.value!.currency)}).`,
    acceptLabel: 'Quitar',
    rejectLabel: 'Cancelar',
    accept: () => run(() => deleteInstallment(i.id), 'Cuota quitada')
  })
}
function toggleReady(i: ProjectInstallment) {
  run(() => markInstallmentReady(i.id, !i.ready_at), i.ready_at ? 'El hito volvió a pendiente' : 'Hito listo para facturar')
}

watch(() => route.params.id, () => { project.value = null; load() }, { immediate: true })
</script>
