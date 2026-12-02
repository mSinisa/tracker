<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import type { Billing } from '@/core/domain/subscription'
import type { NewSubscription } from '@/core/ports/in'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import { COLOURS } from '../settings/present'
import { amountText, MONTHS, maxDayOf, parseAmount, WEEKDAYS } from './present'

const props = defineProps<{
  title: string
  initial: NewSubscription
  saving: boolean
  error: string | null
  deletable?: boolean // shows "Delete bill", when editing
  deleting?: boolean
}>()
const emit = defineEmits<{ save: [value: NewSubscription]; cancel: []; delete: [] }>()

type Cycle = Billing['cycle']

// A local copy, so nothing changes until Save is pressed. Every cycle's fields are kept, so
// switching between Weekly, Monthly and Yearly doesn't lose what was picked.
const b = props.initial.billing
const form = reactive({
  name: props.initial.name,
  amount: props.initial.amount ? amountText(props.initial.amount) : '',
  color: props.initial.color,
  cycle: b.cycle as Cycle,
  weekday: b.cycle === 'weekly' ? b.weekday : 1,
  day: b.cycle === 'weekly' ? 1 : b.day,
  month: b.cycle === 'yearly' ? b.month : 1,
})

const CYCLES: { cycle: Cycle; label: string }[] = [
  { cycle: 'weekly', label: 'Weekly' },
  { cycle: 'monthly', label: 'Monthly' },
  { cycle: 'yearly', label: 'Yearly' },
]

const days = computed(() => {
  const max = form.cycle === 'yearly' ? maxDayOf(form.month) : 31
  return Array.from({ length: max }, (_, i) => i + 1)
})

function setMonth(month: number) {
  form.month = month
  form.day = Math.min(form.day, maxDayOf(month)) // 31 March -> 30 April
}

/** The amount field is checked here: the domain only ever sees whole cents. */
const amountError = ref<string | null>(null)

/** Deleting can't be undone, so it takes a second tap. */
const confirmingDelete = ref(false)

function save() {
  const amount = parseAmount(form.amount)
  if (amount === null) {
    amountError.value = 'Enter an amount like 12.99'
    return
  }
  amountError.value = null
  const billing: Billing =
    form.cycle === 'weekly'
      ? { cycle: 'weekly', weekday: form.weekday }
      : form.cycle === 'monthly'
        ? { cycle: 'monthly', day: form.day }
        : { cycle: 'yearly', month: form.month, day: form.day }
  emit('save', { name: form.name, amount, color: form.color, billing })
}
</script>

<template>
  <form class="form" @submit.prevent="save">
    <h2>{{ title }}</h2>

    <label class="field">
      <span>Name</span>
      <input
        v-model="form.name"
        type="text"
        maxlength="40"
        required
        autocomplete="off"
        placeholder="e.g. Mortgage"
      />
    </label>

    <label class="field">
      <span>Amount (€)</span>
      <input
        v-model="form.amount"
        name="amount"
        type="text"
        inputmode="decimal"
        required
        autocomplete="off"
        placeholder="12.99"
      />
    </label>

    <fieldset class="field">
      <legend>Paid</legend>
      <div class="segments" role="radiogroup">
        <button
          v-for="c in CYCLES"
          :key="c.cycle"
          type="button"
          role="radio"
          class="segment"
          :aria-checked="form.cycle === c.cycle"
          @click="form.cycle = c.cycle"
        >
          {{ c.label }}
        </button>
      </div>
      <div class="when">
        <select v-if="form.cycle === 'weekly'" v-model.number="form.weekday" aria-label="Weekday">
          <option v-for="(name, i) in WEEKDAYS" :key="name" :value="i + 1">Every {{ name }}</option>
        </select>
        <template v-else>
          <select v-model.number="form.day" aria-label="Day">
            <option v-for="d in days" :key="d" :value="d">{{ d }}</option>
          </select>
          <span v-if="form.cycle === 'monthly'" class="unit">of every month</span>
          <select
            v-else
            :value="form.month"
            aria-label="Month"
            @change="setMonth(Number(($event.target as HTMLSelectElement).value))"
          >
            <option v-for="(name, i) in MONTHS" :key="name" :value="i + 1">{{ name }}</option>
          </select>
        </template>
      </div>
      <p v-if="form.cycle !== 'weekly' && form.day > 28" class="hint">
        In shorter months it’s paid on the last day.
      </p>
    </fieldset>

    <fieldset class="field">
      <legend>Colour</legend>
      <div class="swatches">
        <button
          v-for="c in COLOURS"
          :key="c.name"
          type="button"
          class="swatch"
          :class="{ chosen: form.color === c.name }"
          :style="{ background: c.hex }"
          :aria-label="c.label"
          :aria-pressed="form.color === c.name"
          @click="form.color = c.name"
        ></button>
      </div>
    </fieldset>

    <p v-if="amountError ?? error" class="error" role="alert">{{ amountError ?? error }}</p>

    <div class="actions">
      <button type="button" class="cancel" @click="emit('cancel')">Cancel</button>
      <button type="submit" class="save" :disabled="saving">
        <template v-if="saving"><LoadingSpinner /> Saving…</template>
        <template v-else>Save</template>
      </button>
    </div>

    <div v-if="deletable" class="danger">
      <button
        v-if="!confirmingDelete"
        type="button"
        class="delete-start"
        @click="confirmingDelete = true"
      >
        Delete bill
      </button>
      <template v-else>
        <p>Delete {{ initial.name }}? This can’t be undone.</p>
        <div class="actions">
          <button type="button" class="cancel" @click="confirmingDelete = false">Keep</button>
          <button type="button" class="delete" :disabled="deleting" @click="emit('delete')">
            <template v-if="deleting"><LoadingSpinner /> Deleting…</template>
            <template v-else>Delete</template>
          </button>
        </div>
      </template>
    </div>
  </form>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

h2 {
  font-size: 1.1rem;
  font-weight: 600;
  text-align: center;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin: 0;
  padding: 0;
  border: none;
}

.field > span,
legend {
  font-size: 0.85rem;
  opacity: 0.7;
}

input,
select {
  min-height: 44px;
  padding: 0 0.75rem;
  border: 1px solid var(--color-border-hover);
  border-radius: 10px;
  background: var(--color-background);
  color: var(--color-text);
  font-size: 1rem; /* 16px or more stops iPhone from zooming in on the field */
}

.segments {
  display: flex;
  border: 1px solid var(--color-border-hover);
  border-radius: 10px;
  overflow: hidden;
}

.segment {
  flex: 1;
  min-height: 40px;
  border: none;
  background: none;
  color: var(--color-text);
  font-size: 0.95rem;
  cursor: pointer;
}

.segment[aria-checked='true'] {
  background: #2f6fdb;
  color: #fff;
  font-weight: 600;
}

.when {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: 0.25rem;
}

.when select:last-child {
  flex: 1;
}

.unit,
.hint {
  opacity: 0.7;
}

.hint {
  font-size: 0.85rem;
}

.swatches {
  display: flex;
  gap: 0.6rem;
}

.swatch {
  width: 36px;
  height: 36px;
  border: 3px solid transparent;
  border-radius: 50%;
  cursor: pointer;
}

.swatch.chosen {
  border-color: var(--color-background);
  outline: 2px solid var(--color-text);
}

.error {
  color: #c0392b;
}

.actions {
  display: flex;
  gap: 0.75rem;
}

.actions button {
  flex: 1;
  min-height: 48px;
  border-radius: 24px;
  font-size: 1rem;
  cursor: pointer;
}

.cancel {
  border: 1px solid var(--color-border-hover);
  background: none;
  color: var(--color-text);
}

.save,
.delete {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  border: none;
  color: #fff;
  font-weight: 600;
}

.save {
  background: #2f6fdb;
}

.danger {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-top: 1rem;
  border-top: 1px solid var(--color-border);
  text-align: center;
}

.delete-start {
  min-height: 44px;
  border: none;
  background: none;
  color: #c0392b;
  font-size: 1rem;
  cursor: pointer;
}

.delete {
  background: #c0392b;
}

button:disabled {
  opacity: 0.4;
  cursor: default;
}
</style>
