<script setup lang="ts">
import { computed } from 'vue'
import type { SignalRow } from '../api/client'
import { pct, pctShort, ticker } from '../format'

// Ranking against change since entry, one dot per signal. HTML dots placed by percentage, no chart
// library: they stay round at any width, and each links to its symbol's chart. Hidden from screen
// readers and the tab order, since the table below lists the same signals.
const props = defineProps<{ signals: SignalRow[] }>()

const MAX_GAPS = 6 // between gridlines
const RANK_STEP = 5
const STEPS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10]

// Signals still waiting for their entry have no change yet. Bought dots last, so they are on top.
const entered = computed(() =>
  props.signals
    .flatMap((s) => (s.change_pct == null ? [] : [{ ...s, change: s.change_pct }]))
    .sort((a, b) => Number(a.bought) - Number(b.bought)),
)

interface Axis {
  min: number
  max: number
  ticks: number[]
}
// Whole steps around the values; integer multiples, so 0 is exactly 0.
function axis(values: number[], step: number): Axis {
  const lo = Math.floor(Math.min(...values) / step)
  const hi = Math.max(Math.ceil(Math.max(...values) / step), lo + 1)
  return { min: lo * step, max: hi * step, ticks: Array.from({ length: hi - lo + 1 }, (_, i) => (lo + i) * step) }
}
const x = computed(() => axis(entered.value.map((s) => s.ranking), RANK_STEP))
const y = computed(() => {
  const values = [0, ...entered.value.map((s) => s.change)] // always shows the 0 line
  const range = Math.max(...values) - Math.min(...values)
  return axis(values, STEPS.find((s) => range / s <= MAX_GAPS) ?? range / MAX_GAPS)
})
const at = (v: number, a: Axis): string => `${((v - a.min) / (a.max - a.min)) * 100}%`

const dots = computed(() =>
  entered.value.map((s) => ({
    id: s.id,
    symbol: s.symbol,
    bought: s.bought,
    left: at(s.ranking, x.value),
    bottom: at(s.change, y.value),
    flip: s.ranking > (x.value.min + x.value.max) / 2, // the name goes to the side with room
    title: `${s.symbol}, signal ${s.signal_date}\nRanking ${s.ranking}, ${pct(s.change)}${s.bought ? ', bought' : ''}`,
  })),
)
</script>

<template>
  <div v-if="dots.length" class="ranking-chart">
    <div class="legend"><span><i class="dot bought" />Bought</span><span><i class="dot" />Not bought</span></div>
    <div class="plot" aria-hidden="true">
      <div v-for="t in y.ticks" :key="t" class="line" :class="{ zero: t === 0 }" :style="{ bottom: at(t, y) }">
        <span class="num">{{ pctShort(t) }}</span>
      </div>
      <span v-for="t in x.ticks" :key="t" class="rank num" :style="{ left: at(t, x) }">{{ t }}</span>
      <RouterLink
        v-for="d in dots"
        :key="d.id"
        :to="`/chart/${d.symbol}`"
        tabindex="-1"
        class="dot"
        :class="{ bought: d.bought, flip: d.flip }"
        :style="{ left: d.left, bottom: d.bottom }"
        :title="d.title"
      ><span v-if="d.bought">{{ ticker(d.symbol) }}</span></RouterLink>
    </div>
    <div class="axis-title">Ranking</div>
  </div>
</template>

<style scoped>
.legend {
  display: flex;
  gap: 1rem;
}
.legend .dot {
  display: inline-block;
  margin-right: 0.35rem;
}
.plot {
  position: relative;
  height: 260px;
  margin: 0.75rem 1rem 1.5rem 3.5rem; /* room for the labels */
}
.line {
  position: absolute;
  width: 100%;
  border-top: 1px solid var(--grid);
}
.line.zero {
  border-color: var(--muted);
}
.line span,
.rank,
.axis-title {
  color: var(--muted);
  font-size: 0.75rem;
}
.line span {
  position: absolute;
  right: 100%;
  padding-right: 0.5rem;
  transform: translateY(-50%);
}
.rank {
  position: absolute;
  top: calc(100% + 0.2rem);
  transform: translateX(-50%);
}
.axis-title {
  text-align: center;
}
.dot {
  box-sizing: border-box;
  width: 10px;
  height: 10px;
  border: 2px solid var(--muted);
  border-radius: 50%;
}
.dot.bought {
  background: var(--accent);
  border-color: var(--accent);
}
.plot .dot {
  position: absolute;
  transform: translate(-50%, 50%);
}
.plot .dot:hover {
  outline: 3px solid color-mix(in srgb, var(--accent) 35%, transparent);
}
.plot .dot span {
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text);
  font-size: 0.75rem;
  font-weight: 600;
  text-shadow: 0 0 3px var(--bg), 0 0 3px var(--bg), 0 0 3px var(--bg); /* readable over other dots */
}
.plot .dot.flip span {
  left: auto;
  right: 11px;
}
</style>
