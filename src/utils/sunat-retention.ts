/**
 * Lee el XML de un comprobante de retención electrónico de SUNAT (UBL
 * `Retention-1`, el que manda el cliente agente de retención) y devuelve lo
 * que pide el formulario de "Registrar retención".
 *
 * Lo retenido (`SUNATRetentionAmount`) siempre viene en soles. Para una factura
 * en dólares, lo retenido en su moneda sale de dividir por el tipo de cambio
 * del propio comprobante (`CalculationRate`).
 */

const NS = {
  cbc: 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
  cac: 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
  sac: 'urn:sunat:names:specification:ubl:peru:schema:xsd:SunatAggregateComponents-1'
}

export interface SunatRetentionItem {
  /** Serie y número sin ceros a la izquierda: FF01-479 */
  invoice_number: string
  currency: string
  invoice_total: number
  /** En la moneda de la factura */
  retained: number
  retained_pen: number
}

export interface SunatRetention {
  /** R001-8814 */
  document_number: string
  issue_date: string
  agent_document: string
  agent_name: string
  receiver_document: string
  receiver_name: string
  total_pen: number
  items: SunatRetentionItem[]
}

/** Hijo directo (no descendiente): `cbc:ID` aparece en varios niveles del documento. */
function child(el: Element | null, ns: keyof typeof NS, name: string): Element | null {
  if (!el) return null
  for (const node of Array.from(el.children)) {
    if (node.namespaceURI === NS[ns] && node.localName === name) return node
  }
  return null
}

function path(el: Element | null, ...steps: [keyof typeof NS, string][]): Element | null {
  return steps.reduce<Element | null>((cur, [ns, name]) => child(cur, ns, name), el)
}

const text = (el: Element | null) => el?.textContent?.trim() ?? ''
const num = (el: Element | null) => Number(text(el)) || 0
const round2 = (n: number) => Math.round(n * 100) / 100

/** FF01-00000479 → FF01-479 */
export function normalizeDocumentNumber(value: string): string {
  const m = value.trim().toUpperCase().match(/^([A-Z0-9]{4})-0*(\d+)$/)
  return m ? `${m[1]}-${m[2]}` : value.trim().toUpperCase()
}

export function parseSunatRetentionXml(xml: string): SunatRetention {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) {
    throw new Error('El archivo no es un XML válido')
  }
  const root = doc.documentElement
  if (root.localName !== 'Retention') {
    throw new Error('El XML no es un comprobante de retención (se esperaba <Retention>)')
  }

  const agent = child(root, 'cac', 'AgentParty')
  const receiver = child(root, 'cac', 'ReceiverParty')
  const items: SunatRetentionItem[] = []
  for (const ref of Array.from(root.children).filter(n => n.namespaceURI === NS.sac && n.localName === 'SUNATRetentionDocumentReference')) {
    const info = child(ref, 'sac', 'SUNATRetentionInformation')
    const totalEl = child(ref, 'cbc', 'TotalInvoiceAmount')
    const currency = totalEl?.getAttribute('currencyID') || 'PEN'
    const retainedPen = round2(num(child(info, 'sac', 'SUNATRetentionAmount')))
    const rate = num(path(info, ['cac', 'ExchangeRate'], ['cbc', 'CalculationRate'])) || 1
    items.push({
      invoice_number: normalizeDocumentNumber(text(child(ref, 'cbc', 'ID'))),
      currency,
      invoice_total: round2(num(totalEl)),
      retained: currency === 'PEN' ? retainedPen : round2(retainedPen / rate),
      retained_pen: retainedPen
    })
  }
  if (!items.length) {
    throw new Error('El comprobante no trae facturas')
  }

  return {
    document_number: normalizeDocumentNumber(text(child(root, 'cbc', 'ID'))),
    issue_date: text(child(root, 'cbc', 'IssueDate')),
    agent_document: text(path(agent, ['cac', 'PartyIdentification'], ['cbc', 'ID'])),
    agent_name: text(path(agent, ['cac', 'PartyLegalEntity'], ['cbc', 'RegistrationName'])) || text(path(agent, ['cac', 'PartyName'], ['cbc', 'Name'])),
    receiver_document: text(path(receiver, ['cac', 'PartyIdentification'], ['cbc', 'ID'])),
    receiver_name: text(path(receiver, ['cac', 'PartyLegalEntity'], ['cbc', 'RegistrationName'])),
    total_pen: round2(num(child(root, 'cbc', 'TotalInvoiceAmount'))),
    items
  }
}
