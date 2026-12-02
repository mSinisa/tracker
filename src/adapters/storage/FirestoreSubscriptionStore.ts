import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  type DocumentData,
  type Firestore,
} from 'firebase/firestore'
import type { Subscription } from '@/core/domain/subscription'
import type { ForStoringSubscriptions } from '@/core/ports/out'

/** Turns a stored document back into the core's Subscription. Storage-only fields are dropped. */
function toSubscription(id: string, data: DocumentData): Subscription {
  return { id, name: data.name, amount: data.amount, color: data.color, billing: data.billing }
}

/**
 * Keeps bills in Firestore under households/{householdId}/subscriptions/{id}.
 * Not under users/{uid}: everyone in the household sees and edits the same bills.
 */
export class FirestoreSubscriptionStore implements ForStoringSubscriptions {
  constructor(
    private readonly db: Firestore,
    private readonly householdId: string,
  ) {}

  async list(): Promise<Subscription[]> {
    const snapshot = await getDocs(this.collection())
    return snapshot.docs.map((d) => toSubscription(d.id, d.data()))
  }

  async get(id: string): Promise<Subscription | null> {
    const snapshot = await getDoc(this.ref(id))
    return snapshot.exists() ? toSubscription(snapshot.id, snapshot.data()) : null
  }

  async save(subscription: Subscription): Promise<void> {
    // createdAt is a storage detail the core doesn't know about: keep it on edits, set it on create.
    const existing = await getDoc(this.ref(subscription.id))
    await setDoc(this.ref(subscription.id), {
      name: subscription.name,
      amount: subscription.amount,
      color: subscription.color,
      billing: subscription.billing,
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
    })
  }

  async remove(id: string): Promise<void> {
    await deleteDoc(this.ref(id))
  }

  private collection() {
    return collection(this.db, 'households', this.householdId, 'subscriptions')
  }

  private ref(id: string) {
    return doc(this.db, 'households', this.householdId, 'subscriptions', id)
  }
}
