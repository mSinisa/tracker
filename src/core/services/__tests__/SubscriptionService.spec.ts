import { describe, it, expect } from 'vitest'
import { FixedClock } from '@/adapters/clock/FixedClock'
import { InMemorySubscriptionStore } from '@/adapters/storage/InMemorySubscriptionStore'
import { parseDay } from '@/core/domain/day'
import type { Subscription } from '@/core/domain/subscription'
import { SubscriptionService } from '../SubscriptionService'
import { carInsurance, mortgage } from './fixtures'

/** The service on a fresh in-memory store, with "today" frozen on Wednesday 2 December 2026. */
function make(initial: Subscription[] = []) {
  const subscriptions = new InMemorySubscriptionStore(initial)
  const service = new SubscriptionService(subscriptions, new FixedClock(parseDay('2026-12-02')))
  return { subscriptions, service }
}

describe('SubscriptionService.getSummary', () => {
  it('gives the monthly total, this month’s cost and every bill, soonest first', async () => {
    const { service } = make([carInsurance, mortgage])
    expect(await service.getSummary()).toEqual({
      monthlyTotal: 125000,
      paidThisMonth: 120000,
      bills: [
        { subscription: mortgage, dueOn: '2027-01-01', inDays: 30 },
        { subscription: carInsurance, dueOn: '2027-03-15', inDays: 103 },
      ],
    })
  })

  it('is all zeros without bills', async () => {
    const { service } = make()
    expect(await service.getSummary()).toEqual({ monthlyTotal: 0, paidThisMonth: 0, bills: [] })
  })
})

describe('SubscriptionService.addSubscription', () => {
  it('makes the id from the name, with -2 when it is taken', async () => {
    const { service } = make([mortgage])
    const input = { name: 'Mortgage', amount: 5000, color: 'red', billing: mortgage.billing }
    expect((await service.addSubscription(input)).id).toBe('mortgage-2')
  })

  it('refuses an invalid amount and saves nothing', async () => {
    const { service, subscriptions } = make()
    await expect(
      service.addSubscription({
        name: 'Gym',
        amount: 0,
        color: 'green',
        billing: mortgage.billing,
      }),
    ).rejects.toThrow('Amount must be more than 0 and less than a million')
    expect(await subscriptions.list()).toEqual([])
  })
})

describe('SubscriptionService.editSubscription', () => {
  it('changes the amount and keeps the id', async () => {
    const { service, subscriptions } = make([mortgage])
    await service.editSubscription({ ...mortgage, amount: 125000 })
    expect(await subscriptions.get('mortgage')).toEqual({ ...mortgage, amount: 125000 })
  })

  it('refuses an unknown bill', async () => {
    const { service } = make()
    await expect(service.editSubscription(mortgage)).rejects.toThrow('Unknown bill: mortgage')
  })
})

describe('SubscriptionService.deleteSubscription', () => {
  it('removes only that bill', async () => {
    const { service, subscriptions } = make([mortgage, carInsurance])
    await service.deleteSubscription('mortgage')
    expect(await subscriptions.list()).toEqual([carInsurance])
  })
})
