import { describe, it, expect } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { FixedClock } from '@/adapters/clock/FixedClock'
import { InMemoryCategoryStore } from '@/adapters/storage/InMemoryCategoryStore'
import { InMemoryEntryStore } from '@/adapters/storage/InMemoryEntryStore'
import { InMemorySubscriptionStore } from '@/adapters/storage/InMemorySubscriptionStore'
import type { Services } from '@/compositionRoot'
import { parseDay } from '@/core/domain/day'
import type { ForSigningIn, User } from '@/core/ports/out'
import { BackupService } from '@/core/services/BackupService'
import { CategoryService } from '@/core/services/CategoryService'
import { office } from '@/core/services/__tests__/fixtures'
import { CheckInService } from '@/core/services/CheckInService'
import { ProgressService } from '@/core/services/ProgressService'
import { SubscriptionService } from '@/core/services/SubscriptionService'
import { createSession, provideSession } from '@/session'
import TodayView from '../TodayView.vue'

/** Already signed in, so the screen gets its services straight away. */
const signedIn: ForSigningIn = {
  currentUser: () => ({ uid: 'me', name: 'Me' }),
  signIn: async () => ({ uid: 'me', name: 'Me' }),
  signOut: async () => {},
  onChange: (listener: (user: User | null) => void) => {
    listener({ uid: 'me', name: 'Me' })
    return () => {}
  },
}

/** The real services on in-memory adapters, with "today" frozen on 29 October 2026. */
function inMemory(): Services {
  const categories = new InMemoryCategoryStore([office])
  const entries = new InMemoryEntryStore(
    ['2026-10-02', '2026-10-07', '2026-10-13', '2026-10-16', '2026-10-22'].map((d) => ({
      categoryId: 'office-days',
      date: parseDay(d),
      source: 'button' as const,
    })),
  )
  const clock = new FixedClock(parseDay('2026-10-29'))
  return {
    checkIn: new CheckInService(categories, entries, clock),
    progress: new ProgressService(categories, entries, clock),
    categories: new CategoryService(categories, entries),
    backup: new BackupService(categories, entries, clock),
    subscriptions: new SubscriptionService(new InMemorySubscriptionStore(), clock),
  }
}

async function mountToday(makeServices: (uid: string) => Services = inMemory) {
  const session = createSession(signedIn, makeServices)
  await flushPromises()
  const wrapper = mount(TodayView, {
    global: {
      plugins: [{ install: (app) => provideSession(app, session) }],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
  await flushPromises()
  return wrapper
}

describe('TodayView', () => {
  it('shows the Office days card with this month’s progress', async () => {
    const wrapper = await mountToday()
    expect(wrapper.text()).toContain('Office days')
    expect(wrapper.text()).toContain('5 of 8')
    expect(wrapper.text()).toContain('3 left this month')
    expect(wrapper.find('.check-in').exists()).toBe(true)
  })

  it('checks in with one tap and shows the confirmation', async () => {
    const wrapper = await mountToday()
    await wrapper.get('.check-in').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Checked in ✓')
    expect(wrapper.text()).toContain('6 of 8')
    expect(wrapper.text()).toContain('2 left this month')
    expect(wrapper.text()).toContain('Saved')
  })

  it('undoes today’s check-in', async () => {
    const wrapper = await mountToday()
    await wrapper.get('.check-in').trigger('click')
    await flushPromises()
    await wrapper.get('.undo').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('5 of 8')
    expect(wrapper.find('.check-in').exists()).toBe(true)
  })

  it('shows Checked in straight away, with a loader until it is saved', async () => {
    const wrapper = await mountToday()
    await wrapper.get('.check-in').trigger('click')
    // Before the save has finished:
    expect(wrapper.text()).toContain('Checked in ✓')
    expect(wrapper.text()).toContain('6 of 8')
    expect(wrapper.text()).toContain('Saving…')
    await flushPromises()
    expect(wrapper.text()).not.toContain('Saving…')
    expect(wrapper.text()).toContain('2 left this month')
  })

  it('puts the card back and explains when saving fails', async () => {
    const failing = (uid: string) => {
      const services = inMemory()
      void uid
      services.checkIn.checkInToday = async () => {
        throw new Error('offline')
      }
      return services
    }
    const wrapper = await mountToday(failing)
    await wrapper.get('.check-in').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('5 of 8')
    expect(wrapper.find('.check-in').exists()).toBe(true)
    expect(wrapper.text()).toContain('That didn’t save. Please try again.')
  })

  it('points a new user to Settings when there is nothing to track yet', async () => {
    const empty = (): Services => {
      const categories = new InMemoryCategoryStore()
      const entries = new InMemoryEntryStore()
      const clock = new FixedClock(parseDay('2026-10-29'))
      return {
        checkIn: new CheckInService(categories, entries, clock),
        progress: new ProgressService(categories, entries, clock),
        categories: new CategoryService(categories, entries),
        backup: new BackupService(categories, entries, clock),
        subscriptions: new SubscriptionService(new InMemorySubscriptionStore(), clock),
      }
    }
    const wrapper = await mountToday(empty)
    expect(wrapper.text()).toContain('Nothing to track yet.')
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toBe('/settings')
  })
})
