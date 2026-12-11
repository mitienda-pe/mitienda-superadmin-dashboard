import api from './axios'
import type { PipelineNote } from '@/types/pipeline.types'

/** Plantilla aprobada en Sent (solo las propias, prefijo mt_). */
export interface WhatsappTemplate {
  id: string
  slug: string
  name: string
  category: string
  status: string
  header: string | null
  /** Texto con las variables por nombre: "Hola {{nombre}}…" */
  body: string
  variables: string[]
}

export interface WhatsappRecipient {
  phone: string
  source: 'owner' | 'store'
  name: string
  raw: string
}

export interface WhatsappMessage {
  id: number
  phone: string
  direction: 'out' | 'in'
  purpose: 'manual' | 'plan_notice' | 'trial_sequence' | 'inbound' | 'auto_reply'
  template_slug: string | null
  parameters: Record<string, string> | null
  body: string | null
  status: string
  error: string | null
  superadmin_id: number | null
  created_at: string
  updated_at: string
}

export interface WhatsappStoreInfo {
  configured: boolean
  recipients: WhatsappRecipient[]
  history: WhatsappMessage[]
  /** {{fecha}} y {{enlace}} calculados como en los envíos automáticos */
  defaults?: { fecha: string; enlace_planes: string; enlace_pago: string }
}

export async function getWhatsappTemplates(refresh = false) {
  const res = await api.get<{ success: boolean; data: WhatsappTemplate[] }>(
    '/superadmin/whatsapp/templates',
    { params: refresh ? { refresh: 1 } : {} }
  )
  return res.data
}

export async function getWhatsappStore(tiendaId: number) {
  const res = await api.get<{ success: boolean; data: WhatsappStoreInfo }>(
    `/superadmin/whatsapp/stores/${tiendaId}`
  )
  return res.data
}

export async function sendWhatsapp(
  tiendaId: number,
  payload: { phone: string; template_slug: string; parameters: Record<string, string> }
) {
  const res = await api.post<{
    success: boolean
    message?: string
    data: { id: number; message_id: string | null; phone: string; note: PipelineNote }
  }>(`/superadmin/whatsapp/stores/${tiendaId}/send`, payload)
  return res.data
}
