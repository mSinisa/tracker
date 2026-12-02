import { addDays, daysBetween, parseDay, startOfMonth, startOfWeek, type Day } from './day'
import { isValidId } from './id'

/**
 * When a bill is paid: on a weekday every week (1 is Monday, 7 is Sunday), on a day of every
 * month, or on a day of one month every year.
 */
export type Billing =
  | { cycle: 'weekly'; weekday: number }
  | { cycle: 'monthly'; day: number }
  | { cycle: 'yearly'; month: number; day: number }

/** Weeks in an average month: 52 weeks / 12 months. */
const WEEKS_PER_MONTH = 52 / 12

/** A repeating cost, e.g. the mortgage or health insurance. Shared by the household. */
export interface Subscription {
  id: string
  name: string
  amount: number // in cents, so 12.99 is 1299 and sums never round wrongly
  color: string
  billing: Billing
}

/** Highest amount accepted: just under a million. */
export const MAX_AMOUNT = 99_999_999

export function createSubscription(input: Subscription): Subscription {
  const name = input.name.trim()
  if (!isValidId(input.id)) throw new Error(`Invalid bill id: ${input.id}`)
  if (name.length < 1 || name.length > 40) throw new Error('Name must be 1 to 40 characters')
  if (input.color.length > 20) throw new Error('Colour is too long')
  if (!Number.isInteger(input.amount) || input.amount < 1 || input.amount > MAX_AMOUNT) {
    throw new Error('Amount must be more than 0 and less than a million')
  }
  const { billing } = input
  if (billing.cycle === 'weekly') {
    if (!Number.isInteger(billing.weekday) || billing.weekday < 1 || billing.weekday > 7) {
      throw new Error('Weekday must be from 1 (Monday) to 7 (Sunday)')
    }
    return { ...input, name }
  }
  if (billing.cycle === 'yearly') {
    if (!Number.isInteger(billing.month) || billing.month < 1 || billing.month > 12) {
      throw new Error('Month must be from 1 to 12')
    }
  }
  // 29 February is allowed for yearly bills: it falls on the 28th in other years.
  const maxDay = billing.cycle === 'yearly' ? daysInMonth(2024, billing.month) : 31
  if (!Number.isInteger(billing.day) || billing.day < 1 || billing.day > maxDay) {
    throw new Error(`Day must be from 1 to ${maxDay}`)
  }
  return { ...input, name }
}

/**
 * The next day the bill is paid, today included. A day the month doesn't have (the 31st in
 * April, 29 February in 2027) moves to the month's last day.
 */
export function nextDueDate(billing: Billing, today: Day): Day {
  if (billing.cycle === 'weekly') {
    return addDays(today, (billing.weekday - weekdayOf(today) + 7) % 7)
  }
  const year = Number(today.slice(0, 4))
  const month = Number(today.slice(5, 7))
  if (billing.cycle === 'monthly') {
    const thisMonth = dueIn(year, month, billing.day)
    if (thisMonth >= today) return thisMonth
    return month === 12 ? dueIn(year + 1, 1, billing.day) : dueIn(year, month + 1, billing.day)
  }
  const thisYear = dueIn(year, billing.month, billing.day)
  return thisYear >= today ? thisYear : dueIn(year + 1, billing.month, billing.day)
}

/** What a bill costs per month on average: a yearly bill counts as a twelfth. */
export function monthlyCost(subscription: Subscription): number {
  switch (subscription.billing.cycle) {
    case 'weekly':
      return subscription.amount * WEEKS_PER_MONTH
    case 'monthly':
      return subscription.amount
    case 'yearly':
      return subscription.amount / 12
  }
}

/** Average cost per month of all bills, in whole cents. */
export function monthlyTotal(subscriptions: Subscription[]): number {
  return Math.round(subscriptions.reduce((sum, s) => sum + monthlyCost(s), 0))
}

/**
 * What is actually paid in the month of `day`: weekly bills once for each of their weekdays in
 * the month, monthly bills once, yearly bills only in their own month.
 */
export function paidInMonth(subscriptions: Subscription[], day: Day): number {
  const month = Number(day.slice(5, 7))
  const timesPaid = (billing: Billing): number => {
    switch (billing.cycle) {
      case 'weekly':
        return weekdaysInMonth(day, billing.weekday)
      case 'monthly':
        return 1
      case 'yearly':
        return billing.month === month ? 1 : 0
    }
  }
  return subscriptions.reduce((sum, s) => sum + s.amount * timesPaid(s.billing), 0)
}

/** The bills due from today up to `days` days from now, soonest first. */
export function dueWithin(
  subscriptions: Subscription[],
  today: Day,
  days: number,
): { subscription: Subscription; dueOn: Day; inDays: number }[] {
  return subscriptions
    .map((subscription) => {
      const dueOn = nextDueDate(subscription.billing, today)
      return { subscription, dueOn, inDays: daysBetween(today, dueOn) }
    })
    .filter((bill) => bill.inDays <= days)
    .sort((a, b) => a.inDays - b.inDays || a.subscription.name.localeCompare(b.subscription.name))
}

/** 1 for Monday up to 7 for Sunday. */
function weekdayOf(day: Day): number {
  return daysBetween(startOfWeek(day), day) + 1
}

/** How many Mondays (1), Tuesdays (2)… the month of `day` has: 4 or 5. */
function weekdaysInMonth(day: Day, weekday: number): number {
  const first = startOfMonth(day)
  const length = daysInMonth(Number(day.slice(0, 4)), Number(day.slice(5, 7)))
  const firstOne = (weekday - weekdayOf(first) + 7) % 7 // days from the 1st to the first such weekday
  return Math.floor((length - 1 - firstOne) / 7) + 1
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate() // day 0 of the next month is the last of this one
}

function dueIn(year: number, month: number, day: number): Day {
  const d = Math.min(day, daysInMonth(year, month))
  return parseDay(`${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
}
