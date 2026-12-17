<template>
  <div class="bg-white rounded-xl border border-gray-200 p-6">
    <div class="flex items-start justify-between gap-4 mb-4">
      <div>
        <h2 class="text-xl font-bold text-gray-900">{{ lead.name }}</h2>
        <p class="text-sm text-gray-500 mt-0.5">{{ lead.slug }}.mitienda.pe</p>
      </div>
      <div class="flex items-center gap-3">
        <ReadinessScoreBadge :score="lead.readiness_score" :size="52" />
        <PipelineStageBadge :stage="lead.pipeline_stage" />
      </div>
    </div>

    <!-- Owner info + contacto -->
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600">
        <span v-if="lead.owner_name" class="flex items-center gap-1.5">
          <i class="pi pi-user text-xs text-gray-400"></i>
          {{ lead.owner_name }}
        </span>
        <span v-if="email" class="flex items-center gap-1.5">
          <i class="pi pi-envelope text-xs text-gray-400"></i>
          {{ email }}
        </span>
        <span v-if="phone" class="flex items-center gap-1.5">
          <i class="pi pi-phone text-xs text-gray-400"></i>
          {{ phone }}
        </span>
      </div>
      <div class="flex items-center gap-2">
        <a
          v-if="waLink"
          :href="waLink"
          target="_blank"
          rel="noopener"
          class="p-button p-button-sm p-button-success"
        >
          <i class="pi pi-whatsapp mr-1.5"></i>
          WhatsApp
        </a>
        <a
          v-if="email"
          :href="`mailto:${email}`"
          target="_blank"
          rel="noopener"
          class="p-button p-button-sm p-button-outlined"
        >
          <i class="pi pi-envelope mr-1.5"></i>
          Email
        </a>
      </div>
    </div>

    <!-- Key metrics -->
    <div class="grid grid-cols-2 md:grid-cols-5 gap-4">
      <div class="text-center p-3 bg-gray-50 rounded-lg">
        <p class="text-lg font-bold text-gray-900">{{ lead.published_product_count }}</p>
        <p class="text-xs text-gray-500">Productos</p>
      </div>
      <div class="text-center p-3 bg-gray-50 rounded-lg">
        <p class="text-lg font-bold text-gray-900">{{ lead.paid_orders }}</p>
        <p class="text-xs text-gray-500">Ventas</p>
      </div>
      <div class="text-center p-3 bg-gray-50 rounded-lg">
        <p class="text-lg font-bold text-gray-900">{{ formatCurrency(lead.total_revenue) }}</p>
        <p class="text-xs text-gray-500">Revenue</p>
      </div>
      <div class="text-center p-3 rounded-lg" :class="lead.days_remaining > 7 ? 'bg-green-50' : lead.days_remaining > 0 ? 'bg-amber-50' : 'bg-red-50'">
        <p class="text-lg font-bold" :class="lead.days_remaining > 7 ? 'text-green-700' : lead.days_remaining > 0 ? 'text-amber-700' : 'text-red-700'">
          {{ lead.days_remaining }}
        </p>
        <p class="text-xs text-gray-500">Dias rest.</p>
      </div>
      <div class="text-center p-3 bg-gray-50 rounded-lg">
        <p class="text-lg font-bold text-gray-900">{{ lead.gateway_names.length > 0 ? lead.gateway_names.join(', ') : 'Ninguna' }}</p>
        <p class="text-xs text-gray-500">Pasarela</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { PipelineLeadDetail } from '@/types/pipeline.types'
import ReadinessScoreBadge from './ReadinessScoreBadge.vue'
import PipelineStageBadge from './PipelineStageBadge.vue'
import { computed } from 'vue'
import { useFormatters } from '@/composables/useFormatters'
import { leadEmail, leadPhone, leadWhatsappLink } from '@/utils/contact'

const props = defineProps<{
  lead: PipelineLeadDetail
}>()

const { formatCurrency } = useFormatters()

const email = computed(() => leadEmail(props.lead))
const phone = computed(() => leadPhone(props.lead))
const waLink = computed(() => leadWhatsappLink(props.lead))
</script>
