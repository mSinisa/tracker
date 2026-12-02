import type { Day } from '@/core/domain/day'
import type { Billing } from '@/core/domain/subscription'

/** The one currency all bills are in. */
export const CURRENCY = 'EUR'

export const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** "€1,200" for whole amounts, "€13.99" otherwise. */
export function formatMoney(cents: number): string {
  const whole = cents % 100 === 0
  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: CURRENCY,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

/** What the amount field shows for a stored amount: 1299 -> "12.99", 120000 -> "1200". */
export function amountText(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2)
}

/** Reads what was typed in the amount field: "12.99", "12,99" or "1200". Null if it isn't money. */
export function parseAmount(text: string): number | null {
  const match = /^(\d{1,8})(?:[.,](\d{1,2}))?$/.exec(text.trim())
  if (!match) return null
  return Number(match[1]) * 100 + Number((match[2] ?? '0').padEnd(2, '0'))
}

/** "1st", "2nd", "3rd", "11th", "22nd". */
export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13
  const suffix = teen ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10]
  return `${n}${suffix ?? 'th'}`
}

/** "Every Friday", "Monthly on the 1st" or "Yearly on 15 March". */
export function billingText(billing: Billing): string {
  switch (billing.cycle) {
    case 'weekly':
      return `Every ${WEEKDAYS[billing.weekday - 1]}`
    case 'monthly':
      return `Monthly on the ${ordinal(billing.day)}`
    case 'yearly':
      return `Yearly on ${billing.day} ${MONTHS[billing.month - 1]}`
  }
}

/** "Today", "Tomorrow", "In 3 days", or the date ("4 Jan") when it's a week or more away. */
export function dueText(inDays: number, dueOn: Day): string {
  if (inDays === 0) return 'Today'
  if (inDays === 1) return 'Tomorrow'
  if (inDays < 7) return `In ${inDays} days`
  const date = new Date(
    Number(dueOn.slice(0, 4)),
    Number(dueOn.slice(5, 7)) - 1,
    Number(dueOn.slice(8, 10)),
  )
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(date)
}

/** The last day a yearly bill can be on in a month: 29 for February, so leap days fit. */
export function maxDayOf(month: number): number {
  return new Date(2024, month, 0).getDate()
}
