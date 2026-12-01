/** Copia front de la numeración del backend (vista previa). Misma normalización: sin tildes, [A-Z0-9], máx. 12. */
const PARTY_MAX = 12
const STOPWORDS = new Set(['EL', 'LA', 'LOS', 'LAS', 'DE', 'DEL', 'Y', 'SAC', 'SA', 'SAA', 'EIRL', 'SRL', 'SCRL', 'SAS', 'LTDA', 'SACA'])

function normalizeToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
}

function normalizeParty(value: string | null | undefined): string {
  return normalizeToken(value ?? '').slice(0, PARTY_MAX)
}

export function buildProduccionCode(p: {
  prefix: string
  year?: number | null
  party?: string | null
  seq: number
  suffix?: string | null
}): string {
  const parts: string[] = [p.prefix.trim().toUpperCase()]
  if (p.year) parts.push(String(p.year))
  const party = normalizeParty(p.party)
  if (party) parts.push(party)
  parts.push(String(p.seq).padStart(4, '0'))
  const suffix = (p.suffix ?? '').trim().toUpperCase()
  if (suffix) parts.push(suffix)
  return parts.filter(Boolean).join('-')
}

function ensureLetter(party: string): string {
  if (!party) return 'SN'
  return /[A-Z]/.test(party) ? party : `N${party}`.slice(0, PARTY_MAX)
}

export function codePartyFromName(name: string, isCompany: boolean): string {
  const words = (name ?? '').split(/\s+/).filter((w) => normalizeToken(w).length > 0)
  if (words.length === 0) return 'SN'
  if (isCompany) {
    const significant = words.find((w) => !STOPWORDS.has(normalizeToken(w))) ?? words[0]
    return ensureLetter(normalizeParty(significant))
  }
  const surname = words.length >= 3 ? words[words.length - 2] : words.length === 2 ? words[1] : words[0]
  return ensureLetter(normalizeParty(surname))
}
