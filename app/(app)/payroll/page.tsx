import { createClient } from '@/lib/supabase/server'
import { PageHeader, EmptyState, StatusBadge } from '@/components/ui/shared'
import { DollarSign } from 'lucide-react'
import Link from 'next/link'
import { formatCurrency } from '@/lib/payroll'
import { CreatePayrollDialog } from './CreatePayrollDialog'

export default async function PayrollPage() {
  const supabase = await createClient()

  const { data: runs } = await supabase
    .from('payroll_runs')
    .select('*')
    .order('created_at', { ascending: false })

  // Get totals for each run
  const runTotals: Record<string, number> = {}
  if (runs && runs.length > 0) {
    const { data: allItems } = await supabase
      .from('payroll_items')
      .select('payroll_run_id, total_pay')

    if (allItems) {
      for (const item of allItems) {
        runTotals[item.payroll_run_id] = (runTotals[item.payroll_run_id] ?? 0) + item.total_pay
      }
    }
  }

  return (
    <div>
      <PageHeader
        title="Payroll"
        description="Manage payroll runs and view breakdowns"
      >
        <CreatePayrollDialog />
      </PageHeader>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {(!runs || runs.length === 0) ? (
          <EmptyState
            title="No payroll runs yet"
            description="Create your first payroll run to compute employee pay."
            icon={DollarSign}
            action={<CreatePayrollDialog />}
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-5 py-3 font-medium text-gray-500">Period</th>
                <th className="text-left px-5 py-3 font-medium text-gray-500">Status</th>
                <th className="text-right px-5 py-3 font-medium text-gray-500">Total Payroll</th>
                <th className="text-left px-5 py-3 font-medium text-gray-500">Approved By</th>
                <th className="text-right px-5 py-3 font-medium text-gray-500">Created</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {runs.map((run) => (
                <tr key={run.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-4">
                    <p className="font-medium text-gray-900">
                      {run.start_date} — {run.end_date}
                    </p>
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={run.status} />
                  </td>
                  <td className="px-5 py-4 text-right font-semibold text-gray-900">
                    {formatCurrency(runTotals[run.id] ?? 0)}
                  </td>
                  <td className="px-5 py-4 text-gray-500 text-xs">
                    {run.approved_by ?? '—'}
                  </td>
                  <td className="px-5 py-4 text-right text-xs text-gray-400">
                    {new Date(run.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      href={`/payroll/${run.id}`}
                      className="text-blue-600 hover:underline text-xs font-medium"
                    >
                      View →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
