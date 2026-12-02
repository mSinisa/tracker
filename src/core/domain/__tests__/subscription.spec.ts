import { describe, it, expect } from 'vitest'
import { parseDay } from '../day'
import {
  createSubscription,
  dueWithin,
  monthlyTotal,
  nextDueDate,
  paidInMonth,
  type Subscription,
} from '../subscription'

const mortgage: Subscription = {
  id: 'mortgage',
  name: 'Mortgage',
  amount: 120000,
  color: 'blue',
  billing: { cycle: 'monthly', day: 1 },
}

const carInsurance: Subscription = {
  id: 'car-insurance',
  name: 'Car insurance',
  amount: 60000,
  color: 'green',
  billing: { cycle: 'yearly', month: 3, day: 15 },
}

const day = parseDay

describe('createSubscription', () => {
  it('accepts a valid bill and trims the name', () => {
    expect(createSubscription({ ...mortgage, name: '  Mortgage ' }).name).toBe('Mortgage')
  })
  it('rejects an empty name and a bad id', () => {
    expect(() => createSubscription({ ...mortgage, name: '  ' })).toThrow(
      'Name must be 1 to 40 characters',
    )
    expect(() => createSubscription({ ...mortgage, id: 'My Mortgage' })).toThrow(
      'Invalid bill id: My Mortgage',
    )
  })
  it('rejects an amount of 0, below 0, with part of a cent, or of a million', () => {
    for (const amount of [0, -100, 12.5, 100_000_000]) {
      expect(() => createSubscription({ ...mortgage, amount })).toThrow(
        'Amount must be more than 0 and less than a million',
      )
    }
  })
  it('accepts weekdays 1 to 7 for a weekly bill', () => {
    const weekly = (weekday: number) =>
      createSubscription({ ...mortgage, billing: { cycle: 'weekly', weekday } })
    expect(weekly(7).billing).toEqual({ cycle: 'weekly', weekday: 7 })
    expect(() => weekly(0)).toThrow('Weekday must be from 1 (Monday) to 7 (Sunday)')
    expect(() => weekly(8)).toThrow('Weekday must be from 1 (Monday) to 7 (Sunday)')
  })
  it('rejects a day of 0 or 32', () => {
    for (const d of [0, 32]) {
      expect(() =>
        createSubscription({ ...mortgage, billing: { cycle: 'monthly', day: d } }),
      ).toThrow('Day must be from 1 to 31')
    }
  })
  it('rejects a yearly day the month never has, but allows 29 February', () => {
    const yearly = (month: number, d: number) =>
      createSubscription({ ...carInsurance, billing: { cycle: 'yearly', month, day: d } })
    expect(() => yearly(4, 31)).toThrow('Day must be from 1 to 30')
    expect(() => yearly(2, 30)).toThrow('Day must be from 1 to 29')
    expect(yearly(2, 29).billing).toEqual({ cycle: 'yearly', month: 2, day: 29 })
    expect(() => yearly(13, 1)).toThrow('Month must be from 1 to 12')
  })
})

describe('nextDueDate', () => {
  const monthly = (d: number) => ({ cycle: 'monthly', day: d }) as const

  it('is today when the bill is due today', () => {
    expect(nextDueDate(monthly(2), day('2026-12-02'))).toBe('2026-12-02')
  })
  it('is later this month, or next month once this month’s day has passed', () => {
    expect(nextDueDate(monthly(15), day('2026-12-02'))).toBe('2026-12-15')
    expect(nextDueDate(monthly(1), day('2026-12-02'))).toBe('2027-01-01')
  })
  it('moves the 31st to the last day of shorter months', () => {
    expect(nextDueDate(monthly(31), day('2026-11-10'))).toBe('2026-11-30')
    expect(nextDueDate(monthly(31), day('2027-02-01'))).toBe('2027-02-28')
    expect(nextDueDate(monthly(31), day('2028-02-01'))).toBe('2028-02-29') // leap year
  })
  it('is due on the shortened day itself, then on the 31st of the next month', () => {
    expect(nextDueDate(monthly(31), day('2026-11-30'))).toBe('2026-11-30')
    expect(nextDueDate(monthly(31), day('2026-12-01'))).toBe('2026-12-31')
  })
  it('finds a yearly bill this year or next year', () => {
    expect(nextDueDate(carInsurance.billing, day('2026-12-02'))).toBe('2027-03-15')
    expect(nextDueDate(carInsurance.billing, day('2027-03-15'))).toBe('2027-03-15')
    expect(nextDueDate(carInsurance.billing, day('2027-01-10'))).toBe('2027-03-15')
  })
  it('finds the next weekday for a weekly bill, today included', () => {
    // 2 December 2026 is a Wednesday
    expect(nextDueDate({ cycle: 'weekly', weekday: 3 }, day('2026-12-02'))).toBe('2026-12-02')
    expect(nextDueDate({ cycle: 'weekly', weekday: 5 }, day('2026-12-02'))).toBe('2026-12-04')
    expect(nextDueDate({ cycle: 'weekly', weekday: 1 }, day('2026-12-02'))).toBe('2026-12-07')
    expect(nextDueDate({ cycle: 'weekly', weekday: 7 }, day('2026-12-27'))).toBe('2026-12-27')
  })
  it('moves 29 February to the 28th outside leap years', () => {
    const leap = { cycle: 'yearly', month: 2, day: 29 } as const
    expect(nextDueDate(leap, day('2026-12-02'))).toBe('2027-02-28')
    expect(nextDueDate(leap, day('2027-12-02'))).toBe('2028-02-29')
  })
})

describe('totals', () => {
  it('counts a yearly bill as a twelfth per month, rounded to the cent', () => {
    // 1200.00 + 600.00 / 12 = 1250.00
    expect(monthlyTotal([mortgage, carInsurance])).toBe(125000)
    // 100.00 / 12 = 8.333… -> 8.33
    expect(monthlyTotal([{ ...carInsurance, amount: 10000 }])).toBe(833)
    expect(monthlyTotal([])).toBe(0)
  })
  it('counts a weekly bill as 52 / 12 payments a month', () => {
    // 30.00 * 52 / 12 = 130.00
    expect(
      monthlyTotal([{ ...mortgage, amount: 3000, billing: { cycle: 'weekly', weekday: 5 } }]),
    ).toBe(13000)
  })
  it('counts a weekly bill once for each of its weekdays in the month', () => {
    // December 2026 starts on a Tuesday: Wednesdays are the 2, 9, 16, 23 and 30th
    const cleaner = (weekday: number) =>
      ({ ...mortgage, amount: 3000, billing: { cycle: 'weekly', weekday } }) as const
    expect(paidInMonth([cleaner(3)], day('2026-12-15'))).toBe(15000) // 5 Wednesdays
    expect(paidInMonth([cleaner(1)], day('2026-12-15'))).toBe(12000) // 4 Mondays
    expect(paidInMonth([cleaner(7)], day('2027-02-01'))).toBe(12000) // February: 4 Sundays
  })
  it('counts yearly bills only in their own month for what a month costs', () => {
    expect(paidInMonth([mortgage, carInsurance], day('2026-12-02'))).toBe(120000)
    expect(paidInMonth([mortgage, carInsurance], day('2027-03-01'))).toBe(180000)
  })
})

describe('dueWithin', () => {
  const netflix: Subscription = {
    ...mortgage,
    id: 'netflix',
    name: 'Netflix',
    amount: 1399,
    billing: { cycle: 'monthly', day: 5 },
  }

  it('lists the bills due within the next days, soonest first', () => {
    const due = dueWithin([mortgage, netflix, carInsurance], day('2026-12-02'), 3)
    expect(due).toEqual([{ subscription: netflix, dueOn: '2026-12-05', inDays: 3 }])
  })
  it('includes a bill due today', () => {
    const due = dueWithin([mortgage], day('2027-01-01'), 3)
    expect(due.map((b) => b.inDays)).toEqual([0])
  })
  it('lists every bill when looking a year ahead', () => {
    const due = dueWithin([carInsurance, mortgage, netflix], day('2026-12-02'), 366)
    expect(due.map((b) => b.subscription.id)).toEqual(['netflix', 'mortgage', 'car-insurance'])
  })
})
