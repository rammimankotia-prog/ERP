import { NextRequest, NextResponse } from 'next/server'
import { getAllEmployees } from '@/lib/employeeData'
import { getMergedAttendance, findActiveAttendanceForEmployee } from '@/lib/attendanceStorage'
import { getEmployeeRosterShift, formatShiftTimingLabel } from '@/lib/shiftStorage'
import {
  resolveEmployeeBranch,
  isEmployeeInAllowedBranches,
  hotelBranchPriority,
  parseAllowedBranchesParam,
} from '@/lib/unitAccess'

export const dynamic = 'force-dynamic'

function getAllowedBranchesFromRequest(req: NextRequest): string[] | null {
  const param = req.nextUrl.searchParams.get('allowedBranches')
  const fromQuery = parseAllowedBranchesParam(param)
  if (fromQuery) return fromQuery

  for (const cookieName of ['kiosk_employee', 'GODWIN_LOGGED_IN_USER']) {
    try {
      const cookieVal = req.cookies.get(cookieName)?.value
      if (cookieVal) {
        const parsed = JSON.parse(decodeURIComponent(cookieVal))
        if (Array.isArray(parsed?.allowedBranches) && parsed.allowedBranches.length > 0) {
          return parsed.allowedBranches
        }
        const id = String(parsed?.id || parsed?.employeeId || '').toLowerCase().trim()
        const email = String(parsed?.email || parsed?.username || '').toLowerCase().trim()
        if (id === 'sec-vk' || email === 'sec-vk@godwinhotels.com' || parsed?.branchId === 'branch-vk') {
          return ['branch-vk']
        }
        if (id === 'sec-dmg' || email === 'sec-dmg@godwinhotels.com' || parsed?.branchId === 'branch-dmg') {
          return ['branch-dmg']
        }
        if (id === 'sec-dm' || email === 'sec-dm@godwinhotels.com' || parsed?.branchId === 'branch-dm') {
          return ['branch-dm']
        }
        if (id === 'sec-001' || email === 'sec@godwinhotels.com' || parsed?.role === 'Security Guard') {
          return ['branch-gg', 'branch-gd', 'branch-ig', 'branch-cb']
        }
      }
    } catch {}
  }
  return null
}

export async function GET(req: NextRequest) {
  try {
    const allowedBranches = getAllowedBranchesFromRequest(req)
    const employees = await getAllEmployees()
    const allAttendance = getMergedAttendance()
    const todayIST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())

    const activeList = employees
      .filter(e => (e.status === 'ACTIVE' || !e.status) && isEmployeeInAllowedBranches(e, allowedBranches))
      .map(emp => {
        const empIdNorm = (emp.employeeId || emp.id || '').trim().toUpperCase()
        const idAliases = new Set<string>([empIdNorm])
        if (emp.id) idAliases.add(emp.id.trim().toUpperCase())
        if (emp.employeeId) idAliases.add(emp.employeeId.trim().toUpperCase())

        // Dynamically resolve today's shift from roster (including Night Shift: 7 PM to 7 AM or 8 PM to 8 AM)
        const rosterShift = getEmployeeRosterShift(emp, todayIST)

        // Resolve active attendance record (including ongoing cross-midnight Night Shift from yesterday)
        const todayRecord = findActiveAttendanceForEmployee(
          allAttendance,
          idAliases,
          todayIST,
          rosterShift.isNightShift
        )

        const { branchId: resolvedBranchId, branchName } = resolveEmployeeBranch(emp)

        const effectiveStart = todayRecord?.scheduledTime || rosterShift.startTime
        const effectiveEnd = todayRecord?.scheduledOutTime || rosterShift.endTime

        return {
          id: emp.id,
          employeeId: emp.employeeId || emp.id,
          firstName: emp.firstName,
          lastName: emp.lastName,
          email: emp.email,
          contactNo: emp.contactNo,
          designation: emp.designation || 'Staff',
          department: typeof emp.department === 'object' ? (emp.department?.name || 'General') : (emp.department || emp.departmentId || 'General'),
          branch: branchName,
          branchId: resolvedBranchId,
          morningTime: effectiveStart,
          eveningTime: effectiveEnd,
          shiftName: todayRecord?.shiftName || rosterShift.shiftName,
          shiftDisplay: todayRecord?.shiftName
            ? (todayRecord.shiftName === 'Night Shift'
                ? `🌙 ${formatShiftTimingLabel(effectiveStart, effectiveEnd, 'Night Shift')}`
                : todayRecord.shiftName === 'Double Duty'
                ? '⚡ Double Duty (Day + Night Shift)'
                : rosterShift.formatted12H)
            : rosterShift.formatted12H,
          isNightShift: todayRecord?.shiftName ? todayRecord.shiftName === 'Night Shift' : rosterShift.isNightShift,
          isOff: rosterShift.isOff,
          isShiftSwapped: rosterShift.isShiftSwapped,
          shiftChangeNotice: rosterShift.shiftChangeNotice,
          shiftInstruction: rosterShift.shiftInstruction,
          dayShiftStart: emp.dayShiftStart || '09:00',
          dayShiftEnd: emp.dayShiftEnd || '18:00',
          nightShiftStart: emp.nightShiftStart || '20:00',
          nightShiftEnd: emp.nightShiftEnd || '08:00',
          photo: emp.photo || null,
          gender: emp.gender || 'Male',
          checkedIn: !!(todayRecord && todayRecord.punchIn),
          checkedOut: !!(todayRecord && todayRecord.punchOut),
          punchInTime: todayRecord?.punchIn || null,
          punchOutTime: todayRecord?.punchOut || null,
          punchInMode: todayRecord?.punchInMode || null,
          punchOutMode: todayRecord?.punchOutMode || null,
          isDoubleDuty: !!(todayRecord && todayRecord.isDoubleDuty),
          doubleDutyIn: todayRecord?.doubleDutyIn || null,
          doubleDutyOut: todayRecord?.doubleDutyOut || null,
          doubleDutyShift: todayRecord?.doubleDutyShift || null,
          doubleDutyMinutes: todayRecord?.doubleDutyMinutes || null,
        }
      })

    // Sort by Duty Roster & Shift Timing:
    // 1. Working staff before Weekly Off
    // 2. Chronological shift in-time (08:00, 09:00, 09:30, 10:00, 13:00, 19:00, 20:00)
    // 3. Checked In / Active on Shift first
    // 4. Hotel branch priority (Grand Godwin, Godwin Deluxe, Indian Grill, Cafe Brownie)
    // 5. Employee ID
    const parseTimeMins = (t?: string) => {
      if (!t) return 9999
      const tr = String(t).trim()
      if (tr.toUpperCase() === 'OFF') return 9999
      const parts = tr.split(':')
      if (parts.length >= 2) {
        const h = parseInt(parts[0], 10)
        const m = parseInt(parts[1], 10)
        if (!isNaN(h) && !isNaN(m)) return h * 60 + m
      }
      return 9999
    }

    activeList.sort((a, b) => {
      // 1. Working staff before Weekly Off
      const offA = a.isOff || a.morningTime === 'OFF' ? 1 : 0
      const offB = b.isOff || b.morningTime === 'OFF' ? 1 : 0
      if (offA !== offB) return offA - offB

      // 2. Chronological shift in-time
      const tA = parseTimeMins(a.morningTime)
      const tB = parseTimeMins(b.morningTime)
      if (tA !== tB) return tA - tB

      // 3. Checked In / Active on Shift first
      const inA = a.checkedIn && !a.checkedOut ? 0 : 1
      const inB = b.checkedIn && !b.checkedOut ? 0 : 1
      if (inA !== inB) return inA - inB

      // 4. Hotel branch priority
      const pA = hotelBranchPriority(a.branch)
      const pB = hotelBranchPriority(b.branch)
      if (pA !== pB) return pA - pB

      const bCompare = a.branch.localeCompare(b.branch)
      if (bCompare !== 0) return bCompare
      return (a.employeeId || '').localeCompare(b.employeeId || '')
    })

    return NextResponse.json({ success: true, employees: activeList })
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to fetch kiosk employees' }, { status: 500 })
  }
}
