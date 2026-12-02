import { describe, it, expect } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { FixedClock } from '@/adapters/clock/FixedClock'
import { InMemoryCategoryStore } from '@/adapters/storage/InMemoryCategoryStore'
import { InMemoryEntryStore } from '@/adapters/storage/InMemoryEntryStore'
import { InMemorySubscriptionStore } from '@/adapters/storage/InMemorySubscriptionStore'
import type { Services } from '@/compositionRoot'
import { parseDay } from '@/core/domain/day'
import type { Subscription } from '@/core/domain/subscription'
import type { ForSigningIn, User } from '@/core/ports/out'
import { BackupService } from '@/core/services/BackupService'
import { CategoryService } from '@/core/services/CategoryService'
import { carInsurance, mortgage } from '@/core/services/__tests__/fixtures'
import { CheckInService } from '@/core/services/CheckInService'
import { ProgressService } from '@/core/services/ProgressService'
import { SubscriptionService } from '@/core/services/SubscriptionService'
import { createSession, provideSession } from '@/session'
import BillsView from '../BillsView.vue'

const signedIn: ForSigningIn = {
  currentUser: () => ({ uid: 'me', name: 'Me' }),
  signIn: async () => ({ uid: 'me', name: 'Me' }),
  signOut: async () => {},
  onChange: (listener: (user: User | null) => void) => {
    listener({ uid: 'me', name: 'Me' })
    return () => {}
  },
}

/** In-memory services with "today" on Wednesday 2 December 2026. */
function inMemory(bills: Subscription[]): () => Services {
  return () => {
    const categories = new InMemoryCategoryStore()
    const entries = new InMemoryEntryStore()
    const clock = new FixedClock(parseDay('2026-12-02'))
    return {
      checkIn: new CheckInService(categories, entries, clock),
      progress: new ProgressService(categories, entries, clock),
      categories: new CategoryService(categories, entries),
      backup: new BackupService(categories, entries, clock),
      subscriptions: new SubscriptionService(new InMemorySubscriptionStore(bills), clock),
    }
  }
}

async function mountBills(bills: Subscription[] = [mortgage, carInsurance]) {
  const session = createSession(signedIn, inMemory(bills))
  await flushPromises()
  const wrapper = mount(BillsView, {
    global: { plugins: [{ install: (app) => provideSession(app, session) }] },
  })
  await flushPromises()
  return wrapper
}

type Wrapper = Awaited<ReturnType<typeof mountBills>>
const rows = (w: Wrapper) => w.findAll('.row:not(.add)').map((r) => r.text())
const segment = (w: Wrapper, label: string) =>
  w.findAll('.segment').find((b) => b.text() === label)!

async function submit(w: Wrapper) {
  await w.get('form').trigger('submit')
  await flushPromises()
}

describe('BillsView', () => {
  it('shows the monthly average and what goes out this month', async () => {
    const wrapper = await mountBills()
    // 1,200 + 600 / 12
    expect(wrapper.get('.amount').text()).toBe('€1,250')
    expect(wrapper.get('.this-month').text()).toContain('€1,200 goes out in')
  })

  it('lists the bills soonest first with when they are paid', async () => {
    const wrapper = await mountBills()
    expect(rows(wrapper)).toHaveLength(2)
    expect(rows(wrapper)[0]).toContain('Mortgage')
    expect(rows(wrapper)[0]).toContain('Monthly on the 1st')
    expect(rows(wrapper)[0]).toContain('1 Jan')
    expect(rows(wrapper)[1]).toContain('Car insurance')
    expect(rows(wrapper)[1]).toContain('Yearly on 15 March')
  })

  it('explains what to add when there are no bills', async () => {
    const wrapper = await mountBills([])
    expect(wrapper.get('.amount').text()).toBe('€0')
    expect(wrapper.text()).toContain('Add your mortgage, insurance and subscriptions')
  })

  it('adds a weekly bill and updates the total', async () => {
    const wrapper = await mountBills([])
    await wrapper.get('.row.add').trigger('click')
    await wrapper.get('input').setValue('Cleaner')
    await wrapper.get('input[name="amount"]').setValue('30')
    await segment(wrapper, 'Weekly').trigger('click')
    await wrapper.get('select[aria-label="Weekday"]').setValue('5')
    await submit(wrapper)
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(rows(wrapper)[0]).toContain('Cleaner')
    expect(rows(wrapper)[0]).toContain('Every Friday')
    expect(rows(wrapper)[0]).toContain('In 2 days') // Friday 4 December
    expect(wrapper.get('.amount').text()).toBe('€130') // 30 * 52 / 12
    expect(wrapper.text()).toContain('Saved')
  })

  it('adds a yearly bill on a chosen month and day', async () => {
    const wrapper = await mountBills([])
    await wrapper.get('.row.add').trigger('click')
    await wrapper.get('input').setValue('Domain name')
    await wrapper.get('input[name="amount"]').setValue('12,50')
    await segment(wrapper, 'Yearly').trigger('click')
    await wrapper.get('select[aria-label="Month"]').setValue('2')
    await wrapper.get('select[aria-label="Day"]').setValue('29')
    await submit(wrapper)
    expect(rows(wrapper)[0]).toContain('Yearly on 29 February')
    expect(rows(wrapper)[0]).toContain('€12.50')
  })

  it('moves the day back when the month is shorter', async () => {
    const wrapper = await mountBills([])
    await wrapper.get('.row.add').trigger('click')
    await segment(wrapper, 'Yearly').trigger('click')
    await wrapper.get('select[aria-label="Day"]').setValue('31') // 31 January
    await wrapper.get('select[aria-label="Month"]').setValue('4')
    expect((wrapper.get('select[aria-label="Day"]').element as HTMLSelectElement).value).toBe('30')
  })

  it('changes the amount of a bill', async () => {
    const wrapper = await mountBills()
    await wrapper.get('.row').trigger('click')
    const amount = wrapper.get('input[name="amount"]')
    expect((amount.element as HTMLInputElement).value).toBe('1200')
    await amount.setValue('1250.75')
    await submit(wrapper)
    expect(rows(wrapper)[0]).toContain('€1,250.75')
    expect(wrapper.get('.amount').text()).toBe('€1,300.75')
  })

  it('refuses an amount that isn’t money and keeps the form open', async () => {
    const wrapper = await mountBills()
    await wrapper.get('.row').trigger('click')
    await wrapper.get('input[name="amount"]').setValue('lots')
    await submit(wrapper)
    expect(wrapper.get('[role="alert"]').text()).toBe('Enter an amount like 12.99')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
  })

  it('shows the domain’s message for an amount of 0', async () => {
    const wrapper = await mountBills()
    await wrapper.get('.row').trigger('click')
    await wrapper.get('input[name="amount"]').setValue('0')
    await submit(wrapper)
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Amount must be more than 0 and less than a million',
    )
  })

  it('deletes a bill after asking first', async () => {
    const wrapper = await mountBills()
    await wrapper.get('.row').trigger('click')
    await wrapper.get('.delete-start').trigger('click')
    expect(wrapper.text()).toContain('Delete Mortgage?')
    await wrapper.get('.delete').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(rows(wrapper)).toHaveLength(1)
    expect(wrapper.get('.amount').text()).toBe('€50')
  })

  it('does not offer delete when adding', async () => {
    const wrapper = await mountBills()
    await wrapper.get('.row.add').trigger('click')
    expect(wrapper.find('.delete-start').exists()).toBe(false)
  })
})
