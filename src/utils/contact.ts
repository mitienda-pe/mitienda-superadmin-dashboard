// Prefijo internacional por país. Los teléfonos que guardan la landing y la
// tienda suelen ser locales (9 dígitos en PE); los de WhatsApp ya traen +.
const COUNTRY_PREFIX: Record<string, string> = { PE: '51', EC: '593', CO: '57', CR: '506' }

export function whatsappLink(phone: string | null | undefined, country?: string | null): string | null {
  const raw = phone ?? ''
  let digits = raw.replace(/\D/g, '')
  if (digits.length < 8) return null
  if (!raw.trim().startsWith('+')) {
    const prefix = COUNTRY_PREFIX[country ?? 'PE'] ?? '51'
    if (!digits.startsWith(prefix) || digits.length <= 10) {
      digits = prefix + digits.replace(/^0+/, '')
    }
  }
  return `https://wa.me/${digits}`
}

interface LeadContactFields {
  owner_phone?: string | null
  whatsapp?: string | null
  owner_email?: string | null
  email?: string | null
}

// Para leads del pipeline: primero el dueño (la persona que se registró), luego
// los datos de la tienda. El teléfono del alta lo tienen casi todos; el
// WhatsApp de la tienda, pocos.
export function leadPhone(lead: LeadContactFields): string | null {
  return lead.owner_phone?.trim() || lead.whatsapp?.trim() || null
}

export function leadEmail(lead: LeadContactFields): string | null {
  return lead.owner_email?.trim() || lead.email?.trim() || null
}

export function leadWhatsappLink(lead: LeadContactFields): string | null {
  return whatsappLink(lead.owner_phone) ?? whatsappLink(lead.whatsapp)
}
