<script setup lang="ts">
import type { ChartRange } from '../charts'

defineProps<{ choices: readonly ChartRange[] }>()
const range = defineModel<ChartRange>({ required: true })
</script>

<!-- Goes in a .controls bar, which styles the buttons. -->
<template>
  <span class="toggle" role="group" aria-label="Time range">
    <button v-for="c in choices" :key="c" type="button" :aria-pressed="range === c" @click="range = c">{{ c }}</button>
  </span>
</template>
