import type { DocType, Settings } from '../types.ts'

export function peekNumber(settings: Settings, type: DocType): string {
  const prefix = (settings.prefixes[type] || 'DOC').toUpperCase()
  const used = new Set(settings.usedNumbers.map((item) => item.toUpperCase()))
  let sequence = Math.max(1, settings.counters[type] || 1)
  let candidate = formatNumber(prefix, sequence)
  while (used.has(candidate)) {
    sequence += 1
    candidate = formatNumber(prefix, sequence)
  }
  return candidate
}

export function commitNumber(settings: Settings, type: DocType, number: string): Settings {
  const trimmed = number.trim().toUpperCase()
  const usedNumbers = settings.usedNumbers.map((item) => item.toUpperCase())
  if (!usedNumbers.includes(trimmed)) usedNumbers.push(trimmed)
  const match = trimmed.match(/(\d+)\s*$/)
  const value = match ? Number.parseInt(match[1] ?? '', 10) : settings.counters[type]
  return {
    ...settings,
    usedNumbers,
    counters: {
      ...settings.counters,
      [type]: Math.max(settings.counters[type] || 1, (Number.isFinite(value) ? value : 0) + 1),
    },
  }
}

function formatNumber(prefix: string, sequence: number): string {
  return `${prefix}-${String(sequence).padStart(4, '0')}`
}
