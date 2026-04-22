'use client'

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, PieChart, Pie, Legend, PieLabelRenderProps
} from 'recharts'
import { Cake, Clock, Users } from 'lucide-react'

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { DeptCount, DeptTardiness, UpcomingBirthday } from '@/types'

interface Props {
  deptCounts: DeptCount[]
  tardinessCounts: DeptTardiness[]
  upcomingBirthdays: UpcomingBirthday[]
}

const CHART_COLORS = ['#3b82f6', '#6366f1', '#10b981', '#f59e0b', '#ec4899', '#14b8a6', '#f97316', '#8b5cf6']

const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, fill, payload  }: PieLabelRenderProps) => {
  if (cx == null || cy == null || innerRadius == null || outerRadius == null) {
    return null;
  }
  const RADIAN = Math.PI / 180;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const ncx = Number(cx);
  const x = ncx + radius * Math.cos(-(midAngle ?? 0) * RADIAN);
  const ncy = Number(cy);
  const y = ncy + radius * Math.sin(-(midAngle ?? 0) * RADIAN);
  return (
    <text x={x} y={y} fill="black" textAnchor={x > ncx ? 'start' : 'end'} dominantBaseline="central" className="text-xs">
      {`${payload.department.slice(0, 6)}: ${payload.late_days ?? 0}`}
    </text>
  );
};

function ChartCard({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-7 h-7 bg-gray-50 rounded-lg flex items-center justify-center">
          <Icon className="w-4 h-4 text-gray-500" />
        </div>
        <h3 className="font-semibold text-gray-900 text-sm">{title}</h3>
      </div>
      {children}
    </div>
  )
}

export function DashboardCharts({ deptCounts, tardinessCounts, upcomingBirthdays }: Props) {
  const hasDepts      = deptCounts.length > 0
  const hasTardiness  = tardinessCounts.length > 0
  const hasBirthdays  = upcomingBirthdays.length > 0

  if (!hasDepts && !hasTardiness && !hasBirthdays) return null

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">

      {/* ── Employees per Department (Bar) ── */}
      <ChartCard title="Employees per Department" icon={Users}>
        {hasDepts ? (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={deptCounts} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="department" tick={{ fontSize: 10 }} tickLine={false} axisLine={false}
                tickFormatter={(v: string) => v.length > 8 ? v.slice(0, 7) + '…' : v} />
              <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}
                cursor={{ fill: '#f8fafc' }}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {deptCounts.map((_: DeptCount, i: number) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-45 flex items-center justify-center text-sm text-gray-400">
            No department data yet
          </div>
        )}
      </ChartCard>

      {/* ── Tardiness per Department (Pie) ── */}
      <ChartCard title="Late Arrivals by Department" icon={Clock}>
        {hasTardiness ? (
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie
                data={tardinessCounts}
                dataKey="late_days"
                nameKey="department"
                cx="50%"
                cy="50%"
                outerRadius={65}
                isAnimationActive={true}
                label={renderCustomizedLabel}
                labelLine={false}
              >
                {tardinessCounts.map((_: DeptTardiness, i: number) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}
                formatter={(value) => [`${value} day(s)`, 'Late Arrivals']}
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[180px] flex items-center justify-center text-sm text-gray-400">
            No tardiness in last 30 days 🎉
          </div>
        )}
      </ChartCard>

      {/* ── Upcoming Birthdays ── */}
      <ChartCard title="Upcoming Birthdays" icon={Cake}>
        {hasBirthdays ? (
          <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
            {upcomingBirthdays.map((b: UpcomingBirthday) => (
              <div key={b.id} className="flex items-center gap-3 py-1.5">
                <div className="w-7 h-7 rounded-full bg-pink-100 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-semibold text-pink-700">
                    {b.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-gray-900 truncate">{b.name}</p>
                  <p className="text-xs text-gray-400">{b.department}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  {b.days_until === 0 ? (
                    <span className="text-xs font-bold text-pink-600">🎂 Today!</span>
                  ) : b.days_until === 1 ? (
                    <span className="text-xs font-semibold text-orange-500">Tomorrow</span>
                  ) : (
                    <span className="text-xs text-gray-500">In {b.days_until}d</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="h-[180px] flex items-center justify-center text-sm text-gray-400">
            No birthdays in the next 30 days
          </div>
        )}
      </ChartCard>
    </div>
  )
}
