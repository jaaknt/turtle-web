<script setup lang="ts">
import type { Portfolio } from '../api/client'
import { money, share } from '../format'

// Largest first, as the API sends them. Bars are scaled to the largest, so small sectors stay visible.
const props = defineProps<{ sectors: Portfolio['sectors'] }>()
const width = (weight: number): string => `${(weight / props.sectors[0]!.weight) * 100}%`
</script>

<template>
  <ul class="sectors">
    <li v-for="s in sectors" :key="s.sector ?? ''" :title="money(s.market_value)">
      <span>{{ s.sector ?? 'Unknown' }}</span>
      <span><i :style="{ width: width(s.weight) }" /></span>
      <span class="num">{{ share(s.weight) }}</span>
    </li>
  </ul>
</template>

<style scoped>
.sectors {
  max-width: 45rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: grid;
  grid-template-columns: 11rem 1fr 3.5rem;
  gap: 0.75rem;
  align-items: center;
  padding: 0.15rem 0;
}
i {
  display: block;
  height: 0.75rem;
  background: var(--accent);
  border-radius: 0 4px 4px 0;
}
</style>
