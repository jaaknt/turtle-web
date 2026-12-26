<script setup lang="ts">
import { ref, useTemplateRef, watch } from 'vue'
import { LineSeries, type ISeriesApi } from 'lightweight-charts'
import { showRange, useChart, type ChartRange } from '../charts'
import { money, pct } from '../format'
import RangePicker from './RangePicker.vue'

export interface LineSeriesSpec {
  name: string
  color: string
  points: { time: string; value: number }[] // time is 'YYYY-MM-DD'
}

// percent: the values are fractions (0.05 is 5%), labelled through format.ts's pct; dollars otherwise.
const props = defineProps<{ series: LineSeriesSpec[]; percent?: boolean }>()
const PERCENT_FORMAT = { type: 'custom', formatter: pct, minMove: 0.0001 } as const
const MONEY_FORMAT = { type: 'custom', formatter: money, minMove: 0.01 } as const
const RANGES = ['1M', '3M', 'YTD', 'All'] as const
const range = ref<ChartRange>('All')
const el = useTemplateRef<HTMLDivElement>('el')

// Plain variable, not a ref: see useChart.
let lines: ISeriesApi<'Line'>[] = []

const getChart = useChart(el, () => render(props.series))

function render(series: LineSeriesSpec[]): void {
  const chart = getChart()
  if (!chart) return
  // Rebuild rather than diff: the series count can change, and there are only a few.
  for (const line of lines) chart.removeSeries(line)
  lines = series.map((s) => {
    const line = chart.addSeries(LineSeries, {
      color: s.color,
      lineWidth: 2,
      priceFormat: props.percent ? PERCENT_FORMAT : MONEY_FORMAT,
      // The legend names the lines and gives their latest values: labels here cover the newest days.
      lastValueVisible: false,
      priceLineVisible: false,
    })
    line.setData(s.points)
    return line
  })
  zoom()
}

function zoom(): void {
  const chart = getChart()
  // Every series has the same dates.
  if (chart) showRange(chart, props.series[0]?.points.map((p) => p.time) ?? [], range.value)
}

watch([() => props.series, () => props.percent], () => render(props.series))
watch(range, zoom)
</script>

<template>
  <div>
    <div class="controls">
      <span v-for="s in series" :key="s.name" class="key">
        <i :style="{ background: s.color }" />{{ s.name }}
        <b>{{ (percent ? pct : money)(s.points.at(-1)?.value) }}</b>
      </span>
      <RangePicker v-model="range" :choices="RANGES" class="range" />
    </div>
    <div ref="el" class="line-chart" />
  </div>
</template>

<style scoped>
.line-chart { height: 300px; }
.controls {
  gap: 0.5rem 1rem;
  margin-bottom: 0.5rem;
}
.key {
  font-variant-numeric: tabular-nums;
}
.key i {
  display: inline-block;
  width: 0.65rem;
  height: 0.65rem;
  margin-right: 0.35rem;
  border-radius: 50%;
}
.key b {
  font-weight: 600;
}
.range {
  margin-left: auto;
}
</style>
