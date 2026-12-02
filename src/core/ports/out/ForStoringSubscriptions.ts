import type { Subscription } from '../../domain/subscription'

/** What the core needs from wherever the household's bills are kept. */
export interface ForStoringSubscriptions {
  list(): Promise<Subscription[]>
  get(id: string): Promise<Subscription | null>
  save(subscription: Subscription): Promise<void> // create or update
  remove(id: string): Promise<void>
}
