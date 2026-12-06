// Single-series charts in the Voyara palette (navy bars, recessive grid).
// Each chart has a visible title and an accessible table fallback.
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'
import { formatPrice } from '../../lib/format'

const monthLabel = (m) => new Date(`${m}-01`).toLocaleDateString('en-IN', { month: 'short' })
const compactINR = (n) => (n >= 100000 ? `₹${(n / 100000).toFixed(n >= 1000000 ? 0 : 1)}L` : n >= 1000 ? `₹${Math.round(n / 1000)}k` : `₹${n}`)

function ChartTooltip({ active, payload, label, money }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-ivory-200 bg-white px-3 py-2 text-sm shadow-soft">
      <p className="text-xs text-mist">{label}</p>
      <p className="font-semibold text-navy-900">{money ? formatPrice(payload[0].value) : payload[0].value}</p>
    </div>
  )
}

/** Vertical bars by month. data: [{ month: '2026-07', value }] */
export function MonthlyBars({ title, data, money = false, height = 240 }) {
  const rows = data.map((d) => ({ label: monthLabel(d.month), value: d.value }))
  const total = rows.reduce((s, r) => s + r.value, 0)
  return (
    <figure className="rounded-[var(--radius-card)] border border-ivory-200 bg-white p-5">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="font-display text-[17px] font-semibold">{title}</span>
        <span className="text-sm text-graphite">{money ? formatPrice(total) : total} in 6 months</span>
      </figcaption>
      <div className="mt-4" style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#e5dfd2" strokeDasharray="3 3" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#d4ccbb' }} tick={{ fill: '#4a4f57', fontSize: 12 }} />
            <YAxis tickLine={false} axisLine={false} tick={{ fill: '#858a93', fontSize: 12 }} allowDecimals={false} tickFormatter={money ? compactINR : undefined} width={money ? 56 : 32} />
            <Tooltip cursor={{ fill: '#f1ede4' }} content={<ChartTooltip money={money} />} />
            <Bar dataKey="value" fill="#22334d" radius={[4, 4, 0, 0]} maxBarSize={44} activeBar={{ fill: '#3f7a78' }} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row">{r.label}</th>
              <td>{money ? formatPrice(r.value) : r.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

/** Horizontal HTML bars for ranked categories. data: [{ label, value }] */
export function RankedBars({ title, data, money = false, empty = 'No data yet.' }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <figure className="rounded-[var(--radius-card)] border border-ivory-200 bg-white p-5">
      <figcaption className="font-display text-[17px] font-semibold">{title}</figcaption>
      {data.length ? (
        <ul className="mt-4 space-y-3">
          {data.map((d) => (
            <li key={d.label}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="truncate">{d.label}</span>
                <span className="shrink-0 font-medium tabular-nums">{money ? formatPrice(d.value) : d.value}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-ivory-100">
                <div className="h-full rounded-full bg-navy-700" style={{ width: `${(d.value / max) * 100}%`, minWidth: d.value ? 4 : 0 }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-mist">{empty}</p>
      )}
    </figure>
  )
}
