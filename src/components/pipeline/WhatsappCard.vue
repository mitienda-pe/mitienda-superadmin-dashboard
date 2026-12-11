<template>
  <div class="bg-white rounded-xl border border-gray-200 p-5">
    <div class="flex items-center justify-between mb-3">
      <h3 class="text-sm font-semibold text-gray-700 flex items-center gap-2">
        <i class="pi pi-whatsapp text-green-600"></i>
        WhatsApp
      </h3>
      <button
        class="text-xs text-gray-400 hover:text-gray-600"
        title="Recargar plantillas e historial"
        @click="load(true)"
      >
        <i class="pi pi-refresh" :class="{ 'pi-spin': isLoading }"></i>
      </button>
    </div>

    <div v-if="isLoading && !info" class="space-y-2 animate-pulse">
      <div class="h-8 bg-gray-100 rounded"></div>
      <div class="h-8 bg-gray-100 rounded"></div>
    </div>

    <div v-else-if="loadError" class="text-sm text-red-600">{{ loadError }}</div>

    <div v-else-if="info && !info.configured" class="text-sm text-gray-500">
      Sent no está configurado en el servidor (falta <code>SENT_API_KEY</code>).
    </div>

    <template v-else-if="info">
      <!-- Envío -->
      <div class="p-3 bg-gray-50 rounded-lg space-y-2 mb-3">
        <Dropdown
          v-model="phone"
          :options="phoneOptions"
          optionLabel="label"
          optionValue="value"
          editable
          placeholder="Número (+51…)"
          class="w-full"
        />
        <Dropdown
          v-model="templateSlug"
          :options="templates"
          optionLabel="name"
          optionValue="slug"
          placeholder="Plantilla aprobada"
          emptyMessage="No hay plantillas mt_ aprobadas en Sent"
          class="w-full"
        />
        <template v-if="selectedTemplate">
          <InputText
            v-for="v in selectedTemplate.variables"
            :key="v"
            v-model="params[v]"
            :placeholder="v"
            class="w-full"
          />
          <p class="text-xs text-gray-600 whitespace-pre-line bg-white border border-gray-200 rounded p-2">{{ preview }}</p>
        </template>
        <Button
          label="Enviar WhatsApp"
          icon="pi pi-send"
          size="small"
          class="w-full"
          :loading="isSending"
          :disabled="!canSend"
          @click="handleSend"
        />
      </div>

      <!-- Historial -->
      <div v-if="info.history.length === 0" class="text-center py-3 text-gray-400 text-sm">
        Sin mensajes
      </div>
      <div v-else class="space-y-2 max-h-[300px] overflow-y-auto">
        <div
          v-for="m in info.history"
          :key="m.id"
          class="p-2 rounded-lg border text-xs"
          :class="m.direction === 'in' ? 'border-green-100 bg-green-50/50' : 'border-gray-100'"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="font-medium text-gray-700 truncate">
              {{ m.direction === 'in' ? 'Respuesta' : m.purpose === 'auto_reply' ? 'Respuesta automática' : templateLabel(m.template_slug) }}
            </span>
            <span class="px-1.5 py-0.5 rounded-full font-medium shrink-0" :class="statusClass(m.status)">
              {{ statusLabel(m.status) }}
            </span>
          </div>
          <p v-if="m.body" class="text-gray-600 mt-1 whitespace-pre-line">{{ m.body }}</p>
          <p v-if="m.error" class="text-red-500 mt-1">{{ m.error }}</p>
          <div class="text-gray-400 mt-1">
            {{ m.phone }} · {{ purposeLabel(m.purpose) }} · {{ formatDate(m.created_at) }}
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import Dropdown from 'primevue/dropdown'
import InputText from 'primevue/inputtext'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import type { PipelineLeadDetail } from '@/types/pipeline.types'
import { usePipelineStore } from '@/stores/pipeline.store'
import { useAuthStore } from '@/stores/auth.store'
import {
  getWhatsappTemplates, getWhatsappStore, sendWhatsapp,
  type WhatsappTemplate, type WhatsappStoreInfo
} from '@/api/whatsapp.api'

const props = defineProps<{ lead: PipelineLeadDetail }>()

const toast = useToast()
const pipelineStore = usePipelineStore()
const authStore = useAuthStore()

const info = ref<WhatsappStoreInfo | null>(null)
const templates = ref<WhatsappTemplate[]>([])
const isLoading = ref(false)
const isSending = ref(false)
const loadError = ref<string | null>(null)

const phone = ref<string>('')
const templateSlug = ref<string | null>(null)
const params = ref<Record<string, string>>({})

const phoneOptions = computed(() =>
  (info.value?.recipients ?? []).map(r => ({
    value: r.phone,
    label: `${r.phone} · ${r.source === 'owner' ? 'dueño' : 'WhatsApp de la tienda'}${r.name ? ` (${r.name})` : ''}`
  }))
)

const selectedTemplate = computed(() => templates.value.find(t => t.slug === templateSlug.value) ?? null)

const preview = computed(() => {
  const t = selectedTemplate.value
  if (!t) return ''
  const fill = (s: string) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => params.value[k]?.trim() || `{{${k}}}`)
  return (t.header ? `*${fill(t.header)}*\n` : '') + fill(t.body)
})

const canSend = computed(() =>
  !!phone.value.trim()
  && !!selectedTemplate.value
  && selectedTemplate.value.variables.every(v => (params.value[v] ?? '').trim() !== '')
)

/** Valores que se conocen de antemano; el resto se escribe a mano. */
function prefill(t: WhatsappTemplate | null) {
  if (!t) return
  const firstName = (props.lead.owner_name ?? '').trim().split(/\s+/)[0] ?? ''
  const known: Record<string, string> = {
    nombre: firstName ? firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase() : '',
    tienda: props.lead.name ?? '',
    asesor: (authStore.user?.name ?? '').trim().split(/\s+/)[0] ?? '',
    fecha: info.value?.defaults?.fecha ?? '',
    // Cobro fallido lleva a la suscripción (cambiar tarjeta); el resto, a elegir plan.
    enlace: (t.slug === 'mt_cobro_fallido'
      ? info.value?.defaults?.enlace_pago
      : info.value?.defaults?.enlace_planes) ?? '',
  }
  const next: Record<string, string> = {}
  // El enlace depende de la plantilla: se recalcula al cambiarla.
  for (const v of t.variables) next[v] = (v === 'enlace' ? known[v] : params.value[v] || known[v]) || ''
  params.value = next
}

watch(selectedTemplate, t => prefill(t))

async function load(refresh = false) {
  isLoading.value = true
  loadError.value = null
  try {
    const [storeRes, tplRes] = await Promise.all([
      getWhatsappStore(props.lead.id),
      getWhatsappTemplates(refresh).catch(() => null),
    ])
    info.value = storeRes.data
    templates.value = tplRes?.data ?? []
    if (!phone.value && info.value.recipients.length) phone.value = info.value.recipients[0].phone
  } catch (e: any) {
    loadError.value = e?.response?.data?.message || 'No se pudo cargar WhatsApp'
  } finally {
    isLoading.value = false
  }
}

async function handleSend() {
  if (!canSend.value || !selectedTemplate.value) return
  isSending.value = true
  try {
    const res = await sendWhatsapp(props.lead.id, {
      phone: phone.value.trim(),
      template_slug: selectedTemplate.value.slug,
      parameters: params.value,
    })
    if (res.data?.note && pipelineStore.currentLead?.id === props.lead.id) {
      pipelineStore.currentLead.notes.unshift(res.data.note)
    }
    toast.add({ severity: 'success', summary: 'WhatsApp enviado', detail: res.data?.phone, life: 2500 })
    templateSlug.value = null
    params.value = {}
    await load()
  } catch (e: any) {
    toast.add({ severity: 'error', summary: 'No se envió', detail: e?.response?.data?.message || 'Error', life: 5000 })
  } finally {
    isSending.value = false
  }
}

function templateLabel(slug: string | null): string {
  if (!slug) return 'Mensaje'
  return templates.value.find(t => t.slug === slug)?.name ?? slug
}

const STATUS: Record<string, [string, string]> = {
  pending: ['Pendiente', 'bg-gray-100 text-gray-600'],
  queued: ['En cola', 'bg-gray-100 text-gray-600'],
  scheduled: ['Programado', 'bg-gray-100 text-gray-600'],
  routed: ['Enviando', 'bg-gray-100 text-gray-600'],
  sent: ['Enviado', 'bg-gray-100 text-gray-700'],
  delivered: ['Entregado', 'bg-green-100 text-green-700'],
  read: ['Leído', 'bg-green-100 text-green-700'],
  received: ['Recibido', 'bg-green-100 text-green-700'],
  failed: ['Falló', 'bg-red-100 text-red-600'],
  error: ['Error', 'bg-red-100 text-red-600'],
  blocked: ['Bloqueado', 'bg-red-100 text-red-600'],
  filtered: ['Se dio de baja', 'bg-amber-100 text-amber-700'],
  cancelled: ['Cancelado', 'bg-gray-100 text-gray-500'],
}

function statusLabel(s: string) { return STATUS[s]?.[0] ?? s }
function statusClass(s: string) { return STATUS[s]?.[1] ?? 'bg-gray-100 text-gray-600' }

function purposeLabel(p: string): string {
  return ({ manual: 'manual', plan_notice: 'aviso de plan', trial_sequence: 'secuencia de prueba', inbound: 'entrante', auto_reply: 'respuesta automática' } as Record<string, string>)[p] ?? p
}

function formatDate(s: string): string {
  return new Date(s.replace(' ', 'T')).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

watch(() => props.lead.id, () => {
  phone.value = ''
  templateSlug.value = null
  params.value = {}
  load()
})

onMounted(() => load())
</script>
