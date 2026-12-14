import { company } from '../config/company.ts'
import { round2 } from './money.ts'

const ones = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
]

const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function under100(value: number): string {
  if (value < 20) return ones[value] ?? ''
  const ten = Math.floor(value / 10)
  const rest = value % 10
  return rest ? `${tens[ten]}-${ones[rest]}` : (tens[ten] ?? '')
}

function under1000(value: number): string {
  const hundred = Math.floor(value / 100)
  const rest = value % 100
  const hundredWords = hundred ? `${ones[hundred]} Hundred` : ''
  if (!rest) return hundredWords
  const restWords = under100(rest)
  return hundredWords ? `${hundredWords} and ${restWords}` : restWords
}

function integerWords(value: number): string {
  if (value === 0) return 'Zero'
  const scales = ['', 'Thousand', 'Million', 'Billion']
  const chunks: number[] = []
  let remaining = value
  while (remaining > 0) {
    chunks.push(remaining % 1000)
    remaining = Math.floor(remaining / 1000)
  }
  const parts: string[] = []
  for (let index = chunks.length - 1; index >= 0; index -= 1) {
    const chunk = chunks[index] ?? 0
    if (!chunk) continue
    const words = under1000(chunk)
    const scale = scales[index]
    parts.push(scale ? `${words} ${scale}` : words)
  }
  const lastChunk = chunks[0] ?? 0
  if (parts.length > 1 && lastChunk > 0 && lastChunk < 100) {
    const last = parts.pop()
    return `${parts.join(' ')} and ${last}`
  }
  return parts.join(' ')
}

export function amountInWords(amount: number): string {
  const rounded = round2(Math.abs(amount))
  let major = Math.floor(rounded)
  let minor = Math.round((rounded - major) * 100)
  if (minor === 100) {
    major += 1
    minor = 0
  }
  const sign = amount < -0.004 ? 'Negative ' : ''
  const majorWords = integerWords(major)
  if (minor === 0) return `${sign}${majorWords} ${company.currency.major} Only`
  return `${sign}${majorWords} ${company.currency.major} and ${under100(minor)} ${company.currency.minor}`
}
