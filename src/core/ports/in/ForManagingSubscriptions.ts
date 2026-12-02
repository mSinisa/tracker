import type { Day } from '../../domain/day'
import type { Billing, Subscription } from '../../domain/subscription'

export interface NewSubscription {
  name: string
  amount: number // in cents
  color: string
  billing: Billing
}

export interface UpcomingBill {
  subscription: Subscription
  dueOn: Day
  inDays: number // 0 is today
}

/** What the Bills screen shows. Amounts are in cents. */
export interface BillsSummary {
  monthlyTotal: number // average per month, yearly bills counted as a twelfth
  paidThisMonth: number // what this calendar month actually costs
  bills: UpcomingBill[] // every bill, soonest first
}

/** What the app offers for the household's bills. Called by the Bills screen. */
export interface ForManagingSubscriptions {
  getSummary(): Promise<BillsSummary>
  addSubscription(input: NewSubscription): Promise<Subscription>
  /** Changes anything but the id, e.g. a new amount after a price rise. */
  editSubscription(subscription: Subscription): Promise<Subscription>
  deleteSubscription(subscriptionId: string): Promise<void>
}
