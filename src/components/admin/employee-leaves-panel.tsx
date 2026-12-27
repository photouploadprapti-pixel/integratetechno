'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { EmployeeLeavesModal } from '@/components/admin/employee-leaves-modal'
import { AdminTable, AdminTableFrame } from '@/components/admin/admin-table'
import { employeeLeavesColumns } from '@/data/admin'
import { canAccessEmployeeLeaves } from '@/lib/auth/roles'
import {
  currentLeaveMonth,
  currentLeaveYear,
  formatLeaveDate,
  formatLeaveMonthLabel,
  getLeaveEmployeeOptions,
  groupLeavesByEmployee,
  isLeaveInMonth,
  isLeaveInYear,
} from '@/lib/employee-leaves'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import type {
  EmployeeLeaveFormValues,
  EmployeeLeaveRecord,
  EmployeeLeaveSummary,
} from '@/types/employee-leaves'

/**
 * Employee Leaves admin module: monthly/yearly totals, expandable date details,
 * and multi-day leave entry with reason.
 */
export const EmployeeLeavesPanel = () => {
  const [records, setRecords] = useState<EmployeeLeaveRecord[]>([])
  const [query, setQuery] = useState('')
  const [monthFilter, setMonthFilter] = useState(currentLeaveMonth())
  const [yearFilter, setYearFilter] = useState(currentLeaveYear())
  const [expandedEmails, setExpandedEmails] = useState<Set<string>>(new Set())
  const [modalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [listError, setListError] = useState('')
  const [loading, setLoading] = useState(true)
  const [allowed, setAllowed] = useState(false)

  const employees = useMemo(() => getLeaveEmployeeOptions(), [])

  /**
   * Loads leave rows and verifies the signed-in user is allowlisted.
   */
  const loadRecords = useCallback(async () => {
    setListError('')
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const email = user?.email || ''
    const canAccess = canAccessEmployeeLeaves(email)
    setAllowed(canAccess)

    if (!canAccess) {
      setRecords([])
      setLoading(false)
      setListError('You do not have access to Employee Leaves.')
      return
    }

    const { data, error: fetchError } = await supabase
      .from('employee_leaves')
      .select('*')
      .order('leave_date', { ascending: false })

    if (fetchError) {
      setListError(fetchError.message)
      setRecords([])
      setLoading(false)
      return
    }

    setRecords((data || []) as EmployeeLeaveRecord[])
    setLoading(false)
  }, [])

  useEffect(() => {
    void loadRecords()
  }, [loadRecords])

  const grouped = useMemo(() => groupLeavesByEmployee(records), [records])

  const summaries = useMemo((): EmployeeLeaveSummary[] => {
    const q = query.trim().toLowerCase()
    return employees
      .map((employee) => {
        const leaves = grouped.get(employee.email.toLowerCase()) || []
        return {
          email: employee.email,
          name: employee.name,
          designation: employee.designation,
          monthlyCount: leaves.filter((leave) => isLeaveInMonth(leave.leave_date, monthFilter))
            .length,
          yearlyCount: leaves.filter((leave) => isLeaveInYear(leave.leave_date, yearFilter))
            .length,
          leaves,
        }
      })
      .filter((summary) => {
        if (!q) return true
        return (
          summary.name.toLowerCase().includes(q) ||
          summary.email.toLowerCase().includes(q) ||
          summary.designation.toLowerCase().includes(q)
        )
      })
  }, [employees, grouped, monthFilter, query, yearFilter])

  const yearOptions = useMemo(() => {
    const years = new Set<string>([currentLeaveYear(), yearFilter])
    for (const record of records) {
      years.add(record.leave_date.slice(0, 4))
    }
    return [...years].sort((a, b) => b.localeCompare(a))
  }, [records, yearFilter])

  /**
   * Toggles the leave-details dropdown for one employee.
   * @param email - Employee email
   */
  const toggleExpanded = (email: string) => {
    setExpandedEmails((current) => {
      const next = new Set(current)
      if (next.has(email)) next.delete(email)
      else next.add(email)
      return next
    })
  }

  /**
   * Saves newly selected leave days for an employee.
   * @param values - Modal form values
   */
  const handleSubmit = async (values: EmployeeLeaveFormValues) => {
    if (!values.employeeEmail || values.dates.length === 0) {
      setError('Select an employee and at least one leave day.')
      return
    }

    setSaving(true)
    setError('')

    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const rows = values.dates.map((date) => ({
      employee_email: values.employeeEmail.trim().toLowerCase(),
      employee_name: values.employeeName.trim(),
      leave_date: date,
      reason: values.reason.trim() || null,
      created_by: user?.id || null,
    }))

    const { error: insertError } = await supabase.from('employee_leaves').upsert(rows, {
      onConflict: 'employee_email,leave_date',
      ignoreDuplicates: false,
    })

    if (insertError) {
      setError(insertError.message)
      setSaving(false)
      return
    }

    setSaving(false)
    setModalOpen(false)
    await loadRecords()
  }

  /**
   * Deletes one leave day after confirmation.
   * @param record - Leave row to delete
   */
  const handleDelete = async (record: EmployeeLeaveRecord) => {
    const confirmed = window.confirm(
      `Remove leave on ${formatLeaveDate(record.leave_date)} for ${record.employee_name}?`,
    )
    if (!confirmed) return

    const supabase = createClient()
    const { error: deleteError } = await supabase
      .from('employee_leaves')
      .delete()
      .eq('id', record.id)

    if (deleteError) {
      setListError(deleteError.message)
      return
    }

    await loadRecords()
  }

  return (
    <>
      <section className="rounded-[24px] border border-[#e4e9f4] bg-white p-4 shadow-[0_10px_30px_rgba(16,36,94,0.06)] sm:p-6">
        <div className="mb-5">
          <label className="sr-only" htmlFor="employee-leaves-search">
            Search employees
          </label>
          <input
            id="employee-leaves-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search employees"
            className="min-h-12 w-full rounded-2xl border border-[#dbe2f0] bg-[#f8faff] px-4 text-sm text-[#1a1a1a] outline-none transition-colors placeholder:text-[#9aa3b5] focus:border-[#0c29ab] focus:bg-white"
          />
        </div>

        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-[family-name:var(--font-righteous)] text-lg text-[#1a1a1a] sm:text-xl">
              Employee Leaves
            </h1>
            <p className="mt-1 text-sm text-[#4a5568]">
              Monthly totals for {formatLeaveMonthLabel(monthFilter)} · Yearly totals for{' '}
              {yearFilter}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-[#7a8699]">
              Month
              <input
                type="month"
                value={monthFilter}
                onChange={(event) => {
                  setMonthFilter(event.target.value)
                  if (event.target.value) {
                    setYearFilter(event.target.value.slice(0, 4))
                  }
                }}
                className="min-h-11 rounded-xl border border-[#dbe2f0] bg-white px-3 text-sm font-normal normal-case text-[#1a1a1a] outline-none focus:border-[#0c29ab]"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-[#7a8699]">
              Year
              <select
                value={yearFilter}
                onChange={(event) => setYearFilter(event.target.value)}
                className="min-h-11 rounded-xl border border-[#dbe2f0] bg-white px-3 text-sm font-normal normal-case text-[#1a1a1a] outline-none focus:border-[#0c29ab]"
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </label>
            {allowed ? (
              <button
                type="button"
                onClick={() => {
                  setError('')
                  setModalOpen(true)
                }}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#0c29ab] px-5 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(12,41,171,0.25)] transition-opacity hover:opacity-90"
              >
                Add Leave
              </button>
            ) : null}
          </div>
        </div>

        {listError ? (
          <p className="mb-4 rounded-xl bg-[#ef2f15]/10 px-3 py-2 text-sm text-[#ef2f15]">
            {listError}
          </p>
        ) : null}

        <AdminTableFrame>
          <AdminTable>
            <thead className="bg-[#f4f7fd] text-[#4a5568]">
              <tr>
                {employeeLeavesColumns.map((column) => (
                  <th
                    key={column.key}
                    className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide"
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={employeeLeavesColumns.length}
                    className="px-4 py-10 text-center text-[#7a8699]"
                  >
                    Loading employee leaves...
                  </td>
                </tr>
              ) : summaries.length === 0 ? (
                <tr>
                  <td
                    colSpan={employeeLeavesColumns.length}
                    className="px-4 py-10 text-center text-[#7a8699]"
                  >
                    No employees match your search.
                  </td>
                </tr>
              ) : (
                summaries.map((summary) => {
                  const expanded = expandedEmails.has(summary.email)
                  const monthLeaves = summary.leaves.filter((leave) =>
                    isLeaveInMonth(leave.leave_date, monthFilter),
                  )
                  const yearLeaves = summary.leaves.filter((leave) =>
                    isLeaveInYear(leave.leave_date, yearFilter),
                  )
                  const detailLeaves = monthLeaves.length > 0 ? monthLeaves : yearLeaves

                  return (
                    <tr key={summary.email} className="border-t border-[#eef1f7] align-top">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#1f2a44]">{summary.name}</p>
                        <p className="text-xs text-[#7a8699]">{summary.designation}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[#1f2a44]">
                        <span className="font-[family-name:var(--font-righteous)] text-lg text-[#0c29ab]">
                          {summary.monthlyCount}
                        </span>
                        <span className="ml-1 text-xs text-[#7a8699]">days</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[#1f2a44]">
                        <span className="font-[family-name:var(--font-righteous)] text-lg text-[#1a1a1a]">
                          {summary.yearlyCount}
                        </span>
                        <span className="ml-1 text-xs text-[#7a8699]">days</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleExpanded(summary.email)}
                          className={cn(
                            'inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-sm font-semibold transition-colors',
                            expanded
                              ? 'border-[#0c29ab] bg-[#eef2ff] text-[#0c29ab]'
                              : 'border-[#dbe2f0] bg-white text-[#1a2a4a] hover:border-[#0c29ab]/40',
                          )}
                        >
                          {expanded ? 'Hide dates' : 'Show dates'}
                          <span className="text-xs text-[#7a8699]">
                            ({detailLeaves.length})
                          </span>
                        </button>

                        {expanded ? (
                          <div className="mt-3 space-y-2 rounded-xl bg-[#f8faff] p-3 ring-1 ring-[#e6ebf5]">
                            {detailLeaves.length === 0 ? (
                              <p className="text-sm text-[#7a8699]">
                                No leave days in the selected month/year.
                              </p>
                            ) : (
                              detailLeaves.map((leave) => (
                                <div
                                  key={leave.id}
                                  className="flex flex-col gap-2 rounded-lg bg-white px-3 py-2 ring-1 ring-[#eef1f7] sm:flex-row sm:items-start sm:justify-between"
                                >
                                  <div>
                                    <p className="text-sm font-semibold text-[#1a2a4a]">
                                      {formatLeaveDate(leave.leave_date)}
                                    </p>
                                    <p className="mt-0.5 text-sm text-[#4a5568]">
                                      {leave.reason || 'No reason recorded'}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    aria-label={`Delete leave on ${leave.leave_date}`}
                                    onClick={() => void handleDelete(leave)}
                                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center self-end rounded-lg bg-[#fdeceb] text-[#ef2f15] transition-colors hover:bg-[#ef2f15] hover:text-white sm:self-start"
                                  >
                                    <svg
                                      viewBox="0 0 24 24"
                                      className="h-4 w-4 fill-current"
                                      aria-hidden
                                    >
                                      <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
                                    </svg>
                                  </button>
                                </div>
                              ))
                            )}
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </AdminTable>
        </AdminTableFrame>
      </section>

      <EmployeeLeavesModal
        open={modalOpen}
        saving={saving}
        error={error}
        onClose={() => {
          if (saving) return
          setModalOpen(false)
          setError('')
        }}
        onSubmit={handleSubmit}
      />
    </>
  )
}
