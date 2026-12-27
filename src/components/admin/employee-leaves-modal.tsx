'use client'

import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'

import {
  buildMonthCalendarDays,
  currentLeaveMonth,
  emptyEmployeeLeaveFormValues,
  formatLeaveDate,
  formatLeaveMonthLabel,
  getLeaveEmployeeOptions,
  normalizeLeaveDates,
} from '@/lib/employee-leaves'
import { cn } from '@/lib/utils'
import type { EmployeeLeaveFormValues } from '@/types/employee-leaves'

const inputClassName =
  'min-h-11 w-full rounded-xl border border-[#dbe2f0] bg-[#f8faff] px-3 text-sm text-[#1a1a1a] outline-none transition-colors placeholder:text-[#9aa3b5] focus:border-[#0c29ab] focus:bg-white'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/**
 * Modal for adding multi-day leave to an employee profile.
 * @param open - Whether the modal is visible
 * @param saving - Submit in progress
 * @param error - Error message to display
 * @param onClose - Close handler
 * @param onSubmit - Save handler with form values
 */
export const EmployeeLeavesModal = ({
  open,
  saving,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean
  saving: boolean
  error: string
  onClose: () => void
  onSubmit: (values: EmployeeLeaveFormValues) => Promise<void>
}) => {
  const titleId = useId()
  const employees = useMemo(() => getLeaveEmployeeOptions(), [])
  const [values, setValues] = useState<EmployeeLeaveFormValues>(emptyEmployeeLeaveFormValues())
  const [calendarMonth, setCalendarMonth] = useState(currentLeaveMonth())

  useEffect(() => {
    if (!open) return
    setValues(emptyEmployeeLeaveFormValues())
    setCalendarMonth(currentLeaveMonth())
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, saving, onClose])

  const calendarDays = useMemo(
    () => buildMonthCalendarDays(calendarMonth),
    [calendarMonth],
  )

  const selectedSet = useMemo(() => new Set(values.dates), [values.dates])

  if (!open) return null

  /**
   * Shifts the calendar month forward or backward.
   * @param delta - Month offset (-1 or 1)
   */
  const shiftMonth = (delta: number) => {
    const date = new Date(`${calendarMonth}-01T00:00:00`)
    date.setMonth(date.getMonth() + delta)
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    setCalendarMonth(`${year}-${month}`)
  }

  /**
   * Toggles a calendar day in the multi-select set.
   * @param date - YYYY-MM-DD
   */
  const toggleDate = (date: string) => {
    setValues((current) => {
      const next = new Set(current.dates)
      if (next.has(date)) next.delete(date)
      else next.add(date)
      return { ...current, dates: normalizeLeaveDates([...next]) }
    })
  }

  /**
   * Updates the selected employee from the roster dropdown.
   * @param email - Employee email
   */
  const selectEmployee = (email: string) => {
    const match = employees.find((item) => item.email === email)
    setValues((current) => ({
      ...current,
      employeeEmail: email,
      employeeName: match?.name || '',
    }))
  }

  /**
   * Handles modal form submit.
   * @param event - Form submit event
   */
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await onSubmit({
      ...values,
      dates: normalizeLeaveDates(values.dates),
      reason: values.reason.trim(),
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto p-0 sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Close overlay"
        className="absolute inset-0 bg-[#0b1b3a]/45"
        onClick={() => {
          if (!saving) onClose()
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#e8ecf5] px-5 py-4 sm:px-6">
          <div>
            <h2
              id={titleId}
              className="font-[family-name:var(--font-righteous)] text-xl text-[#1a1a1a]"
            >
              Add Employee Leave
            </h2>
            <p className="mt-1 text-sm text-[#4a5568]">
              Select an employee, pick one or more days, and add a leave reason.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            disabled={saving}
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-2xl leading-none text-[#525252] transition-colors hover:bg-[#f0f0f0]"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#1a2a4a]">
              Employee
              <select
                required
                value={values.employeeEmail}
                onChange={(event) => selectEmployee(event.target.value)}
                className={inputClassName}
              >
                <option value="">Select employee…</option>
                {employees.map((employee) => (
                  <option key={employee.email} value={employee.email}>
                    {employee.name} — {employee.designation}
                  </option>
                ))}
              </select>
            </label>

            <div className="rounded-2xl border border-[#dbe2f0] bg-[#f8faff] p-3 sm:p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#dbe2f0] bg-white text-[#0c29ab]"
                  aria-label="Previous month"
                >
                  ‹
                </button>
                <p className="text-sm font-semibold text-[#1a2a4a]">
                  {formatLeaveMonthLabel(calendarMonth)}
                </p>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#dbe2f0] bg-white text-[#0c29ab]"
                  aria-label="Next month"
                >
                  ›
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-[#7a8699]">
                {WEEKDAYS.map((day) => (
                  <span key={day} className="py-1">
                    {day}
                  </span>
                ))}
              </div>

              <div className="mt-1 grid grid-cols-7 gap-1">
                {calendarDays.map((cell, index) => {
                  if (!cell.date) {
                    return <span key={`empty-${index}`} className="min-h-10" />
                  }
                  const selected = selectedSet.has(cell.date)
                  return (
                    <button
                      key={cell.date}
                      type="button"
                      onClick={() => toggleDate(cell.date!)}
                      className={cn(
                        'min-h-10 rounded-xl text-sm font-semibold transition-colors',
                        selected
                          ? 'bg-[#0c29ab] text-white shadow-[0_6px_14px_rgba(12,41,171,0.22)]'
                          : 'bg-white text-[#1a2a4a] ring-1 ring-[#e6ebf5] hover:ring-[#0c29ab]/40',
                      )}
                    >
                      {cell.day}
                    </button>
                  )
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#1a2a4a]">
                  Selected days: {values.dates.length}
                </p>
                {values.dates.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setValues((current) => ({ ...current, dates: [] }))}
                    className="text-sm font-semibold text-[#0c29ab] hover:opacity-80"
                  >
                    Clear dates
                  </button>
                ) : null}
              </div>

              {values.dates.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {values.dates.map((date) => (
                    <button
                      key={date}
                      type="button"
                      onClick={() => toggleDate(date)}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#1a2a4a] ring-1 ring-[#dbe2f0]"
                      title="Click to remove"
                    >
                      {formatLeaveDate(date)}
                      <span aria-hidden>×</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#1a2a4a]">
              Leave reason / comment
              <textarea
                required
                rows={3}
                value={values.reason}
                onChange={(event) =>
                  setValues((current) => ({ ...current, reason: event.target.value }))
                }
                placeholder="Why is leave being taken?"
                className={cn(inputClassName, 'min-h-[96px] py-3')}
              />
            </label>

            {error ? (
              <p className="rounded-xl bg-[#ef2f15]/10 px-3 py-2 text-sm text-[#ef2f15]">
                {error}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-[#e8ecf5] px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#dbe2f0] px-5 text-sm font-semibold text-[#1a2a4a]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || values.dates.length === 0}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#0c29ab] px-5 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(12,41,171,0.25)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving
                ? 'Saving…'
                : `Save ${values.dates.length || ''} day${values.dates.length === 1 ? '' : 's'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
