// Everything Lightweight Charts needs beyond the series: the theme and the chart lifecycle.
// The library is touched only here and in src/components/.

import { onBeforeUnmount, onMounted, type ShallowRef } from 'vue'
import { ColorType, createChart, type ChartOptions, type DeepPartial, type IChartApi } from 'lightweight-charts'

/** Reads a CSS custom property from :root; the charts draw on a canvas, so they cannot inherit CSS. */
export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

// Line colours shared by every page: the portfolio's, then one per benchmark in configured order.
export const PORTFOLIO_COLOR = '#26a69a'
const BENCHMARK_COLORS = ['#f59e0b', '#a855f7', '#ef4444', '#64748b']

export function benchmarkColor(index: number): string {
  return BENCHMARK_COLORS[index % BENCHMARK_COLORS.length]!
}

export function chartTheme(): DeepPartial<ChartOptions> {
  return {
    layout: {
      background: { type: ColorType.Solid, color: cssVar('--bg') },
      textColor: cssVar('--muted'),
      panes: { separatorColor: cssVar('--border') }, // the default is near-white on a dark page
    },
    grid: { vertLines: { color: cssVar('--grid') }, horzLines: { color: cssVar('--grid') } },
    rightPriceScale: { borderColor: cssVar('--border') },
    timeScale: { borderColor: cssVar('--border') },
  }
}

export type ChartRange = '1M' | '3M' | '6M' | '1Y' | 'YTD' | 'All'
const RANGE_MONTHS = { '1M': 1, '3M': 3, '6M': 6, '1Y': 12 } as const

/** The first 'YYYY-MM-DD' of a range ending on `last`. Only for comparing as text: it can be a 31 February. */
function rangeStart(last: string, range: ChartRange): string {
  if (range === 'All') return ''
  if (range === 'YTD') return `${last.slice(0, 4)}-01-01`
  const months = Number(last.slice(0, 4)) * 12 + Number(last.slice(5, 7)) - 1 - RANGE_MONTHS[range]
  return `${Math.floor(months / 12)}-${String((months % 12) + 1).padStart(2, '0')}-${last.slice(8)}`
}

/** Zooms to a range ending on the last of `times` (the chart's dates, ascending). */
export function showRange(chart: IChartApi, times: string[], range: ChartRange): void {
  const last = times.at(-1)
  if (last === undefined) return
  const start = rangeStart(last, range)
  const first = times.findIndex((t) => t >= start)
  chart.timeScale().setVisibleLogicalRange({ from: first, to: times.length - 1 })
}

/**
 * Creates a themed chart in `el` on mount and removes it on unmount.
 *
 * `init` adds the series once the chart exists; `onTheme` re-applies anything the component
 * colours itself (price lines, say) after the OS switches light/dark. The returned getter is
 * the only handle: keep chart and series objects in plain variables, NOT ref()/reactive() —
 * Vue's deep proxy over the chart instance breaks it and slows every redraw.
 */
export function useChart(
  el: Readonly<ShallowRef<HTMLDivElement | null>>,
  init: (chart: IChartApi) => void,
  onTheme?: () => void,
): () => IChartApi | undefined {
  let chart: IChartApi | undefined
  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  const applyTheme = () => {
    chart?.applyOptions(chartTheme())
    onTheme?.()
  }

  onMounted(() => {
    chart = createChart(el.value!, { autoSize: true, ...chartTheme() })
    // A resize after the zoom (the page still laying out) would otherwise cut off the oldest days.
    chart.applyOptions({ timeScale: { lockVisibleTimeRangeOnResize: true } })
    mq.addEventListener('change', applyTheme)
    init(chart)
  })
  onBeforeUnmount(() => {
    mq.removeEventListener('change', applyTheme)
    chart?.remove() // frees the canvas and ResizeObserver
    chart = undefined
  })
  return () => chart
}
