import { STAFF_DIRECTORY, type StaffProfile } from '@/lib/staff-directory'
import type { EmployeeLeaveFormValues, EmployeeLeaveRecord } from '@/types/employee-leaves'

/** Employees that can have leave recorded against their profile. */
export type LeaveEmployeeOption = StaffProfile & { email: string }

/**
 * Returns the roster of employees available for leave tracking.
 */
export const getLeaveEmployeeOptions = (): LeaveEmployeeOption[] =>
  Object.entries(STAFF_DIRECTORY)
    .map(([email, profile]) => ({ email, ...profile }))
    .sort((a, b) => a.name.localeCompare(b.name))

/**
 * Empty form defaults for the add-leave modal.
 */
export const emptyEmployeeLeaveFormValues = (): EmployeeLeaveFormValues => ({
  employeeEmail: '',
  employeeName: '',
  dates: [],
  reason: '',
})

/**
 * Formats a YYYY-MM-DD date for display.
 * @param value - ISO date string
 */
export const formatLeaveDate = (value: string) => {
  const key = value.slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return value
  const date = new Date(`${key}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

/**
 * Returns current YYYY-MM for month filters.
 */
export const currentLeaveMonth = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

/**
 * Returns the current calendar year as a string.
 */
export const currentLeaveYear = () => String(new Date().getFullYear())

/**
 * Whether a leave date falls in a YYYY-MM month.
 * @param leaveDate - Record leave_date
 * @param yearMonth - YYYY-MM
 */
export const isLeaveInMonth = (leaveDate: string, yearMonth: string) =>
  leaveDate.slice(0, 7) === yearMonth

/**
 * Whether a leave date falls in a calendar year.
 * @param leaveDate - Record leave_date
 * @param year - YYYY
 */
export const isLeaveInYear = (leaveDate: string, year: string) =>
  leaveDate.slice(0, 4) === year

/**
 * Builds a sorted unique list of YYYY-MM-DD keys.
 * @param dates - Selected date strings
 */
export const normalizeLeaveDates = (dates: string[]) =>
  [...new Set(dates.map((date) => date.slice(0, 10)).filter(Boolean))].sort()

/**
 * Groups leave rows by employee email (lowercase).
 * @param records - Leave day rows
 */
export const groupLeavesByEmployee = (records: EmployeeLeaveRecord[]) => {
  const map = new Map<string, EmployeeLeaveRecord[]>()
  for (const record of records) {
    const key = record.employee_email.trim().toLowerCase()
    const list = map.get(key) || []
    list.push(record)
    map.set(key, list)
  }
  for (const list of map.values()) {
    list.sort((a, b) => a.leave_date.localeCompare(b.leave_date))
  }
  return map
}

/**
 * Builds day cells for a month grid calendar.
 * @param yearMonth - YYYY-MM
 */
export const buildMonthCalendarDays = (yearMonth: string) => {
  if (!/^\d{4}-\d{2}$/.test(yearMonth)) return []
  const [yearPart, monthPart] = yearMonth.split('-')
  const year = Number(yearPart)
  const monthIndex = Number(monthPart) - 1
  const first = new Date(year, monthIndex, 1)
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const startWeekday = first.getDay()
  const cells: Array<{ date: string | null; day: number | null }> = []

  for (let i = 0; i < startWeekday; i += 1) {
    cells.push({ date: null, day: null })
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${yearMonth}-${String(day).padStart(2, '0')}`
    cells.push({ date, day })
  }

  return cells
}

/**
 * Formats YYYY-MM as a long month label.
 * @param yearMonth - YYYY-MM
 */
export const formatLeaveMonthLabel = (yearMonth: string) => {
  if (!/^\d{4}-\d{2}$/.test(yearMonth)) return yearMonth
  const date = new Date(`${yearMonth}-01T00:00:00`)
  if (Number.isNaN(date.getTime())) return yearMonth
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}
