import { useState } from 'react'

export default function SeasonChart({ monthlyPricing }) {
  const [selectedMonth, setSelectedMonth] = useState(2)

  const maxPrice = Math.max(...monthlyPricing.map((m) => m.avg_price || 0), 1)
  const active = monthlyPricing.find((m) => m.month === selectedMonth) || monthlyPricing[0]

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            12-Month Price & Seasonality
          </h3>
          <p className="text-[11px] text-slate-400">Tap any month to inspect dynamic OkGhumo rate</p>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-medium">
          <span className="flex items-center gap-1 text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Value
          </span>
          <span className="flex items-center gap-1 text-rose-700">
            <span className="h-2 w-2 rounded-full bg-rose-500" /> Peak
          </span>
          <span className="flex items-center gap-1 text-slate-500">
            <span className="h-2 w-2 rounded-full bg-slate-300" /> Closed
          </span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-12 items-end gap-1.5 h-28 pt-2">
        {monthlyPricing.map((m) => {
          const isClosed = m.season_type === 'closed'
          const isPeak = m.season_type === 'peak'
          const isSelected = m.month === selectedMonth
          const pct = isClosed ? 18 : Math.max(28, Math.round((m.avg_price / maxPrice) * 100))

          let barColor = 'bg-emerald-500/85 hover:bg-emerald-600'
          if (isPeak) barColor = 'bg-rose-500/85 hover:bg-rose-600'
          if (isClosed) barColor = 'bg-slate-200 hover:bg-slate-300'

          return (
            <button
              key={m.month}
              type="button"
              onClick={() => setSelectedMonth(m.month)}
              className="group flex h-full flex-col items-center justify-end focus:outline-none"
            >
              <div
                style={{ height: `${pct}%` }}
                className={`w-full rounded-t-md transition-all ${barColor} ${
                  isSelected ? 'ring-2 ring-slate-900 ring-offset-1' : ''
                }`}
              />
              <span
                className={`mt-1 text-[10px] ${
                  isSelected ? 'font-bold text-slate-900' : 'text-slate-500'
                }`}
              >
                {m.month_name[0]}
              </span>
            </button>
          )
        })}
      </div>

      {active && (
        <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
          <div>
            <span className="font-bold text-slate-900">{active.month_name}: </span>
            {active.season_type === 'closed' ? (
              <span className="font-semibold text-slate-500">Closed (Monsoon Safety Rule)</span>
            ) : active.season_type === 'shoulder' ? (
              <span className="font-semibold text-emerald-700">
                Best Value • Save {active.savings_pct}%
              </span>
            ) : (
              <span className="font-semibold text-rose-600">Peak Season Demand</span>
            )}
          </div>
          <span className="font-bold text-slate-900">
            {active.season_type === 'closed' ? 'N/A' : `₹${active.avg_price.toLocaleString('en-IN')}`}
          </span>
        </div>
      )}

      <p className="mt-2.5 text-[11px] italic text-slate-500">
        * This feature is currently not available on the actual Bucketlistt website.
      </p>
    </div>
  )
}
