import { describe, it, expect } from 'vitest'
import { parseDay } from '@/core/domain/day'
import {
  amountText,
  billingText,
  dueText,
  formatMoney,
  maxDayOf,
  ordinal,
  parseAmount,
} from '../present'

describe('formatMoney', () => {
  it('leaves out the cents of whole amounts', () => {
    expect(formatMoney(120000)).toBe('€1,200')
    expect(formatMoney(1399)).toBe('€13.99')
    expect(formatMoney(1350)).toBe('€13.50')
    expect(formatMoney(0)).toBe('€0')
  })
})

describe('parseAmount', () => {
  it('reads amounts with a dot, a comma or no cents', () => {
    expect(parseAmount('12.99')).toBe(1299)
    expect(parseAmount('12,99')).toBe(1299)
    expect(parseAmount(' 1200 ')).toBe(120000)
    expect(parseAmount('13.5')).toBe(1350)
  })
  it('refuses anything else', () => {
    for (const text of ['', 'abc', '12.999', '-5', '1,200.00', '€12']) {
      expect(parseAmount(text)).toBeNull()
    }
  })
  it('reads back what amountText writes', () => {
    for (const cents of [1299, 120000, 1350, 1]) {
      expect(parseAmount(amountText(cents))).toBe(cents)
    }
  })
})

describe('billingText', () => {
  it('describes each cycle', () => {
    expect(billingText({ cycle: 'weekly', weekday: 5 })).toBe('Every Friday')
    expect(billingText({ cycle: 'monthly', day: 1 })).toBe('Monthly on the 1st')
    expect(billingText({ cycle: 'monthly', day: 22 })).toBe('Monthly on the 22nd')
    expect(billingText({ cycle: 'yearly', month: 3, day: 15 })).toBe('Yearly on 15 March')
  })
})

describe('ordinal', () => {
  it('uses th for the teens', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 23, 31].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '23rd',
      '31st',
    ])
  })
})

describe('dueText', () => {
  const on = parseDay('2027-01-04')
  it('says today, tomorrow or in a few days, then the date', () => {
    expect(dueText(0, on)).toBe('Today')
    expect(dueText(1, on)).toBe('Tomorrow')
    expect(dueText(3, on)).toBe('In 3 days')
    expect(dueText(7, on)).toBe('4 Jan')
  })
})

describe('maxDayOf', () => {
  it('allows 29 February', () => {
    expect(maxDayOf(2)).toBe(29)
    expect(maxDayOf(4)).toBe(30)
    expect(maxDayOf(12)).toBe(31)
  })
})
