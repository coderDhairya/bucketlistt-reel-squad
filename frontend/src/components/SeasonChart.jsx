import { useId, useState } from 'react'

const seasons = {
  shoulder: { label: 'Value', color: 'bg-emerald-500' },
  peak: { label: 'Peak', color: 'bg-rose-500' },
  closed: { label: 'Closed', color: 'bg-slate-400' },
}

export default function SeasonChart({ monthlyPricing }) {
  const gradientId = useId()
  const [selectedMonth, setSelectedMonth] = useState(2)
  const active = monthlyPricing.find((m) => m.month === selectedMonth) || monthlyPricing[0]
  const prices = monthlyPricing.filter((m) => m.season_type !== 'closed').map((m) => m.avg_price)
  const step = Math.max(100, Math.ceil((Math.max(0, ...prices) - Math.min(...prices)) / 300) * 100)
  const low = Math.max(0, Math.floor(Math.min(...prices) / step) * step)
  const high = Math.max(low + 2 * step, Math.ceil(Math.max(...prices) / step) * step)
  const ticks = prices.length ? Array.from({ length: 1 + (high - low) / step }, (_, i) => low + i * step) : []

  const pointHeight = (month) => month.season_type === 'closed'
    ? -12.5
    : 100 * (month.avg_price - low) / (high - low)
  const trend = monthlyPricing.map((month, index) =>
    `${index === 0 ? 'M' : 'L'} ${month.month - 0.5} ${100 - pointHeight(month)}`
  ).join(' ')

  return (
    <section aria-label="Monthly price scatter plot" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h3 className="text-xl font-bold tracking-tight">Monthly prices</h3>
      <p className="mt-1 text-sm text-slate-600">Select a month to see its rate per person.</p>
      <div className="mt-3 flex gap-4 text-xs text-slate-600">
        {Object.values(seasons).map(({ label, color }) => (
          <span key={label} className="flex items-center gap-1.5"><i className={`size-2 rounded-full ${color}`} />{label}</span>
        ))}
      </div>
      <div className="mt-3 mb-3 flex items-start">
        <div aria-hidden="true" className="relative w-12 shrink-0 pt-3">
          <div className="relative h-28">
            {ticks.map((price) => (
              <span
                key={price}
                style={{ bottom: `${100 * (price - low) / (high - low)}%` }}
                className="absolute right-0 translate-y-1/2 pr-2 text-[10px] tabular-nums text-slate-500"
              >
                ₹{price.toLocaleString('en-IN')}
              </span>
            ))}
          </div>
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto pt-3 pr-2 pb-1 sm:overflow-visible sm:pr-1 sm:pb-0">
          <div className="relative min-w-[440px] sm:min-w-0">
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-28">
              {ticks.map((price) => (
                <div
                  key={price}
                  style={{ bottom: `${100 * (price - low) / (high - low)}%` }}
                  className="absolute inset-x-0 border-t border-dashed border-slate-200"
                />
              ))}
            </div>
            <svg aria-hidden="true" viewBox="0 0 12 100" preserveAspectRatio="none"
              className="season-trend pointer-events-none absolute inset-x-0 top-0 h-28 w-full overflow-visible">
              <defs>
                <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="0" x2="12">
                  <stop stopColor="#f59e42" />
                  <stop offset=".5" stopColor="#dd2a7b" />
                  <stop offset="1" stopColor="#8134af" />
                </linearGradient>
              </defs>
              <path d={trend} fill="none" stroke={`url(#${gradientId})`} strokeWidth="2"
                strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <div className="grid grid-cols-12">
              {monthlyPricing.map((m, i) => {
                const closed = m.season_type === 'closed'
                const selected = m.month === active?.month
                const detail = closed ? 'Closed' : `₹${m.avg_price.toLocaleString('en-IN')}`
                return (
                  <button key={m.month} type="button" aria-label={`${m.month_name}, ${detail}`} aria-pressed={selected}
                    onClick={() => setSelectedMonth(m.month)} style={{ gridColumn: m.month }}
                    className="group relative min-w-0 rounded focus-visible:outline-2 focus-visible:outline-slate-700">
                    <span className="relative block h-28">
                      <span className="absolute left-1/2 -translate-x-1/2 translate-y-1/2"
                        style={{ bottom: `${pointHeight(m)}%` }}>
                        <span style={{ animationDelay: `${i * 35}ms` }}
                          className={`season-point block rounded-full transition-all ${seasons[m.season_type]?.color || 'bg-slate-500'} ${selected ? 'size-3.5' : 'size-2.5 group-hover:size-3'}`} />
                      </span>
                    </span>
                    <span className={`mt-6 block text-[10px] sm:text-xs ${selected ? 'font-bold text-slate-950' : 'text-slate-600'}`}>{m.month_name.slice(0, 3)}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
      {active && <div aria-live="polite" className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-3 text-sm">
        <span><strong>{active.month_name}</strong> · {active.season_type === 'closed' ? 'Closed for monsoon safety' : active.season_type === 'shoulder' ? `Best value · Save ${active.savings_pct}%` : 'Peak season'}</span>
        {active.season_type !== 'closed' && <strong className="tabular-nums">₹{active.avg_price.toLocaleString('en-IN')}</strong>}
      </div>}
      <p className="mt-3 text-xs italic text-slate-500">This feature is currently not available on the actual Bucketlistt website.</p>
    </section>
  )
}
