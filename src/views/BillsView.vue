<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import type { Subscription } from '@/core/domain/subscription'
import type { BillsSummary, NewSubscription } from '@/core/ports/in'
import BottomSheet from '@/components/BottomSheet.vue'
import { useSession } from '@/session'
import BillForm from './bills/BillForm.vue'
import { billingText, dueText, formatMoney, MONTHS } from './bills/present'
import { colourHex } from './settings/present'

const { services } = useSession()

const summary = shallowRef<BillsSummary | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const editing = ref<Subscription | null>(null) // the bill whose form is open
const adding = ref(false) // the "new bill" form is open
const saving = ref(false)
const deleting = ref(false)
const formError = ref<string | null>(null)
const saved = ref(false)

const thisMonth = MONTHS[new Date().getMonth()]

async function load() {
  if (!services.value) return
  try {
    summary.value = await services.value.subscriptions.getSummary()
    error.value = null
  } catch {
    error.value = 'Couldn’t load your bills. Check your connection and try again.'
  } finally {
    loading.value = false
  }
}

const BLANK: NewSubscription = {
  name: '',
  amount: 0,
  color: 'blue',
  billing: { cycle: 'monthly', day: 1 },
}

const bills = computed(() => summary.value?.bills ?? [])

function edit(subscription: Subscription) {
  formError.value = null
  editing.value = subscription
}

function startAdding() {
  formError.value = null
  adding.value = true
}

function closeForm() {
  editing.value = null
  adding.value = false
}

function done() {
  closeForm()
  saved.value = true
  setTimeout(() => (saved.value = false), 2000)
}

/** Adding or editing changes the totals and the order, so the summary is loaded again. */
async function save(value: NewSubscription) {
  if (!services.value) return
  saving.value = true
  formError.value = null
  try {
    if (adding.value) await services.value.subscriptions.addSubscription(value)
    else if (editing.value) {
      await services.value.subscriptions.editSubscription({ ...editing.value, ...value })
    }
    await load()
    done()
  } catch (e) {
    // The domain's own messages, e.g. "Name must be 1 to 40 characters".
    formError.value = e instanceof Error ? e.message : 'That didn’t save. Please try again.'
  } finally {
    saving.value = false
  }
}

async function remove() {
  if (!services.value || !editing.value) return
  deleting.value = true
  formError.value = null
  try {
    await services.value.subscriptions.deleteSubscription(editing.value.id)
    await load()
    closeForm()
  } catch {
    formError.value = 'That didn’t delete. Please try again.'
  } finally {
    deleting.value = false
  }
}

onMounted(load)
</script>

<template>
  <main class="bills">
    <h1>Bills</h1>

    <p v-if="loading" class="muted">Loading…</p>
    <p v-else-if="error" class="error" role="alert">
      {{ error }} <button type="button" class="link" @click="load">Retry</button>
    </p>

    <template v-else-if="summary">
      <section class="total" aria-label="Total">
        <p class="amount">{{ formatMoney(summary.monthlyTotal) }}</p>
        <p class="muted">a month on average</p>
        <p class="this-month">
          {{ formatMoney(summary.paidThisMonth) }} goes out in {{ thisMonth }}
        </p>
      </section>

      <section>
        <h2>Upcoming</h2>
        <p v-if="!bills.length" class="muted empty">
          Add your mortgage, insurance and subscriptions to see what leaves your account each month.
        </p>
        <ul class="list">
          <li v-for="bill in bills" :key="bill.subscription.id">
            <button type="button" class="row" @click="edit(bill.subscription)">
              <span class="dot" :style="{ background: colourHex(bill.subscription.color) }"></span>
              <span class="what">
                <span class="name">{{ bill.subscription.name }}</span>
                <span class="sub">{{ billingText(bill.subscription.billing) }}</span>
              </span>
              <span class="when">
                <span class="price">{{ formatMoney(bill.subscription.amount) }}</span>
                <span class="sub" :class="{ soon: bill.inDays <= 3 }">
                  {{ dueText(bill.inDays, bill.dueOn) }}
                </span>
              </span>
            </button>
          </li>
          <li>
            <button type="button" class="row add" @click="startAdding">
              <span class="plus" aria-hidden="true">＋</span>
              <span class="name">Add bill</span>
            </button>
          </li>
        </ul>
        <p class="saved" :class="{ visible: saved }" aria-live="polite">
          {{ saved ? 'Saved' : '' }}
        </p>
      </section>
    </template>

    <BottomSheet v-if="editing" label="Edit bill" @close="closeForm">
      <BillForm
        title="Edit bill"
        :initial="editing"
        :saving="saving"
        :error="formError"
        deletable
        :deleting="deleting"
        @save="save"
        @cancel="closeForm"
        @delete="remove"
      />
    </BottomSheet>

    <BottomSheet v-if="adding" label="New bill" @close="closeForm">
      <BillForm
        title="New bill"
        :initial="BLANK"
        :saving="saving"
        :error="formError"
        @save="save"
        @cancel="closeForm"
      />
    </BottomSheet>
  </main>
</template>

<style scoped>
.bills {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding: 2rem 0.5rem;
}

h1 {
  font-size: 1.5rem;
  font-weight: 600;
  text-align: center;
}

h2 {
  margin-bottom: 0.5rem;
  font-size: 0.85rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  opacity: 0.6;
}

.total {
  padding: 1.25rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 14px;
  text-align: center;
}

.amount {
  font-size: 2.2rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.this-month {
  margin-top: 0.75rem;
  font-weight: 600;
}

.empty {
  margin-bottom: 0.75rem;
}

.list {
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 14px;
  list-style: none;
  overflow: hidden;
}

.list li + li {
  border-top: 1px solid var(--color-border);
}

.row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  min-height: 60px;
  padding: 0.5rem 1rem;
  border: none;
  background: none;
  color: var(--color-text);
  font-size: 1rem;
  text-align: left;
  cursor: pointer;
}

.add {
  color: #2f6fdb;
}

.plus {
  width: 14px;
  text-align: center;
}

.dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  flex-shrink: 0;
}

.what,
.when {
  display: flex;
  flex-direction: column;
}

.what {
  flex: 1;
  min-width: 0;
}

.when {
  align-items: flex-end;
}

.name {
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.price {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.sub,
.muted {
  opacity: 0.6;
}

.sub {
  font-size: 0.85rem;
}

.sub.soon {
  color: #c0392b;
  font-weight: 600;
  opacity: 1;
}

.error {
  color: #c0392b;
}

.link {
  padding: 0;
  border: none;
  background: none;
  color: #2f6fdb;
  font-size: inherit;
  text-decoration: underline;
  cursor: pointer;
}

.saved {
  min-height: 1.5rem;
  text-align: center;
  opacity: 0;
  transition: opacity 0.2s;
}

.saved.visible {
  opacity: 1;
}
</style>
