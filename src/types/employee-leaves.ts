/** One leave day stored for an employee. */
export interface EmployeeLeaveRecord {
  id: string
  employee_email: string
  employee_name: string
  leave_date: string
  reason: string | null
  created_at: string
  updated_at: string
  created_by: string | null
}

/** Form values for adding leave days via the multi-select calendar. */
export interface EmployeeLeaveFormValues {
  employeeEmail: string
  employeeName: string
  dates: string[]
  reason: string
}

/** Aggregated leave summary for one employee in the active period filters. */
export interface EmployeeLeaveSummary {
  email: string
  name: string
  designation: string
  monthlyCount: number
  yearlyCount: number
  leaves: EmployeeLeaveRecord[]
}
