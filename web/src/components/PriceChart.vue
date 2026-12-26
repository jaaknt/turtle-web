<script setup lang="ts">
import { ref, useTemplateRef, watch } from 'vue'
import {
  CandlestickSeries, HistogramSeries, LineStyle, createSeriesMarkers,
  type IPriceLine, type ISeriesApi, type ISeriesMarkersPluginApi, type SeriesMarker, type Time,
} from 'lightweight-charts'
import type { ChartData } from '../api/client'
import { cssVar, showRange, useChart, type ChartRange } from '../charts'
import { money, num } from '../format'
import RangePicker from './RangePicker.vue'

const props = defineProps<{ data: ChartData }>()
const el = useTemplateRef<HTMLDivElement>('el')

const RANGES = ['3M', '6M', '1Y', 'All'] as const
const range = ref<ChartRange>('6M') // recent enough to read the candles and the fill labels

const UP = '#26a69a'
const DOWN = '#ef5350'

// Plain variables, not refs: see useChart.
let candles: ISeriesApi<'Candlestick'> | undefined
let volume: ISeriesApi<'Histogram'> | undefined
let markers: ISeriesMarkersPluginApi<Time> | undefined
let costLine: IPriceLine | undefined

const getChart = useChart(
  el,
  (chart) => {
    candles = chart.addSeries(CandlestickSeries, {
      upColor: UP, downColor: DOWN, wickUpColor: UP, wickDownColor: DOWN, borderVisible: false,
      priceFormat: { type: 'custom', formatter: money, minMove: 0.01 },
    })
    volume = chart.addSeries(HistogramSeries, { priceFormat: { type: 'volume' } }, 1) // 3rd arg = paneIndex
    chart.panes()[1]?.setStretchFactor(0.25) // volume gets a fifth of the height, not half
    markers = createSeriesMarkers(candles, [])
    render(props.data)
  },
  () => drawCostLine(props.data.avg_cost), // its colour comes from the theme
)

function drawCostLine(avgCost: number | null): void {
  if (!candles) return
  if (costLine) candles.removePriceLine(costLine)
  costLine = avgCost == null ? undefined : candles.createPriceLine({
    // No title: it would cover the newest candles. The line above the chart names it.
    price: avgCost, lineStyle: LineStyle.Dashed, color: cssVar('--muted'),
  })
}

function fillMarker(f: ChartData['fills'][number], adjusted: boolean): SeriesMarker<Time> {
  // Fill prices are raw; on adjusted candles a price label would contradict the scale, so drop it.
  const label = adjusted ? num(f.quantity) : `${num(f.quantity)}@${num(f.price)}`
  return f.side === 'buy'
    ? { time: f.time, position: 'belowBar', shape: 'arrowUp', color: UP, text: `B ${label}` }
    : { time: f.time, position: 'aboveBar', shape: 'arrowDown', color: DOWN, text: `S ${label}` }
}

function render(d: ChartData): void {
  const chart = getChart()
  if (!chart || !candles || !volume || !markers) return
  candles.setData(d.bars)
  volume.setData(
    d.bars.map((b) => ({ time: b.time, value: b.volume, color: b.close >= b.open ? `${UP}80` : `${DOWN}80` })),
  )
  // The API returns every fill but only CHART_YEARS of bars, and the library snaps a marker
  // outside the bars onto the nearest candle, so keep only fills within the bars' range.
  // 'YYYY-MM-DD' strings compare correctly as text.
  const first = d.bars[0]?.time
  const last = d.bars[d.bars.length - 1]?.time
  const fills = first && last ? d.fills.filter((f) => f.time >= first && f.time <= last) : []
  markers.setMarkers(fills.map((f) => fillMarker(f, d.adjusted)))
  drawCostLine(d.avg_cost)
  zoom()
}

function zoom(): void {
  const chart = getChart()
  if (chart) showRange(chart, props.data.bars.map((b) => b.time), range.value)
}

watch(() => props.data, render) // /chart/A -> /chart/B reuses this instance
watch(range, zoom)
</script>

<template>
  <div>
    <div class="controls">
      <RangePicker v-model="range" :choices="RANGES" />
      <span v-if="data.avg_cost != null" class="avg-cost">Avg cost <b>{{ money(data.avg_cost) }}</b></span>
    </div>
    <div ref="el" class="price-chart" />
  </div>
</template>

<style scoped>
.price-chart { height: 520px; }
.controls {
  gap: 0.5rem 1rem;
  margin-bottom: 0.5rem;
}
/* The key to the dashed line on the chart. */
.avg-cost::before {
  content: '';
  display: inline-block;
  width: 1.25rem;
  margin-right: 0.35rem;
  border-top: 2px dashed var(--muted);
  vertical-align: middle;
}
.avg-cost b {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
</style>
