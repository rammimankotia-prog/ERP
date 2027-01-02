/**
 * Shared employee helper used by all HR API routes.
 * Single source of truth: Prisma DB first, JSON files merged/fallback.
 * Integrated with indestructible persistentVault.
 * Deleted employees are always excluded.
 */
import fs from 'fs'
import path from 'path'
import { PrismaClient } from '@prisma/client'
import {
  getAllDataDirs,
  safeReadJsonFile,
  safeWriteJsonFile,
  writeToAllTiers,
  ensureDirExists
} from './persistentVault'
import { isNightShiftTime } from './shiftStorage'
import { SEEDED_DELISH_EMPLOYEES } from './seededEmployees'
import { resolveEmployeeBranch, BRANCH_DEFINITIONS } from './unitAccess'

const prisma = new PrismaClient()

export function getDeletedEmployeeKeys(): string[] {
  const allDirs = getAllDataDirs()
  const keysSet = new Set<string>()

  for (const dir of allDirs) {
    const filePath = path.join(dir, 'deleted_employees.json')
    const list = safeReadJsonFile<any[]>(filePath, [])
    if (Array.isArray(list)) {
      list.forEach(k => keysSet.add(String(k).toLowerCase().trim()))
    }
  }

  return Array.from(keysSet)
}

export function isEmployeeDeleted(emp: any, deletedKeys: string[]): boolean {
  const id = (emp.id || '').toLowerCase().trim()
  const empId = (emp.employeeId || '').toLowerCase().trim()
  const email = (emp.email || '').toLowerCase().trim()
  return (
    (id !== '' && deletedKeys.includes(id)) ||
    (empId !== '' && deletedKeys.includes(empId)) ||
    (email !== '' && deletedKeys.includes(email))
  )
}

export function unmarkEmployeeDeleted(keys: string[]): void {
  try {
    const existing = getDeletedEmployeeKeys()
    const toRemove = new Set(keys.map(k => String(k).toLowerCase().trim()).filter(Boolean))
    const filtered = existing.filter(k => !toRemove.has(k))
    writeToAllTiers('deleted_employees.json', filtered)
  } catch {}
}

export function getDeactivatedEmployeeKeys(): string[] {
  const allDirs = getAllDataDirs()
  const keysSet = new Set<string>()

  for (const dir of allDirs) {
    const filePath = path.join(dir, 'deactivated_employees.json')
    const list = safeReadJsonFile<any[]>(filePath, [])
    if (Array.isArray(list)) {
      list.forEach(k => keysSet.add(String(k).toLowerCase().trim()))
    }
  }

  return Array.from(keysSet)
}

export function isEmployeeDeactivated(emp: any, deactivatedKeys: string[]): boolean {
  const id = (emp.id || '').toLowerCase().trim()
  const empId = (emp.employeeId || '').toLowerCase().trim()
  const email = (emp.email || '').toLowerCase().trim()
  return (
    (id !== '' && deactivatedKeys.includes(id)) ||
    (empId !== '' && deactivatedKeys.includes(empId)) ||
    (email !== '' && deactivatedKeys.includes(email))
  )
}

export function markEmployeeDeactivated(keys: string[]): void {
  try {
    const existing = getDeactivatedEmployeeKeys()
    const toAdd = keys.map(k => String(k).toLowerCase().trim()).filter(Boolean)
    const merged = Array.from(new Set([...existing, ...toAdd]))
    writeToAllTiers('deactivated_employees.json', merged)
  } catch {}
}

export function unmarkEmployeeDeactivated(keys: string[]): void {
  try {
    const existing = getDeactivatedEmployeeKeys()
    const toRemove = new Set(keys.map(k => String(k).toLowerCase().trim()).filter(Boolean))
    const filtered = existing.filter(k => !toRemove.has(k))
    writeToAllTiers('deactivated_employees.json', filtered)
  } catch {}
}

export function getPasswordOverrides(): Record<string, { password: string; updatedAt: string }> {
  const merged: Record<string, { password: string; updatedAt: string }> = {}
  const allDirs = getAllDataDirs()
  for (const dir of allDirs) {
    const data = safeReadJsonFile<Record<string, { password: string; updatedAt: string }>>(
      path.join(dir, 'employee_passwords.json'),
      {}
    )
    if (data && typeof data === 'object') {
      for (const [k, v] of Object.entries(data)) {
        if (!v || !v.password) continue
        const keyLower = k.toLowerCase().trim()
        const existing = merged[keyLower]
        const existingTime = existing?.updatedAt ? new Date(existing.updatedAt).getTime() : 0
        const newTime = v.updatedAt ? new Date(v.updatedAt).getTime() : 0
        if (!existing || newTime >= existingTime) {
          merged[keyLower] = v
        }
      }
    }
  }
  return merged
}

export async function saveEmployeePassword(keys: string[], newPassword: string): Promise<void> {
  const now = new Date().toISOString()
  const cleanKeys = keys.map(k => String(k || '').toLowerCase().trim()).filter(Boolean)

  // 1. Save to dedicated employee_passwords.json across all tiers
  const overrides = getPasswordOverrides()
  for (const k of cleanKeys) {
    overrides[k] = { password: newPassword, updatedAt: now }
  }
  writeToAllTiers('employee_passwords.json', overrides)

  // 2. Update hr_employees.json and hr_employees_backup.json across all tiers
  const keySet = new Set(cleanKeys)
  const allDirs = getAllDataDirs()
  let updatedList: any[] | null = null
  for (const dir of allDirs) {
    for (const filename of ['hr_employees.json', 'hr_employees_backup.json']) {
      const f = path.join(dir, filename)
      const list = safeReadJsonFile<any[]>(f, [])
      if (Array.isArray(list) && list.length > 0) {
        let changed = false
        for (let i = 0; i < list.length; i++) {
          const e = list[i]
          const eId = String(e.id || '').toLowerCase().trim()
          const eCode = String(e.employeeId || '').toLowerCase().trim()
          const eMail = String(e.email || '').toLowerCase().trim()
          if (keySet.has(eId) || keySet.has(eCode) || keySet.has(eMail)) {
            list[i] = { ...e, password: newPassword, updatedAt: now }
            changed = true
          }
        }
        if (changed) {
          safeWriteJsonFile(f, list)
          if (!updatedList && filename === 'hr_employees.json') updatedList = list
        }
      }
    }
  }
  if (updatedList) {
    writeToAllTiers('hr_employees.json', updatedList)
  }

  // 3. Try updating Prisma DB if password column exists
  try {
    await (prisma.employee as any).updateMany({
      where: {
        OR: cleanKeys.map(k => ({ employeeId: { equals: k, mode: 'insensitive' } })),
      },
      data: { password: newPassword },
    })
  } catch {}
}

/**
 * Returns ALL active employees, normalized and unified across Prisma DB,
 * permanent external vault, historical build folders, and local data files.
 * - Queries Prisma DB (if reachable).
 * - Merges with all JSON files across all tiers so no employee is ever missed.
 * - Always excludes employees in deleted_employees.json.
 * - Respects deactivated_employees.json so deactivated staff never resurrect as ACTIVE.
 */
export async function getAllEmployees(): Promise<any[]> {
  const deletedKeys = getDeletedEmployeeKeys()
  const deactivatedKeys = getDeactivatedEmployeeKeys()
  const map = new Map<string, any>()

  // 1. Prisma DB (production source of truth when configured)
  try {
    const dbEmployees = await prisma.employee.findMany({
      include: { branch: true, department: true },
      orderBy: { firstName: 'asc' },
    })
    if (dbEmployees && dbEmployees.length > 0) {
      for (const e of dbEmployees) {
        if (isEmployeeDeleted(e, deletedKeys)) continue
        const key = (e.employeeId || e.id || '').toUpperCase().trim()
        if (key) {
          const isNight = (e as any).isNightShift === true || (e as any).selectedShift === 'NIGHT' || isNightShiftTime(e.morningTime || undefined, e.eveningTime || undefined)
          const defaultNightStart = '20:00'
          const defaultNightEnd = '08:00'
          map.set(key, {
            id: e.id,
            employeeId: e.employeeId || e.id,
            firstName: e.firstName,
            lastName: e.lastName,
            email: (e as any).email || '',
            password: (e as any).password || '',
            contactNo: e.contactNo || '',
            gender: (e as any).gender || 'Other',
            employmentType: (e as any).employmentType || 'PERMANENT',
            designation: e.designation || 'Staff',
            department: e.department || null,
            departmentId: e.departmentId || null,
            branch: e.branch || null,
            branchId: e.branchId || null,
            morningTime: isNight ? ((e as any).nightShiftStart || (isNightShiftTime(e.morningTime || undefined, e.eveningTime || undefined) ? e.morningTime : null) || defaultNightStart) : (e.morningTime || '09:00'),
            eveningTime: isNight ? ((e as any).nightShiftEnd || (isNightShiftTime(e.morningTime || undefined, e.eveningTime || undefined) ? e.eveningTime : null) || defaultNightEnd) : (e.eveningTime || '18:00'),
            dayShiftStart: (e as any).dayShiftStart || e.morningTime || '09:00',
            dayShiftEnd: (e as any).dayShiftEnd || e.eveningTime || '18:00',
            nightShiftStart: (e as any).nightShiftStart || (isNight ? ((isNightShiftTime(e.morningTime || undefined, e.eveningTime || undefined) ? e.morningTime : null) || defaultNightStart) : '20:00'),
            nightShiftEnd: (e as any).nightShiftEnd || (isNight ? ((isNightShiftTime(e.morningTime || undefined, e.eveningTime || undefined) ? e.eveningTime : null) || defaultNightEnd) : '08:00'),
            swapShiftEligible: (e as any).swapShiftEligible !== false,
            isNightShift: isNight,
            shiftName: (e as any).shiftName || (isNight ? 'Night Shift' : 'Morning Shift'),
            shiftType: (e as any).shiftType || (isNight ? 'NIGHT' : undefined),
            selectedShift: (e as any).selectedShift || (isNight ? 'NIGHT' : undefined),
            status: isEmployeeDeactivated(e, deactivatedKeys) ? 'RESIGNED' : (e.status || 'ACTIVE'),
            updatedAt: (e as any).updatedAt || null,
            role: (e as any).role || 'Employee',
            baseSalary: (e as any).baseSalary || 0,
            doj: (e as any).doj || new Date(),
            photo: (e as any).photo || null,
            address: (e as any).address || '',
            emergencyContact: (e as any).emergencyContact || '',
            offDays: (e as any).offDays || [],
          })
        }
      }
    }
  } catch {
    // Prisma unavailable — fall through to indestructible persistent storage
  }

  // 2. Indestructible JSON multi-tier merge (reads permanent external vault, sibling versions, and local)
  // JSON is treated as ground truth for status changes: if JSON has a newer updatedAt than Prisma,
  // override the Prisma record's status (and other mutable fields) with the JSON version.
  const allDirs = getAllDataDirs()
  for (const dir of allDirs) {
    for (const filename of ['hr_employees.json', 'hr_employees_backup.json']) {
      const f = path.join(dir, filename)
      const list = safeReadJsonFile<any[]>(f, [])
      if (Array.isArray(list)) {
        for (const emp of list) {
          const key = (emp.employeeId || emp.id || '').toUpperCase().trim()
          if (!key || isEmployeeDeleted(emp, deletedKeys)) continue

          const isDeactivated = isEmployeeDeactivated(emp, deactivatedKeys)
          const empStatus = isDeactivated
            ? 'RESIGNED'
            : (emp.status === 'TERMINATED' ? 'TERMINATED' : (emp.status || 'ACTIVE'))

          const mTime = (emp.morningTime || '').trim()
          const eTime = (emp.eveningTime || '').trim()
          const defaultNightStart = '20:00'
          const defaultNightEnd = '08:00'
          const isNight = emp.isNightShift === true ||
            (emp.shiftName && String(emp.shiftName).toLowerCase().includes('night')) ||
            emp.selectedShift === 'NIGHT' ||
            isNightShiftTime(mTime, eTime)

          if (!map.has(key)) {
            // Employee not in Prisma — add from JSON
            map.set(key, {
              ...emp,
              id: emp.id || key,
              employeeId: emp.employeeId || key,
              morningTime: emp.morningTime || (isNight ? (emp.nightShiftStart || defaultNightStart) : '09:00'),
              eveningTime: emp.eveningTime || (isNight ? (emp.nightShiftEnd || defaultNightEnd) : '18:00'),
              dayShiftStart: emp.dayShiftStart || (isNight ? '09:00' : (emp.morningTime || '09:00')),
              dayShiftEnd: emp.dayShiftEnd || (isNight ? '18:00' : (emp.eveningTime || '18:00')),
              nightShiftStart: emp.nightShiftStart || (isNight ? (emp.morningTime || defaultNightStart) : '20:00'),
              nightShiftEnd: emp.nightShiftEnd || (isNight ? (emp.eveningTime || defaultNightEnd) : '08:00'),
              swapShiftEligible: emp.swapShiftEligible !== false,
              isNightShift: isNight,
              shiftName: emp.shiftName || (isNight ? 'Night Shift' : 'Morning Shift'),
              shiftType: emp.shiftType || (isNight ? 'NIGHT' : 'FIXED'),
              selectedShift: emp.selectedShift || (isNight ? 'NIGHT' : 'MORNING'),
              status: empStatus,
              offDays: emp.offDays || [],
            })
          } else {
            // Employee exists in Prisma — JSON overrides status/mutable fields if JSON is newer or deactivated
            const existing = map.get(key)!
            const prismaUpdatedAt = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0
            const jsonUpdatedAt = emp.updatedAt ? new Date(emp.updatedAt).getTime() : 0
            const existingIsDeactivated = isEmployeeDeactivated(existing, deactivatedKeys) || existing.status === 'RESIGNED' || existing.status === 'TERMINATED'

            // If existing is already deactivated, NEVER let an old JSON record with ACTIVE override it!
            const newStatus = (isDeactivated || existingIsDeactivated)
              ? (existing.status === 'TERMINATED' || empStatus === 'TERMINATED' ? 'TERMINATED' : 'RESIGNED')
              : (jsonUpdatedAt >= prismaUpdatedAt ? empStatus : existing.status)

            if (jsonUpdatedAt > prismaUpdatedAt) {
              map.set(key, {
                ...existing,
                firstName: emp.firstName ?? existing.firstName,
                lastName: emp.lastName ?? existing.lastName,
                contactNo: emp.contactNo ?? existing.contactNo,
                designation: emp.designation ?? existing.designation,
                employmentType: emp.employmentType ?? existing.employmentType,
                branchId: emp.branchId || existing.branchId,
                branch: emp.branch || existing.branch,
                departmentId: emp.departmentId || existing.departmentId,
                department: emp.department || existing.department,
                doj: emp.doj || existing.doj,
                dob: emp.dob || existing.dob,
                gender: emp.gender || existing.gender,
                address: emp.address ?? existing.address,
                emergencyContact: emp.emergencyContact ?? existing.emergencyContact,
                status: newStatus,
                offDays: emp.offDays || existing.offDays || [],
                morningTime: emp.morningTime || existing.morningTime,
                eveningTime: emp.eveningTime || existing.eveningTime,
                dayShiftStart: emp.dayShiftStart || existing.dayShiftStart,
                dayShiftEnd: emp.dayShiftEnd || existing.dayShiftEnd,
                swapShiftEligible: emp.swapShiftEligible !== undefined ? emp.swapShiftEligible : existing.swapShiftEligible,
                isNightShift: isNight,
                shiftName: emp.shiftName || existing.shiftName,
                shiftType: emp.shiftType || existing.shiftType,
                selectedShift: emp.selectedShift || existing.selectedShift,
                nightShiftStart: emp.nightShiftStart || (isNight && isNightShiftTime(mTime, eTime) ? mTime : existing.nightShiftStart) || defaultNightStart,
                nightShiftEnd: emp.nightShiftEnd || (isNight && isNightShiftTime(mTime, eTime) ? eTime : existing.nightShiftEnd) || defaultNightEnd,
                updatedAt: emp.updatedAt || existing.updatedAt,
              })
            } else if (isDeactivated || existingIsDeactivated || isNight) {
              map.set(key, {
                ...existing,
                // Override mutable operational fields from JSON
                status: newStatus,
                offDays: emp.offDays || existing.offDays || [],
                morningTime: emp.morningTime || existing.morningTime,
                eveningTime: emp.eveningTime || existing.eveningTime,
                isNightShift: isNight,
                shiftName: emp.shiftName || existing.shiftName,
                shiftType: emp.shiftType || existing.shiftType,
                selectedShift: emp.selectedShift || existing.selectedShift,
                nightShiftStart: emp.nightShiftStart || (isNight && isNightShiftTime(mTime, eTime) ? mTime : existing.nightShiftStart) || defaultNightStart,
                nightShiftEnd: emp.nightShiftEnd || (isNight && isNightShiftTime(mTime, eTime) ? eTime : existing.nightShiftEnd) || defaultNightEnd,
                updatedAt: existing.updatedAt || emp.updatedAt,
              })
            }
          }
        }
      }
    }
  }

  // 2b. Ensure seeded Delish Mama & Delish Mama Gelato staff are present unless explicitly deleted
  for (const emp of SEEDED_DELISH_EMPLOYEES) {
    const key = (emp.employeeId || emp.id || '').toUpperCase().trim()
    if (!key || isEmployeeDeleted(emp, deletedKeys)) continue
    if (!map.has(key)) {
      const isDeactivated = isEmployeeDeactivated(emp, deactivatedKeys)
      map.set(key, {
        ...emp,
        status: isDeactivated ? 'RESIGNED' : (emp.status || 'ACTIVE'),
      })
    }
  }

  // Final enforcement: Any employee in deactivatedKeys MUST have non-active status,
  // apply password overrides from employee_passwords.json,
  // and Smita Tamang (CB-1001) is always on fixed 8 AM to 6 PM (08:00 - 18:00) shift.
  const passwordOverrides = getPasswordOverrides()
  for (const [key, emp] of map.entries()) {
    let updatedEmp = emp
    const pwMatch =
      passwordOverrides[String(emp.id || '').toLowerCase().trim()] ||
      passwordOverrides[String(emp.employeeId || '').toLowerCase().trim()] ||
      passwordOverrides[String(emp.email || '').toLowerCase().trim()]
    if (pwMatch && pwMatch.password) {
      const empTime = emp.updatedAt ? new Date(emp.updatedAt).getTime() : 0
      const pwTime = pwMatch.updatedAt ? new Date(pwMatch.updatedAt).getTime() : 0
      if (pwTime >= empTime) {
        updatedEmp = { ...updatedEmp, password: pwMatch.password }
      }
    }
    if (isEmployeeDeactivated(emp, deactivatedKeys) && emp.status === 'ACTIVE') {
      updatedEmp = { ...updatedEmp, status: 'RESIGNED' }
    }
    const fullNameLower = `${emp.firstName || ''} ${emp.lastName || ''}`.toLowerCase()
    if (
      key === 'CB-1001' ||
      emp.id === 'emp-1789894008834' ||
      fullNameLower.includes('smita tamang') ||
      (emp.email && String(emp.email).toLowerCase().includes('smita.tamang'))
    ) {
      updatedEmp = {
        ...updatedEmp,
        morningTime: '08:00',
        eveningTime: '18:00',
        dayShiftStart: '08:00',
        dayShiftEnd: '18:00',
        isNightShift: false,
        shiftName: 'Morning Shift',
        shiftType: 'FIXED',
        selectedShift: 'MORNING',
      }
    }
    if (
      key === 'IG-1002' ||
      emp.id === 'emp-1789913302830' ||
      (emp.email && String(emp.email).toLowerCase() === 'kumarbalbir126@gmail.com')
    ) {
      const recTime = updatedEmp.updatedAt ? new Date(updatedEmp.updatedAt).getTime() : 0
      const transferTime = new Date('2027-01-02T07:35:00.000Z').getTime()
      if (recTime < transferTime) {
        updatedEmp = {
          ...updatedEmp,
          branchId: 'branch-cb',
          branch: { id: 'branch-cb', name: 'Cafe Brownie', prefix: 'CB' },
          updatedAt: '2027-01-02T07:35:00.000Z',
        }
      }
    }
    // Always keep branch object synchronized with branchId so directory/kiosk/edit never disagree
    if (updatedEmp.branchId) {
      const resolved = resolveEmployeeBranch(updatedEmp)
      const def = BRANCH_DEFINITIONS.find((b) => b.id === resolved.branchId)
      if (!updatedEmp.branch || updatedEmp.branch.id !== resolved.branchId || updatedEmp.branch.name !== resolved.branchName) {
        updatedEmp = {
          ...updatedEmp,
          branchId: resolved.branchId,
          branch: {
            id: resolved.branchId,
            name: resolved.branchName,
            prefix: def?.prefix || updatedEmp.branch?.prefix || 'GG',
          },
        }
      }
    }
    if (updatedEmp !== emp) {
      map.set(key, updatedEmp)
    }
  }

  const result = Array.from(map.values())

  // Self-heal: ensure all directories have the complete list
  if (result.length > 0) {
    try {
      const localPrimary = path.join(process.cwd(), 'data', 'hr_employees.json')
      const currentOnDisk = safeReadJsonFile<any[]>(localPrimary, [])
      if (currentOnDisk.length !== result.length) {
        writeToAllTiers('hr_employees.json', result)
      }
    } catch {}
  }

  return result
}
