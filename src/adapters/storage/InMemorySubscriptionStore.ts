import type { Subscription } from '@/core/domain/subscription'
import type { ForStoringSubscriptions } from '@/core/ports/out'

/** Keeps bills in memory. Used by tests, and handy while building screens. */
export class InMemorySubscriptionStore implements ForStoringSubscriptions {
  private readonly items = new Map<string, Subscription>()

  constructor(initial: Subscription[] = []) {
    initial.forEach((s) => this.items.set(s.id, structuredClone(s)))
  }

  async list(): Promise<Subscription[]> {
    return [...this.items.values()].map((s) => structuredClone(s))
  }

  async get(id: string): Promise<Subscription | null> {
    const found = this.items.get(id)
    return found ? structuredClone(found) : null
  }

  async save(subscription: Subscription): Promise<void> {
    this.items.set(subscription.id, structuredClone(subscription))
  }

  async remove(id: string): Promise<void> {
    this.items.delete(id)
  }
}
