import { freeId } from '../domain/id'
import {
  createSubscription,
  dueWithin,
  monthlyTotal,
  paidInMonth,
  type Subscription,
} from '../domain/subscription'
import type { BillsSummary, ForManagingSubscriptions, NewSubscription } from '../ports/in'
import type { ForGettingToday, ForStoringSubscriptions } from '../ports/out'

/** Implements the use cases behind the Bills screen. */
export class SubscriptionService implements ForManagingSubscriptions {
  constructor(
    private readonly subscriptions: ForStoringSubscriptions,
    private readonly clock: ForGettingToday,
  ) {}

  async getSummary(): Promise<BillsSummary> {
    const all = await this.subscriptions.list()
    const today = this.clock.today()
    return {
      monthlyTotal: monthlyTotal(all),
      paidThisMonth: paidInMonth(all, today),
      bills: dueWithin(all, today, 366), // a yearly bill is never more than a year away
    }
  }

  async addSubscription(input: NewSubscription): Promise<Subscription> {
    const taken = new Set((await this.subscriptions.list()).map((s) => s.id))
    const subscription = createSubscription({ id: freeId(input.name, taken), ...input })
    await this.subscriptions.save(subscription)
    return subscription
  }

  async editSubscription(subscription: Subscription): Promise<Subscription> {
    if (!(await this.subscriptions.get(subscription.id))) {
      throw new Error(`Unknown bill: ${subscription.id}`)
    }
    const valid = createSubscription(subscription)
    await this.subscriptions.save(valid)
    return valid
  }

  deleteSubscription(subscriptionId: string): Promise<void> {
    return this.subscriptions.remove(subscriptionId)
  }
}
