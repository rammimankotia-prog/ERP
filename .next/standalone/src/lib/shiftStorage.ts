import fs from 'fs'
import path from 'path'
import {
  getAllDataDirs,
  safeReadJsonFile,
  safeWriteJsonFile,
  writeToAllTiers,
  ensureDirExists
} from './persistentVault'

export interface ShiftRecord {
  id: string
  name: string
  type: string
  startTime: string
  endTime: string
  firstSlot?: string | null
  secondSlot?: string | null
  breakTime?: string | null
  graceMinutes: number
  branchId?: string
  createdAt?: string
  updatedAt?: string
  [key: string]: any
}

export type ShiftUnitKey = 'godwin' | 'delish-mama' | 'delish-gelato' | 'valken'

export function normalizeShiftUnit(branchOrUnit?: string | null): ShiftUnitKey {
  const val = String(branchOrUnit || '').trim().toLowerCase()
  if (val.includes('gelato') || val === 'branch-dmg' || val === 'dmg' || val === 'delish-gelato') {
    return 'delish-gelato'
  }
  if (val.includes('delish') || val === 'branch-dm' || val === 'dm' || val === 'delish-mama') {
    return 'delish-mama'
  }
  if (val.includes('valken') || val === 'branch-vk' || val === 'vk' || val === 'valken') {
    return 'valken'
  }
  return 'godwin'
}

export function unitKeyToBranchId(unit: ShiftUnitKey): string {
  if (unit === 'delish-mama') return 'branch-dm'
  if (unit === 'delish-gelato') return 'branch-dmg'
  if (unit === 'valken') return 'branch-vk'
  return 'mock-1'
}

function readDeletedShiftIds(): Set<string> {
  const deleted = new Set<string>()
  const allDirs = getAllDataDirs()
  for (const dir of allDirs) {
    for (const rel of ['deleted_shifts.json', path.join('shift_vault', 'deleted_shifts.json')]) {
      const list = safeReadJsonFile<string[]>(path.join(dir, rel), [])
      if (Array.isArray(list)) {
        list.forEach((id) => {
          if (id) deleted.add(String(id).trim())
        })
      }
    }
  }
  return deleted
}

function addDeletedShiftId(id: string): void {
  const cleanId = String(id).trim()
  if (!cleanId) return
  const deleted = readDeletedShiftIds()
  deleted.add(cleanId)
  const arr = Array.from(deleted)
  writeToAllTiers('deleted_shifts.json', arr)
  const allDirs = getAllDataDirs()
  for (const dir of allDirs) {
    const vDir = path.join(dir, 'shift_vault')
    ensureDirExists(vDir)
    safeWriteJsonFile(path.join(vDir, 'deleted_shifts.json'), arr)
  }
}

export const DEFAULT_SHIFTS: ShiftRecord[] = [
  {
    id: 'shift-1',
    name: 'Morning Shift',
    type: 'FIXED',
    startTime: '08:00',
    endTime: '20:00',
    graceMinutes: 15,
    branchId: 'mock-1'
  },
  {
    id: 'shift-afternoon',
    name: 'Afternoon Shift',
    type: 'FIXED',
    startTime: '13:00',
    endTime: '23:00',
    graceMinutes: 15,
    branchId: 'mock-1'
  },
  {
    id: 'shift-2',
    name: 'Break Shift',
    type: 'BREAK',
    startTime: '10:00',
    endTime: '22:00',
    firstSlot: '10:00 – 14:00',
    secondSlot: '18:00 – 22:00',
    breakTime: '14:00 – 18:00',
    graceMinutes: 15,
    branchId: 'mock-1'
  },
  {
    id: 'shift-3',
    name: 'Night Shift',
    type: 'NIGHT',
    startTime: '20:00',
    endTime: '08:00',
    graceMinutes: 20,
    branchId: 'mock-1'
  }
]

/**
 * Get all merged shifts across all persistent storage tiers and historical deployments.
 * Guarantees Morning Shift (08:00 - 20:00) and Afternoon Shift are never lost during git updates or redeploys.
 */
export function getMergedShifts(): ShiftRecord[] {
  const map = new Map<string, ShiftRecord>()
  const deletedIds = readDeletedShiftIds()

  const mergeShift = (s: any) => {
    if (!s || !s.id) return
    const key = String(s.id).trim()
    if (deletedIds.has(key)) return
    // Standard Morning Shift is 08:00 to 20:00 (8 AM - 8 PM)
    if (s.name === 'Morning Shift' && (s.startTime === '09:00' || s.endTime === '18:00')) {
      s.startTime = '08:00'
      s.endTime = '20:00'
    }
    const existing = map.get(key)

    if (!existing) {
      map.set(key, s)
    } else {
      // Prioritize the version with more recent updatedAt or customized time
      const existingUpdated = new Date(existing.updatedAt || '2000-01-01').getTime()
      const newUpdated = new Date(s.updatedAt || '2000-01-01').getTime()

      if (newUpdated >= existingUpdated) {
        map.set(key, { ...existing, ...s })
      } else {
        map.set(key, { ...s, ...existing })
      }
    }
  }

  const allDirs = getAllDataDirs()

  // 1. Read Primary and Backup files across all directories
  for (const dir of allDirs) {
    for (const filename of ['hr_shifts.json', 'hr_shifts_backup.json']) {
      const fPath = path.join(dir, filename)
      const list = safeReadJsonFile<any[]>(fPath, [])
      if (Array.isArray(list)) list.forEach(mergeShift)
    }
  }

  // 2. Read Master Vault files across all directories
  for (const dir of allDirs) {
    const mv = path.join(dir, 'shift_vault', 'master_shifts.json')
    const list = safeReadJsonFile<any[]>(mv, [])
    if (Array.isArray(list)) list.forEach(mergeShift)
  }

  // 3. Seed independent default shifts per unit if not deleted
  DEFAULT_SHIFTS.forEach((def) => {
    if (!deletedIds.has(def.id) && !map.has(def.id)) {
      map.set(def.id, { ...def, branchId: def.branchId || 'mock-1' })
    }
  })

  const extraUnits: ShiftUnitKey[] = ['delish-mama', 'delish-gelato', 'valken']
  for (const unit of extraUnits) {
    const bId = unitKeyToBranchId(unit)
    for (const def of DEFAULT_SHIFTS) {
      const scopedId = `${def.id}__${unit}`
      if (!deletedIds.has(scopedId) && !map.has(scopedId)) {
        map.set(scopedId, { ...def, id: scopedId, branchId: bId })
      }
    }
  }

  // Seed Delish Mama Regular Shift (10:00 AM - 01:00 AM) unless deleted
  const dmRegularId = 'shift-regular__delish-mama'
  if (!deletedIds.has(dmRegularId) && !map.has(dmRegularId)) {
    map.set(dmRegularId, {
      id: dmRegularId,
      name: 'Regular Shift',
      type: 'FIXED',
      startTime: '10:00',
      endTime: '01:00',
      firstSlot: null,
      secondSlot: null,
      breakTime: null,
      graceMinutes: 15,
      branchId: 'branch-dm',
    })
  }

  // Seed Delish Mama Gelato Straight Shift (10:00 AM - 01:00 AM) unless deleted
  const dmgStraightId = 'shift-straight__delish-gelato'
  if (!deletedIds.has(dmgStraightId) && !map.has(dmgStraightId)) {
    map.set(dmgStraightId, {
      id: dmgStraightId,
      name: 'Straight Shift',
      type: 'FIXED',
      startTime: '10:00',
      endTime: '01:00',
      firstSlot: null,
      secondSlot: null,
      breakTime: null,
      graceMinutes: 15,
      branchId: 'branch-dmg',
    })
  }

  const merged = Array.from(map.values())

  // Self-heal: Save merged list to all tiers so all files are in sync
  saveAllShifts(merged)
  return merged
}

/**
 * Save all shifts atomically across all storage tiers.
 */
export function saveAllShifts(shifts: ShiftRecord[]): void {
  writeToAllTiers('hr_shifts.json', shifts)
  const allDirs = getAllDataDirs()
  for (const dir of allDirs) {
    const vDir = path.join(dir, 'shift_vault')
    ensureDirExists(vDir)
    safeWriteJsonFile(path.join(vDir, 'master_shifts.json'), shifts)
  }
}

/**
 * Update an existing shift by id and persist across all tiers.
 */
export function updateShift(id: string, updates: Partial<ShiftRecord>): ShiftRecord | null {
  const shifts = getMergedShifts()
  const idx = shifts.findIndex(s => s.id === id)

  if (idx === -1) return null

  const updated: ShiftRecord = {
    ...shifts[idx],
    ...updates,
    updatedAt: new Date().toISOString()
  }

  shifts[idx] = updated
  saveAllShifts(shifts)
  return updated
}

/**
 * Create a new shift and persist across all tiers.
 */
export function createShift(newShift: ShiftRecord): ShiftRecord {
  const shifts = getMergedShifts()
  shifts.push({
    ...newShift,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  })
  saveAllShifts(shifts)
  return newShift
}

/**
 * Delete a shift by id.
 */
export function deleteShift(id: string): ShiftRecord[] {
  addDeletedShiftId(id)
  let shifts = getMergedShifts()
  shifts = shifts.filter(s => s.id !== id)
  saveAllShifts(shifts)
  return shifts
}

/**
 * Format a 24-hour time string ("20:00", "08:00") to 12-hour AM/PM ("8 PM", "8 AM", "8:30 AM")
 */
/**
 * Format a 24-hour time string ("20:00", "08:00") to 12-hour AM/PM ("8 PM", "8 AM", "8:30 AM")
 */
export function formatTime12Hour(time24: string): string {
  if (!time24 || typeof time24 !== 'string') return ''
  const trimmed = time24.trim()
  if (trimmed.toUpperCase() === 'OFF') return 'Weekly Off'
  const parts = trimmed.split(':')
  if (parts.length < 2) return trimmed
  const h = parseInt(parts[0], 10)
  const m = parts[1]
  if (isNaN(h)) return trimmed
  const ampm = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  const mClean = m.padStart(2, '0')
  return mClean === '00' ? `${h12} ${ampm}` : `${h12}:${mClean} ${ampm}`
}

/**
 * Detects whether a time string or pair of times represents night shift hours
 * (e.g. 20:00 - 08:00, 19:00 - 07:00, 21:00 - 09:00, 22:00 - 06:00, 8 PM - 8 AM)
 */
export function isNightShiftTime(startTime?: string, endTime?: string): boolean {
  if (!startTime && !endTime) return false
  const s = String(startTime || '').trim().toLowerCase()
  const e = String(endTime || '').trim().toLowerCase()

  if (s.includes('night') || e.includes('night')) return true
  if (s.includes('pm') && (e.includes('am') || e.includes('morning'))) return true

  // Standard 24h checks: Starts at 19:00 (7 PM) or later, or early morning 00:00 - 04:59
  const sParts = s.split(':')
  if (sParts.length >= 1) {
    const sHour = parseInt(sParts[0], 10)
    if (!isNaN(sHour)) {
      if (sHour >= 19 || (sHour >= 0 && sHour <= 4 && s !== '00:00' && e !== '')) return true
    }
  }

  // Cross-midnight: start hour is >= 18:00 and end hour is in early morning 05:00 - 09:00
  if (e) {
    const eParts = e.split(':')
    if (eParts.length >= 1) {
      const eHour = parseInt(eParts[0], 10)
      if (!isNaN(eHour) && (eHour >= 5 && eHour <= 9)) {
        const sHour = parseInt(s.split(':')[0], 10)
        if (!isNaN(sHour) && sHour >= 18) return true
      }
    }
  }

  return false
}

/**
 * Checks whether an employee's profile is configured as a Night Shift employee
 */
export function isEmployeeProfileNight(emp: any): boolean {
  if (!emp) return false

  if (emp.isNightShift === true) return true

  const sName = (emp.shiftName || emp.shift || emp.shiftType || '').toString().toLowerCase()
  if (sName.includes('night')) return true
  if (emp.selectedShift === 'NIGHT') return true

  // Check if primary configured hours are night shift hours
  const mTime = (emp.morningTime || emp.startTime || '').trim()
  const eTime = (emp.eveningTime || emp.endTime || '').trim()
  if (isNightShiftTime(mTime, eTime)) return true

  return false
}

/**
 * Returns human-friendly shift timing label, e.g. "8 PM to 8 AM (Night Shift)" or "9 AM to 6 PM (Morning Shift)"
 */
export function formatShiftTimingLabel(startTime: string, endTime: string, shiftName?: string): string {
  if (!startTime || !endTime || startTime === 'OFF' || endTime === 'OFF' || shiftName === 'Weekly Off' || shiftName === 'OFF') {
    return '🏖️ Weekly Off'
  }
  const start12 = formatTime12Hour(startTime)
  const end12 = formatTime12Hour(endTime)
  const timeSpan = `${start12} to ${end12}` // e.g. "8 PM to 8 AM"
  const label = shiftName && !shiftName.toLowerCase().includes('default') && !shiftName.toLowerCase().includes('fixed')
    ? ` (${shiftName})`
    : ''
  return `${timeSpan}${label}`
}

/**
 * Resolve an employee's exact shift for a given date (defaults to today in IST).
 * Inspects monthly roster first (where shifts may be swapped or rotated).
 * Falls back to the employee's configured profile morningTime / eveningTime.
 */
export function getEmployeeRosterShift(
  emp: any,
  dateStr?: string
): {
  startTime: string
  endTime: string
  shiftName: string
  formatted12H: string
  isNightShift: boolean
  isOff: boolean
  isShiftSwapped: boolean
  shiftChangeNotice: string | null
  shiftInstruction: string | null
} {
  try {
    const todayIST = dateStr || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
    const [yStr, mStr, dStr] = todayIST.split('-')
    const year = parseInt(yStr, 10)
    const month = parseInt(mStr, 10) - 1 // 0-indexed month (0 = Jan, 8 = Sep)
    const dayNum = parseInt(dStr, 10)

    const allDirs = getAllDataDirs()
    let roster: Record<string, Record<string, string>> = {}

    for (const dir of allDirs) {
      const rosterFile = path.join(dir, `hr_roster_${year}_${month}.json`)
      const data = safeReadJsonFile<Record<string, Record<string, string>>>(rosterFile, {})
      if (data && Object.keys(data).length > 0) {
        roster = data
        break
      }
    }

    const empId = emp?.id
    const empCode = emp?.employeeId
    const fullNameLower = `${emp?.firstName || ''} ${emp?.lastName || ''} ${emp?.name || ''}`.toLowerCase()
    const isSmitaTamang =
      empId === 'emp-1789894008834' ||
      empCode === 'CB-1001' ||
      fullNameLower.includes('smita tamang') ||
      (emp?.email && String(emp.email).toLowerCase().includes('smita.tamang'))

    const empRoster = (empId && roster[empId]) || (empCode && roster[empCode]) || {}
    const assignedShiftName: string = empRoster[dayNum] || empRoster[String(dayNum)] || ''

    // Smita Tamang is always in shift 8 AM to 6 PM (08:00 - 18:00)
    if (isSmitaTamang) {
      if (assignedShiftName === 'OFF') {
        return {
          startTime: 'OFF',
          endTime: 'OFF',
          shiftName: 'Weekly Off',
          formatted12H: '🏖️ Weekly Off',
          isNightShift: false,
          isOff: true,
          isShiftSwapped: false,
          shiftChangeNotice: '🏖️ Weekly Off Today',
          shiftInstruction: 'Today is scheduled as Weekly Off in duty roster.',
        }
      }
      return {
        startTime: '08:00',
        endTime: '18:00',
        shiftName: 'Morning Shift',
        formatted12H: formatShiftTimingLabel('08:00', '18:00', 'Morning Shift'),
        isNightShift: false,
        isOff: false,
        isShiftSwapped: false,
        shiftChangeNotice: null,
        shiftInstruction: null,
      }
    }

    const isProfileDefaultNight = isEmployeeProfileNight(emp)

    // Base profile timings
    const baseDayStart = emp?.dayShiftStart || (isProfileDefaultNight ? '09:00' : (emp?.morningTime || '09:00'))
    const baseDayEnd = emp?.dayShiftEnd || (isProfileDefaultNight ? '18:00' : (emp?.eveningTime || '18:00'))
    const baseNightStart = emp?.nightShiftStart || (isProfileDefaultNight ? (emp?.morningTime || '20:00') : '20:00')
    const baseNightEnd = emp?.nightShiftEnd || (isProfileDefaultNight ? (emp?.eveningTime || '08:00') : '08:00')

    if (assignedShiftName) {
      const allShifts = getMergedShifts()
      const matched = allShifts.find((s: any) =>
        (s.name && s.name.trim().toLowerCase() === assignedShiftName.trim().toLowerCase()) ||
        (s.id && s.id.trim().toLowerCase() === assignedShiftName.trim().toLowerCase())
      )

      if (assignedShiftName === 'Night Shift' || (matched && (matched.type === 'NIGHT' || matched.name.toLowerCase().includes('night')))) {
        const sTime = baseNightStart || matched?.startTime || '20:00'
        const eTime = baseNightEnd || matched?.endTime || '08:00'
        const isSwapped = !isProfileDefaultNight
        return {
          startTime: sTime,
          endTime: eTime,
          shiftName: 'Night Shift',
          formatted12H: formatShiftTimingLabel(sTime, eTime, 'Night Shift'),
          isNightShift: true,
          isOff: false,
          isShiftSwapped: isSwapped,
          shiftChangeNotice: isSwapped ? `🌙 Swapped to Night Shift (${formatTime12Hour(sTime)} – ${formatTime12Hour(eTime)})` : null,
          shiftInstruction: isSwapped ? `Shift changed to Night Duty (${formatTime12Hour(sTime)} – ${formatTime12Hour(eTime)}). Reporting time is ${formatTime12Hour(sTime)}.` : null,
        }
      }

      // If assignedShiftName is Morning Shift:
      // Respect Morning Shift even if employee profile default was Night Shift (flexible duty)
      if (assignedShiftName === 'Morning Shift' || (matched && (matched.name.toLowerCase().includes('morning') || matched.name.toLowerCase().includes('day')))) {
        const sTime = emp?.dayShiftStart || (!isProfileDefaultNight ? (emp?.morningTime || '08:00') : '08:00') || (matched?.startTime) || '08:00'
        const eTime = emp?.dayShiftEnd || (!isProfileDefaultNight ? (emp?.eveningTime || '20:00') : '20:00') || (matched?.endTime) || '20:00'
        const isSwapped = isProfileDefaultNight
        return {
          startTime: sTime,
          endTime: eTime,
          shiftName: 'Morning Shift',
          formatted12H: formatShiftTimingLabel(sTime, eTime, 'Morning Shift'),
          isNightShift: false,
          isOff: false,
          isShiftSwapped: isSwapped,
          shiftChangeNotice: isSwapped ? `☀️ Swapped to Day Shift (${formatTime12Hour(sTime)} – ${formatTime12Hour(eTime)})` : null,
          shiftInstruction: isSwapped ? `Shift changed to Day Duty. Reporting time is ${formatTime12Hour(sTime)}.` : null,
        }
      }

      // If assignedShiftName is Double Duty:
      // Supports both Day Shift & Night Shift consecutive duties in 24 hours
      if (assignedShiftName === 'Double Duty' || assignedShiftName.toLowerCase().includes('double')) {
        const curHourIST = parseInt(
          new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false }).format(new Date()),
          10
        )
        const isNightPhase = (curHourIST >= 19 || curHourIST < 6)
        const sTime = isNightPhase ? (baseNightStart || '20:00') : (baseDayStart || '08:00')
        const eTime = isNightPhase ? (baseNightEnd || '08:00') : (baseDayEnd || '20:00')
        return {
          startTime: sTime,
          endTime: eTime,
          shiftName: 'Double Duty',
          formatted12H: `⚡ Double Duty (Day 08:00-20:00 + Night 20:00-08:00)`,
          isNightShift: isNightPhase,
          isOff: false,
          isShiftSwapped: true,
          shiftChangeNotice: `⚡ Double Duty Assigned (Day + Night Shift Active)`,
          shiftInstruction: `Double Duty: Active phase reporting at ${formatTime12Hour(sTime)}.`,
        }
      }

      if (assignedShiftName === 'Afternoon Shift') {
        const sTime = matched?.startTime || '13:00'
        const eTime = matched?.endTime || '23:00'
        return {
          startTime: sTime,
          endTime: eTime,
          shiftName: 'Afternoon Shift',
          formatted12H: formatShiftTimingLabel(sTime, eTime, 'Afternoon Shift'),
          isNightShift: false,
          isOff: false,
          isShiftSwapped: true,
          shiftChangeNotice: `🌆 Swapped to Afternoon Shift (${formatTime12Hour(sTime)} – ${formatTime12Hour(eTime)})`,
          shiftInstruction: `Shift changed to Afternoon Duty. Reporting time is ${formatTime12Hour(sTime)}.`,
        }
      }

      if (assignedShiftName === 'Break Shift') {
        const sTime = matched?.startTime || '10:00'
        const eTime = matched?.endTime || '22:00'
        return {
          startTime: sTime,
          endTime: eTime,
          shiftName: 'Break Shift',
          formatted12H: formatShiftTimingLabel(sTime, eTime, 'Break Shift'),
          isNightShift: false,
          isOff: false,
          isShiftSwapped: true,
          shiftChangeNotice: `☕ Swapped to Break Shift (${formatTime12Hour(sTime)} – ${formatTime12Hour(eTime)})`,
          shiftInstruction: `Shift changed to Break Shift duty. Reporting time is ${formatTime12Hour(sTime)}.`,
        }
      }

      if (assignedShiftName === 'OFF') {
        return {
          startTime: 'OFF',
          endTime: 'OFF',
          shiftName: 'Weekly Off',
          formatted12H: '🏖️ Weekly Off',
          isNightShift: false,
          isOff: true,
          isShiftSwapped: false,
          shiftChangeNotice: '🏖️ Weekly Off Today',
          shiftInstruction: 'Today is scheduled as Weekly Off in duty roster.',
        }
      }

      if (matched) {
        const isMorningOrDay = matched.name && (matched.name.toLowerCase().includes('morning') || matched.name.toLowerCase().includes('day'))
        const sTime = (isMorningOrDay ? (emp?.dayShiftStart || emp?.morningTime) : null) || matched.startTime || '08:00'
        const eTime = (isMorningOrDay ? (emp?.dayShiftEnd || emp?.eveningTime) : null) || matched.endTime || '20:00'
        const isNight = matched.type === 'NIGHT' || isNightShiftTime(sTime, eTime) || matched.name.toLowerCase().includes('night')
        return {
          startTime: sTime,
          endTime: eTime,
          shiftName: matched.name || assignedShiftName,
          formatted12H: formatShiftTimingLabel(sTime, eTime, matched.name || assignedShiftName),
          isNightShift: isNight,
          isOff: false,
          isShiftSwapped: false,
          shiftChangeNotice: null,
          shiftInstruction: null,
        }
      }
    }

    // Fall back to employee individual configured timings (no roster override)
    if (isProfileDefaultNight) {
      return {
        startTime: baseNightStart,
        endTime: baseNightEnd,
        shiftName: 'Night Shift',
        formatted12H: formatShiftTimingLabel(baseNightStart, baseNightEnd, 'Night Shift'),
        isNightShift: true,
        isOff: false,
        isShiftSwapped: false,
        shiftChangeNotice: null,
        shiftInstruction: null,
      }
    }

    const sTime = (emp?.morningTime && String(emp.morningTime).trim()) || baseDayStart
    const eTime = (emp?.eveningTime && String(emp.eveningTime).trim()) || baseDayEnd
    const isNight = isNightShiftTime(sTime, eTime)
    const fallbackShiftName = isNight
      ? 'Night Shift'
      : sTime === '13:00'
      ? 'Afternoon Shift'
      : sTime === '10:00' && eTime === '22:00'
      ? 'Break Shift'
      : 'Morning Shift'

    return {
      startTime: sTime,
      endTime: eTime,
      shiftName: fallbackShiftName,
      formatted12H: formatShiftTimingLabel(sTime, eTime, fallbackShiftName),
      isNightShift: isNight,
      isOff: false,
      isShiftSwapped: false,
      shiftChangeNotice: null,
      shiftInstruction: null,
    }
  } catch {
    const isNight = isEmployeeProfileNight(emp)
    const sTime = isNight ? (emp?.nightShiftStart || emp?.morningTime || '20:00') : (emp?.morningTime || '09:00')
    const eTime = isNight ? (emp?.nightShiftEnd || emp?.eveningTime || '08:00') : (emp?.eveningTime || '18:00')
    const fallbackShiftName = isNight ? 'Night Shift' : 'Morning Shift'
    return {
      startTime: sTime,
      endTime: eTime,
      shiftName: fallbackShiftName,
      formatted12H: formatShiftTimingLabel(sTime, eTime, fallbackShiftName),
      isNightShift: isNight,
      isOff: false,
      isShiftSwapped: false,
      shiftChangeNotice: null,
      shiftInstruction: null,
    }
  }
}

/**
 * Update an employee's shift in the monthly duty roster and persist across all storage tiers.
 * If employee has both id and employeeId (or if an altKey is passed), it syncs both keys.
 */
export function updateEmployeeRosterShift(
  empIdOrCode: string,
  dateStr: string,
  newShiftName: string,
  altKey?: string
): boolean {
  try {
    const [yStr, mStr, dStr] = dateStr.split('-')
    const year = parseInt(yStr, 10)
    const month = parseInt(mStr, 10) - 1 // 0-indexed month
    const dayNum = parseInt(dStr, 10)

    if (isNaN(year) || isNaN(month) || isNaN(dayNum)) return false

    const allDirs = getAllDataDirs()
    let roster: Record<string, Record<string, string>> = {}
    const filename = `hr_roster_${year}_${month}.json`

    for (const dir of allDirs) {
      const rosterFile = path.join(dir, filename)
      const data = safeReadJsonFile<Record<string, Record<string, string>>>(rosterFile, {})
      if (data && Object.keys(data).length > 0) {
        roster = data
        break
      }
    }

    const keysToUpdate = [empIdOrCode]
    if (altKey && altKey !== empIdOrCode) keysToUpdate.push(altKey)

    for (const k of keysToUpdate) {
      if (!k) continue
      if (!roster[k]) roster[k] = {}
      roster[k][dayNum] = newShiftName
      roster[k][String(dayNum)] = newShiftName
    }

    writeToAllTiers(filename, roster)
    return true
  } catch (err) {
    console.error('Failed to update employee roster shift:', err)
    return false
  }
}

