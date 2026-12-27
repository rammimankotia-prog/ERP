'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'

type TeamAttendanceLog = {
  employeeId: string
  employeeName: string
  branchId?: string
  branchName?: string
  department: string
  designation: string
  punchIn: string | null
  punchOut: string | null
  status: string
  isLate?: boolean
  lateMinutes?: number
  isEarlyOut?: boolean
  earlyOutMinutes?: number
  scheduledTime?: string
  scheduledOutTime?: string
  totalMinutes: number | null
  punchInMode: string | null
}

const STATUS_COLOR: Record<string, string> = {
  PRESENT: '#10b981', // green
  LATE: '#f59e0b',    // yellow
  ABSENT: '#ef4444',  // red
  HALF_DAY: '#8b5cf6',// purple
  ON_LEAVE: '#3b82f6',// blue
  HOLIDAY: '#64748b', // gray
}

const MODE_ICON: Record<string, string> = {
  WEB: '🖥️',
  GEO: '📍',
  BIOMETRIC: '👆',
}

function renderPunchModeBadge(mode: string | null, employeeId?: string) {
  if (!mode) return <span style={{ color: 'var(--text-muted)' }}>—</span>
  const mUpper = mode.trim().toUpperCase()

  // Punched by security guard at gate kiosk
  if (mUpper === 'SECURITY' || mUpper === 'KIOSK' || mUpper.includes('GUARD') || mUpper.includes('SEC')) {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.35rem',
          padding: '3px 8px',
          borderRadius: '6px',
          fontSize: '0.76rem',
          fontWeight: 700,
          backgroundColor: 'rgba(59, 130, 246, 0.12)',
          color: '#2563eb',
          border: '1px solid rgba(59, 130, 246, 0.28)',
          whiteSpace: 'nowrap',
        }}
        title="Punched by On-Duty Security Guard at Gate Kiosk"
      >
        <span>🛡️</span>
        <span>Security</span>
      </span>
    )
  }

  // Punched by admin / management
  if (mUpper === 'ADMIN' || mUpper === 'MANAGER' || mUpper === 'HR') {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.35rem',
          padding: '3px 8px',
          borderRadius: '6px',
          fontSize: '0.76rem',
          fontWeight: 700,
          backgroundColor: 'rgba(168, 85, 247, 0.12)',
          color: '#9333ea',
          border: '1px solid rgba(168, 85, 247, 0.28)',
          whiteSpace: 'nowrap',
        }}
        title="Punched by HR / Admin"
      >
        <span>⚡</span>
        <span>Admin</span>
      </span>
    )
  }

  // Self punched by employee (Employee ID like GG-1003)
  const displayId = (mUpper === 'MOBILE_GEOFENCE' || mUpper === 'WEB' || mUpper === 'GEO' || mUpper === 'SELF')
    ? (employeeId || mode)
    : mode

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
        padding: '3px 8px',
        borderRadius: '6px',
        fontSize: '0.76rem',
        fontWeight: 700,
        backgroundColor: 'rgba(16, 185, 129, 0.12)',
        color: '#059669',
        border: '1px solid rgba(16, 185, 129, 0.28)',
        whiteSpace: 'nowrap',
      }}
      title={`Self-Punched by Employee (${displayId})`}
    >
      <span>👤</span>
      <span>{displayId}</span>
    </span>
  )
}

function formatTime(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
}

function formatMinutes(mins: number | null) {
  if (!mins) return '—'
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return `${h}h ${m}m`
}

function parseTimeToMinutes(timeOrIso: string | null | undefined): number {
  if (!timeOrIso) return 0
  const trimmed = timeOrIso.trim()
  const ampmMatch = trimmed.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i)
  if (ampmMatch) {
    let h = parseInt(ampmMatch[1], 10)
    const m = parseInt(ampmMatch[2], 10)
    const isPm = ampmMatch[3].toLowerCase() === 'pm'
    if (isPm && h < 12) h += 12
    if (!isPm && h === 12) h = 0
    return h * 60 + m
  }
  const time24Match = trimmed.match(/^(\d{1,2}):(\d{2})$/)
  if (time24Match) {
    const h = parseInt(time24Match[1], 10)
    const m = parseInt(time24Match[2], 10)
    return h * 60 + m
  }
  try {
    const d = new Date(trimmed)
    if (!isNaN(d.getTime())) {
      const istStr = d.toLocaleTimeString('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour12: false,
        hour: '2-digit',
        minute: '2-digit'
      })
      const [hStr, mStr] = istStr.split(':')
      return (parseInt(hStr, 10) || 0) * 60 + (parseInt(mStr, 10) || 0)
    }
  } catch {}
  return 0
}

function getTodayDateStr(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
  } catch {
    const d = new Date()
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }
}

function formatDisplayDate(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split('-').map(Number)
    const dateObj = new Date(y, m - 1, d)
    return dateObj.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    })
  } catch {
    return dateStr
  }
}

import OneTapPunchInterface, { EmployeeInfo } from '@/components/OneTapPunchInterface'

export default function AttendanceDashboard() {
  const [logs, setLogs] = useState<TeamAttendanceLog[]>([])
  const [loading, setLoading] = useState(false)
  const [date, setDate] = useState(() => getTodayDateStr())
  const [searchQuery, setSearchQuery] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [activePunchEmployee, setActivePunchEmployee] = useState<EmployeeInfo | null>(null)
  const [restoreLoading, setRestoreLoading] = useState(false)

  const todayStr = useMemo(() => getTodayDateStr(), [])
  const isPastDate = date < todayStr
  const isFutureDate = date > todayStr
  const isToday = date === todayStr

  const fetchTeamAttendance = useCallback(async (selectedDate: string) => {
    // 1. Optimistic instant load from client-side cache
    try {
      if (typeof window !== 'undefined') {
        const cached = localStorage.getItem(`godwin_attendance_cache_${selectedDate}`)
        if (cached) {
          const parsed = JSON.parse(cached)
          if (Array.isArray(parsed) && parsed.length > 0) {
            setLogs(parsed)
          }
        }
      }
    } catch {}

    setLoading(true)
    try {
      const res = await fetch(`/api/hr/attendance?date=${selectedDate}`)
      if (res.ok) {
        const data = await res.json()
        const rawLogs: TeamAttendanceLog[] = data.logs || []
        const serverLogs: TeamAttendanceLog[] = rawLogs.map((l: TeamAttendanceLog) => {
          if (l.punchIn && l.punchIn !== '—' && l.punchIn !== '-') {
            const schedTime = (l.scheduledTime && String(l.scheduledTime).trim()) || '09:00'
            const schedMins = parseTimeToMinutes(schedTime)
            const punchMins = parseTimeToMinutes(l.punchIn)
            const diffMins = Math.max(0, punchMins - schedMins)
            const isLate = diffMins > 15
            const lateMinutes = isLate ? diffMins : 0
            const status = isLate ? 'LATE' : (l.status === 'HALF_DAY' ? 'HALF_DAY' : 'PRESENT')
            return {
              ...l,
              isLate,
              lateMinutes,
              status
            }
          }
          return l
        })

        // Intelligent client-side reconciliation with local cache
        let finalLogs = serverLogs
        try {
          if (typeof window !== 'undefined') {
            const cached = localStorage.getItem(`godwin_attendance_cache_${selectedDate}`)
            if (cached) {
              const parsedCache: TeamAttendanceLog[] = JSON.parse(cached)
              if (Array.isArray(parsedCache)) {
                // If cache has punched records that server temporarily missed, protect and retain them!
                const toSyncToServer: any[] = []
                finalLogs = serverLogs.map(sLog => {
                  const cLog = parsedCache.find(c => c.employeeId === sLog.employeeId)
                  if (cLog && (cLog.punchIn || cLog.punchOut) && !sLog.punchIn && !sLog.punchOut) {
                    toSyncToServer.push(cLog)
                    return { ...sLog, ...cLog }
                  }
                  return sLog
                })

                // Auto-sync client cached punches back to indestructible server vault
                if (toSyncToServer.length > 0) {
                  fetch('/api/hr/attendance/sync', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(toSyncToServer)
                  }).catch(() => {})
                }
              }
            }
            localStorage.setItem(`godwin_attendance_cache_${selectedDate}`, JSON.stringify(finalLogs))
          }
        } catch {}

        setLogs(finalLogs)

        // If today and very few/no punches were returned, trigger background vault recover once
        if (selectedDate === todayStr && serverLogs.filter(l => l.punchIn).length <= 2) {
          fetch('/api/hr/attendance/recover').then(r => r.json()).then(recData => {
            if (recData?.todayRecordsCount > 2) {
              // Re-fetch to display all recovered punches
              fetch(`/api/hr/attendance?date=${selectedDate}`)
                .then(r => r.json())
                .then(fresh => {
                  if (fresh.logs) setLogs(fresh.logs)
                })
                .catch(() => {})
            }
          }).catch(() => {})
        }
      }
    } catch (e) {
      console.error('Failed to fetch attendance', e)
    } finally {
      setLoading(false)
    }
  }, [todayStr])

  useEffect(() => {
    fetchTeamAttendance(date)
  }, [date, fetchTeamAttendance])

  const searchParams = useSearchParams()
  const urlUnit = searchParams.get('unit') || 'ALL'
  const [selectedUnit, setSelectedUnit] = useState<string>(urlUnit)

  useEffect(() => {
    setSelectedUnit(urlUnit)
    setDepartmentFilter('ALL')
  }, [urlUnit])

  const unitMatches = useCallback((log: TeamAttendanceLog, unit: string) => {
    if (!unit || unit === 'ALL') return true
    const bId = (log.branchId || '').toLowerCase()
    const bName = (log.branchName || '').toLowerCase()
    const empId = (log.employeeId || '').toUpperCase()
    if (unit === 'godwin') {
      return (
        ['branch-gg', 'branch-gd', 'branch-ig', 'branch-cb'].includes(bId) ||
        bName.includes('godwin') ||
        bName.includes('indian grill') ||
        bName.includes('brownie') ||
        empId.startsWith('GG-') ||
        empId.startsWith('GD-') ||
        empId.startsWith('IG-') ||
        empId.startsWith('CB-')
      )
    }
    if (unit === 'delish-mama') {
      return bId === 'branch-dm' || (bName.includes('delish mama') && !bName.includes('gelato')) || empId.startsWith('DM-')
    }
    if (unit === 'delish-gelato') {
      return bId === 'branch-dmg' || bName.includes('gelato') || empId.startsWith('DMG-')
    }
    if (unit === 'valken') {
      return bId === 'branch-vk' || bName.includes('valken') || empId.startsWith('VK-')
    }
    return true
  }, [])

  const unitLogs = useMemo(() => {
    return logs.filter(l => unitMatches(l, selectedUnit))
  }, [logs, selectedUnit, unitMatches])

  const unitPrintTitle = useMemo(() => {
    if (selectedUnit === 'delish-mama') return 'DELISH MAMA'
    if (selectedUnit === 'delish-gelato') return 'DELISH MAMA AND GELATO'
    if (selectedUnit === 'valken') return 'VALKEN'
    if (selectedUnit === 'godwin') return 'GODWIN HOTELS CAMPUS'
    return 'GRAND GODWIN HOTEL'
  }, [selectedUnit])

  const departments = useMemo(() => {
    const depts = new Set<string>()
    unitLogs.forEach(l => {
      if (l.department) depts.add(l.department)
    })
    return Array.from(depts).sort()
  }, [unitLogs])

  const filteredLogs = useMemo(() => {
    const filtered = unitLogs.filter(log => {
      const hasPunchIn = !!log.punchIn && log.punchIn !== '—' && log.punchIn !== '-'
      const effectiveStatus = !hasPunchIn 
        ? (log.status === 'ON_LEAVE' ? 'ON_LEAVE' : 'ABSENT')
        : log.status

      if (departmentFilter !== 'ALL' && log.department !== departmentFilter) return false
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'PRESENT' && !['PRESENT', 'LATE', 'HALF_DAY'].includes(effectiveStatus)) return false
        else if (statusFilter !== 'PRESENT' && effectiveStatus !== statusFilter) return false
      }
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        const matches = (
          log.employeeName.toLowerCase().includes(q) ||
          log.employeeId.toLowerCase().includes(q) ||
          log.department.toLowerCase().includes(q) ||
          (log.designation && log.designation.toLowerCase().includes(q))
        )
        if (!matches) return false
      }
      return true
    })

    return [...filtered].sort((a, b) => {
      const now = new Date()
      let istHour = 9
      try {
        istHour = parseInt(now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false }), 10)
      } catch {
        istHour = now.getHours()
      }
      const isMorning = istHour >= 5 && istHour < 14

      if (isMorning) {
        // Morning Arrival Priority:
        // 1. Pending punch-in employees come first
        const hasInA = (a.punchIn && a.punchIn !== '—' && a.punchIn !== '-') ? 1 : 0
        const hasInB = (b.punchIn && b.punchIn !== '—' && b.punchIn !== '-') ? 1 : 0
        if (hasInA !== hasInB) return hasInA - hasInB

        // 2. Scheduled arrival time ascending (e.g. 07:00, 08:00, 09:00, 10:00)
        const tA = parseTimeToMinutes(a.scheduledTime)
        const tB = parseTimeToMinutes(b.scheduledTime)
        if (tA !== tB) return tA - tB
      } else {
        // Evening Departure Priority:
        // 1. Staff currently ON DUTY (punched in, NOT punched out) come first
        const onDutyA = (a.punchIn && a.punchIn !== '—' && (!a.punchOut || a.punchOut === '—')) ? 0 : 1
        const onDutyB = (b.punchIn && b.punchIn !== '—' && (!b.punchOut || b.punchOut === '—')) ? 0 : 1
        if (onDutyA !== onDutyB) return onDutyA - onDutyB

        // 2. Scheduled departure time ascending (e.g. 15:00, 16:00, 17:00, 18:00, 19:00, 20:00)
        const outA = parseTimeToMinutes(a.scheduledOutTime)
        const outB = parseTimeToMinutes(b.scheduledOutTime)
        const isEveA = outA >= 13 * 60 && outA < 24 * 60 ? 0 : 1
        const isEveB = outB >= 13 * 60 && outB < 24 * 60 ? 0 : 1
        if (isEveA !== isEveB) return isEveA - isEveB
        if (outA !== outB) return outA - outB
      }

      return (a.employeeId || '').localeCompare(b.employeeId || '')
    })
  }, [unitLogs, searchQuery, departmentFilter, statusFilter])

  const handlePrint = () => {
    window.print()
  }

  const handleExportCSV = () => {
    if (filteredLogs.length === 0) return
    const headers = ['Sr No', 'Employee ID', 'Employee Name', 'Department', 'Designation', 'Status', 'Punch In', 'Punch Out', 'Total Hours', 'Punch Mode']
    const rows = filteredLogs.map((l, idx) => {
      const hasPunchIn = !!l.punchIn && l.punchIn !== '—' && l.punchIn !== '-'
      const effectiveStatus = !hasPunchIn 
        ? (l.status === 'ON_LEAVE' ? 'ON_LEAVE' : 'ABSENT')
        : l.status

      let modeText = hasPunchIn ? (l.punchInMode || '') : '—'
      if (hasPunchIn && modeText) {
        const mU = modeText.toUpperCase().trim()
        if (mU === 'SECURITY' || mU === 'KIOSK' || mU.includes('GUARD')) modeText = 'Security'
        else if (mU === 'ADMIN') modeText = 'Admin'
        else if (mU === 'MOBILE_GEOFENCE' || mU === 'WEB' || mU === 'GEO' || mU === 'SELF') modeText = l.employeeId
      }
      return [
        idx + 1,
        `"${l.employeeId}"`,
        `"${l.employeeName.replace(/"/g, '""')}"`,
        `"${l.department.replace(/"/g, '""')}"`,
        `"${(l.designation || '').replace(/"/g, '""')}"`,
        `"${effectiveStatus}"`,
        `"${formatTime(l.punchIn)}"`,
        `"${formatTime(l.punchOut)}"`,
        `"${formatMinutes(l.totalMinutes)}"`,
        `"${modeText}"`,
      ]
    })
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `Attendance_Register_${date}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleRestoreAttendance = async () => {
    setRestoreLoading(true)
    try {
      const res = await fetch('/api/hr/attendance/recover')
      const data = await res.json()
      if (data.success) {
        alert(`✅ Attendance Restored Successfully!\nFound ${data.todayRecordsCount} records for today across ${data.storageDirectoriesSearched?.length || 0} storage vaults.\nTotal merged attendance records: ${data.totalMergedCount}`)
        await fetchTeamAttendance(date)
      } else {
        alert('⚠️ Attendance Restore Warning: ' + (data.error || 'Failed'))
      }
    } catch (err: any) {
      alert('Failed to run attendance recovery: ' + err.message)
    } finally {
      setRestoreLoading(false)
    }
  }

  const openPunchModal = (log: TeamAttendanceLog) => {
    if (date < todayStr) {
      alert('🔒 Access Restricted: Check-in, punch-in, and punch-out are strictly not permitted for past dates.')
      return
    }
    if (date > todayStr) {
      alert('⏳ Access Restricted: Check-in is not permitted for future dates.')
      return
    }
    const parts = log.employeeName.split(' ')
    const firstName = parts[0] || log.employeeName
    const lastName = parts.slice(1).join(' ')
    setActivePunchEmployee({
      id: log.employeeId,
      employeeId: log.employeeId,
      firstName,
      lastName,
      department: log.department,
      designation: log.designation,
      checkedIn: !!log.punchIn && !log.punchOut,
      checkedOut: !!log.punchOut,
      punchInTime: log.punchIn,
      punchOutTime: log.punchOut,
    })
  }

  // Stats - STRICT: You cannot mark late which is absent!
  // Only employees with an actual punchIn can be PRESENT, LATE, or HALF_DAY.
  const hasValidPunchIn = (l: TeamAttendanceLog) => !!l.punchIn && l.punchIn !== '—' && l.punchIn !== '-'

  const totalEmployees = unitLogs.length
  const onLeaveCount = unitLogs.filter(l => l.status === 'ON_LEAVE').length
  const absentCount = unitLogs.filter(l => (!hasValidPunchIn(l) && l.status !== 'ON_LEAVE') || l.status === 'ABSENT').length
  const presentCount = unitLogs.filter(l => hasValidPunchIn(l) && l.status !== 'ABSENT').length
  const lateCount = unitLogs.filter(l => hasValidPunchIn(l) && (l.status === 'LATE' || l.isLate)).length
  const halfDayCount = unitLogs.filter(l => hasValidPunchIn(l) && l.status === 'HALF_DAY').length

  const cardStyle = {
    backgroundColor: 'var(--bg-card, #fff)',
    border: '1px solid var(--border)',
    borderRadius: '12px',
    overflow: 'hidden'
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      
      {/* ========================================================================= */}
      {/* PRINT-ONLY OFFICIAL HOTEL MUSTER ROLL / ATTENDANCE REGISTER LETTERHEAD */}
      {/* ========================================================================= */}
      <div className="print-only attendance-print-header" style={{ marginBottom: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0f172a', paddingBottom: '10px', marginBottom: '10px' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '18pt', fontWeight: 900, color: '#0f172a', letterSpacing: '0.5px' }}>
              {unitPrintTitle}
            </h1>
            <div style={{ fontSize: '10.5pt', fontWeight: 700, color: '#334155', marginTop: '2px' }}>
              DAILY ATTENDANCE REGISTER & MUSTER ROLL
            </div>
            <div style={{ fontSize: '8pt', color: '#64748b', marginTop: '2px' }}>
              Godwin ERP • Human Resources Management Division
            </div>
          </div>
          <div style={{ textAlign: 'right', fontSize: '8.5pt', color: '#1e293b' }}>
            <div><strong style={{ color: '#0f172a' }}>Date:</strong> {formatDisplayDate(date)}</div>
            <div><strong>Department:</strong> {departmentFilter === 'ALL' ? 'All Departments' : departmentFilter}</div>
            {statusFilter !== 'ALL' && <div><strong>Status:</strong> {statusFilter}</div>}
            <div style={{ fontSize: '7.5pt', color: '#64748b', marginTop: '4px' }}>
              Printed: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
            </div>
          </div>
        </div>

        {/* Paper Print Summary Stats Box */}
        <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
          <div style={{ border: '1px solid #94a3b8', padding: '3px 9px', borderRadius: '4px', fontSize: '8pt', backgroundColor: '#f8fafc' }}>
            <strong>Total Staff:</strong> {totalEmployees}
          </div>
          <div style={{ border: '1px solid #10b981', padding: '3px 9px', borderRadius: '4px', fontSize: '8pt', backgroundColor: '#f0fdf4', color: '#065f46' }}>
            <strong>Present:</strong> {presentCount}
          </div>
          <div style={{ border: '1px solid #f59e0b', padding: '3px 9px', borderRadius: '4px', fontSize: '8pt', backgroundColor: '#fffbeb', color: '#92400e' }}>
            <strong>Late In:</strong> {lateCount}
          </div>
          <div style={{ border: '1px solid #8b5cf6', padding: '3px 9px', borderRadius: '4px', fontSize: '8pt', backgroundColor: '#f5f3ff', color: '#5b21b6' }}>
            <strong>Half Day:</strong> {halfDayCount}
          </div>
          <div style={{ border: '1px solid #3b82f6', padding: '3px 9px', borderRadius: '4px', fontSize: '8pt', backgroundColor: '#eff6ff', color: '#1e40af' }}>
            <strong>On Leave:</strong> {onLeaveCount}
          </div>
          <div style={{ border: '1px solid #ef4444', padding: '3px 9px', borderRadius: '4px', fontSize: '8pt', backgroundColor: '#fef2f2', color: '#991b1b' }}>
            <strong>Absent:</strong> {absentCount}
          </div>
          {filteredLogs.length !== logs.length && (
            <div style={{ border: '1px solid #cbd5e1', padding: '3px 9px', borderRadius: '4px', fontSize: '8pt', backgroundColor: '#f1f5f9' }}>
              <strong>Listed:</strong> {filteredLogs.length} of {totalEmployees}
            </div>
          )}
        </div>
      </div>

      {/* Header Controls (Screen Only) */}
      <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div className="att-unit-tabs" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
          {[
            { id: 'ALL', label: 'All Units' },
            { id: 'godwin', label: 'Godwin' },
            { id: 'delish-mama', label: 'Delish Mama' },
            { id: 'delish-gelato', label: 'Delish Mama Gelato' },
            { id: 'valken', label: 'Valken' },
          ].map((u) => {
            const active = selectedUnit === u.id
            return (
              <button
                key={u.id}
                type="button"
                className="att-unit-chip"
                onClick={() => {
                  setSelectedUnit(u.id)
                  setDepartmentFilter('ALL')
                }}
                style={{
                  padding: '0.4rem 0.85rem',
                  borderRadius: '999px',
                  border: active ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                  backgroundColor: active ? 'var(--primary)' : 'var(--bg-card, #fff)',
                  color: active ? '#ffffff' : 'var(--text-main)',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                {u.label}
              </button>
            )
          })}
        </div>
        <div className="att-controls-bar" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}>
          
          {/* Left filters: Date, Department, Status */}
          <div className="att-filters-group" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <div className="att-filter-item att-filter-date" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <label style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Date:</label>
              <div className="att-date-row" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', width: '100%' }}>
                <input 
                  type="date" 
                  value={date} 
                  onChange={e => setDate(e.target.value)}
                  className="att-field-input"
                  style={{
                    padding: '0.55rem 0.85rem',
                    borderRadius: '8px',
                    border: isPastDate ? '1.5px solid #ef4444' : '1px solid var(--border)',
                    backgroundColor: 'var(--bg-main)',
                    color: 'var(--text-main)',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    outline: 'none'
                  }}
                />
                {isPastDate && (
                  <button
                    onClick={() => setDate(todayStr)}
                    style={{
                      padding: '0.45rem 0.75rem',
                      borderRadius: '6px',
                      border: '1px solid rgba(239, 68, 68, 0.4)',
                      backgroundColor: 'rgba(239, 68, 68, 0.15)',
                      color: '#ef4444',
                      fontWeight: 700,
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      flexShrink: 0,
                    }}
                    title="Reset date picker to today"
                  >
                    <span>📅</span>
                    <span>Today</span>
                  </button>
                )}
              </div>
            </div>

            {/* Department Filter */}
            {departments.length > 0 && (
              <div className="att-filter-item att-filter-dept" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <label style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Dept:</label>
                <select
                  value={departmentFilter}
                  onChange={e => setDepartmentFilter(e.target.value)}
                  className="att-field-select"
                  style={{
                    padding: '0.55rem 2.5rem 0.55rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--bg-main)',
                    color: 'var(--text-main)',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    outline: 'none',
                    cursor: 'pointer'
                  }}
                >
                  <option value="ALL">All Departments</option>
                  {departments.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Status Filter */}
            <div className="att-filter-item att-filter-status" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <label style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Status:</label>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="att-field-select"
                style={{
                  padding: '0.55rem 2.5rem 0.55rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  backgroundColor: 'var(--bg-main)',
                  color: 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="ALL">All Statuses</option>
                <option value="PRESENT">Present (All)</option>
                <option value="LATE">Late Only</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="ON_LEAVE">On Leave</option>
                <option value="ABSENT">Absent</option>
              </select>
            </div>
          </div>

          {/* Right actions: Search, Print Button, Export CSV */}
          <div className="att-actions-group" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', flex: '1 1 auto', justifyContent: 'flex-end' }}>
            <input 
              type="text" 
              placeholder="Search employee or department..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="att-search-input"
              style={{
                padding: '0.55rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                backgroundColor: 'var(--bg-main)',
                color: 'var(--text-main)',
                flex: '1 1 180px',
                maxWidth: '280px',
                fontSize: '0.85rem',
                outline: 'none'
              }}
            />

            {/* Print Attendance Button */}
            <button
              onClick={handlePrint}
              disabled={loading || logs.length === 0}
              className="att-btn-print"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                padding: '0.58rem 1.15rem',
                borderRadius: '8px',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.85rem',
                border: 'none',
                cursor: loading || logs.length === 0 ? 'not-allowed' : 'pointer',
                boxShadow: '0 3px 10px rgba(37, 99, 235, 0.3)',
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap'
              }}
              title={`Print Attendance List for ${date} (Formatted for A4 landscape print & PDF)`}
            >
              <span style={{ fontSize: '1rem' }}>🖨️</span>
              <span>Print<span className="att-hide-xs"> Attendance List</span></span>
            </button>

            {/* Export CSV Button */}
            <button
              onClick={handleExportCSV}
              disabled={loading || filteredLogs.length === 0}
              className="att-btn-csv"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.35rem',
                padding: '0.58rem 0.9rem',
                borderRadius: '8px',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.85rem',
                border: '1px solid var(--border)',
                cursor: loading || filteredLogs.length === 0 ? 'not-allowed' : 'pointer',
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap'
              }}
              title="Download CSV spreadsheet of current list"
            >
              <span>📥</span>
              <span>CSV</span>
            </button>

            {/* Restore & Reconcile Past Attendance Button */}
            <button
              onClick={handleRestoreAttendance}
              disabled={restoreLoading}
              className="att-btn-restore"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                padding: '0.58rem 0.9rem',
                borderRadius: '8px',
                backgroundColor: '#059669',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.85rem',
                border: 'none',
                cursor: restoreLoading ? 'not-allowed' : 'pointer',
                boxShadow: '0 2px 8px rgba(5, 150, 105, 0.25)',
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap'
              }}
              title="Restore and reconcile today's attendance from all storage vaults and audit trails"
            >
              <span>{restoreLoading ? '⏳' : '⚡'}</span>
              <span>{restoreLoading ? 'Restoring...' : 'Restore Attendance'}</span>
            </button>
          </div>

        </div>

        {/* Past Date Security Banner */}
        {isPastDate && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#ef4444',
              fontSize: '0.825rem',
              fontWeight: 600
            }}
          >
            <span style={{ fontSize: '1.2rem' }}>🔒</span>
            <div>
              <strong>Past Date Locked ({date}):</strong> Check-in, punch-in, and punch-out are strictly disabled for past dates. Employees and Security Guards cannot record or alter attendance for past dates. You can print this official attendance record.
            </div>
          </div>
        )}
      </div>

      {/* Stats Panel (Screen Only) */}
      <div className="no-print att-stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '1rem' }}>
        {[
          { label: 'Total Employees', value: totalEmployees, color: '#3b82f6' },
          { label: 'Present Today', value: presentCount, color: '#10b981' },
          { label: 'Half Day (≤5h)', value: halfDayCount, color: '#8b5cf6' },
          { label: 'Late In', value: lateCount, color: '#f59e0b' },
          { label: 'On Leave', value: onLeaveCount, color: '#06b6d4' },
          { label: 'Absent', value: absentCount, color: '#ef4444' },
        ].map(stat => (
          <div key={stat.label} className="att-stat-card" style={{ ...cardStyle, padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'center' }}>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: stat.color }}>{stat.value}</div>
            <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)', fontWeight: 500, textAlign: 'center' }}>{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Data Table Container */}
      <div style={cardStyle} className="attendance-sheet-card">
        <div className="no-print" style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h3 style={{ color: 'var(--text-main)', margin: 0, fontSize: '1.1rem' }}>
              Attendance Sheet ({formatDisplayDate(date)})
            </h3>
            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Showing {filteredLogs.length} of {totalEmployees} employees. Click any action button to punch in/out.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {loading && <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Fetching data...</span>}
            <button
              onClick={handlePrint}
              disabled={loading || logs.length === 0}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.45rem 0.85rem',
                borderRadius: '6px',
                backgroundColor: 'var(--bg-main)',
                border: '1px solid var(--border)',
                color: 'var(--text-main)',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: loading || logs.length === 0 ? 'not-allowed' : 'pointer'
              }}
              title="Print attendance list"
            >
              <span>🖨️ Print</span>
            </button>
          </div>
        </div>

        <div className="table-scroll-container att-desktop-table">
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '880px' }}>
            <thead style={{ backgroundColor: 'var(--bg-main)' }}>
              <tr>
                <th className="print-only-cell" style={{ width: '35px', textAlign: 'center' }}>#</th>
                <th style={{ padding: '0.875rem 1.25rem', fontWeight: 600, color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Employee</th>
                <th style={{ padding: '0.875rem 1.25rem', fontWeight: 600, color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Department</th>
                <th style={{ padding: '0.875rem 1.25rem', fontWeight: 600, color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Status</th>
                <th style={{ padding: '0.875rem 1.25rem', fontWeight: 600, color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Punch In</th>
                <th style={{ padding: '0.875rem 1.25rem', fontWeight: 600, color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Punch Out</th>
                <th style={{ padding: '0.875rem 1.25rem', fontWeight: 600, color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Total Hours</th>
                <th style={{ padding: '0.875rem 1.25rem', fontWeight: 600, color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase' }}>Mode</th>
                <th className="no-print" style={{ padding: '0.875rem 1.25rem', fontWeight: 600, color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase' }}>
                  {isPastDate ? 'Lock Status' : isFutureDate ? 'Future Status' : 'One-Tap Action'}
                </th>
                <th className="print-only-cell" style={{ width: '130px', textAlign: 'center' }}>Signature / Remarks</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    {loading ? 'Fetching attendance...' : 'No records found matching current criteria.'}
                  </td>
                </tr>
              ) : filteredLogs.map((log, idx) => {
                const hasPunchIn = !!log.punchIn && log.punchIn !== '—' && log.punchIn !== '-'
                
                // Punctuality strictly calculated against individual scheduled shift timing (default 09:00, NEVER 08:00)
                let computedLateMinutes = log.lateMinutes || 0
                let isLate = hasPunchIn && (log.status === 'LATE' || !!log.isLate)

                if (hasPunchIn && log.punchIn) {
                  const schedTime = (log.scheduledTime && String(log.scheduledTime).trim()) || '09:00'
                  const schedMins = parseTimeToMinutes(schedTime)
                  const punchMins = parseTimeToMinutes(log.punchIn)
                  const diffMins = Math.max(0, punchMins - schedMins)
                  const dynIsLate = diffMins > 15
                  computedLateMinutes = dynIsLate ? diffMins : 0
                  isLate = dynIsLate
                }

                const effectiveStatus = !hasPunchIn 
                  ? (log.status === 'ON_LEAVE' ? 'ON_LEAVE' : 'ABSENT')
                  : (isLate ? 'LATE' : (log.status === 'HALF_DAY' ? 'HALF_DAY' : 'PRESENT'))
                const isCurrentlyIn = hasPunchIn && !log.punchOut
                const isCompleted = hasPunchIn && !!log.punchOut
                return (
                  <tr key={log.employeeId} style={{ borderTop: '1px solid var(--border)' }}>
                    {/* Index for Printout */}
                    <td className="print-only-cell" style={{ textAlign: 'center', fontWeight: 600, fontSize: '8pt', color: '#475569' }}>
                      {idx + 1}
                    </td>

                    <td style={{ padding: '0.85rem 1.25rem' }}>
                      <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{log.employeeName}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{log.employeeId}</div>
                    </td>

                    <td style={{ padding: '0.85rem 1.25rem', color: 'var(--text-muted)' }}>
                      <div style={{ fontSize: '0.85rem' }}>{log.department}</div>
                      <div style={{ fontSize: '0.75rem', opacity: 0.8 }}>{log.designation}</div>
                    </td>

                    <td style={{ padding: '0.85rem 1.25rem' }}>
                      <span style={{ 
                        padding: '4px 10px', 
                        borderRadius: '999px', 
                        fontSize: '0.75rem', 
                        fontWeight: 700,
                        backgroundColor: `${STATUS_COLOR[effectiveStatus] || '#64748b'}22`, 
                        color: STATUS_COLOR[effectiveStatus] || '#64748b' 
                      }}>
                        {effectiveStatus === 'LATE' ? '⚠️ LATE' : effectiveStatus}
                      </span>
                    </td>

                    <td style={{ padding: '0.85rem 1.25rem', color: isLate ? '#f59e0b' : (hasPunchIn ? 'var(--success)' : 'var(--text-muted)'), fontWeight: 600 }}>
                      {formatTime(log.punchIn)}
                      {isLate && computedLateMinutes ? (
                        <span style={{ display: 'block', fontSize: '0.7rem', color: '#f59e0b', fontWeight: 600 }}>
                          +{computedLateMinutes >= 60 ? `${Math.floor(computedLateMinutes / 60)}h ${computedLateMinutes % 60}m` : `${computedLateMinutes}m`} late
                        </span>
                      ) : null}
                    </td>

                    <td style={{ padding: '0.85rem 1.25rem', color: log.punchOut ? (log.isEarlyOut ? '#f59e0b' : 'var(--text-main)') : 'var(--text-muted)', fontWeight: 600 }}>
                      {formatTime(log.punchOut)}
                      {log.isEarlyOut && log.earlyOutMinutes ? (
                        <span style={{ display: 'block', fontSize: '0.7rem', color: '#f59e0b', fontWeight: 600 }}>
                          -{log.earlyOutMinutes >= 60 ? `${Math.floor(log.earlyOutMinutes / 60)}h ${log.earlyOutMinutes % 60}m` : `${log.earlyOutMinutes}m`} early
                        </span>
                      ) : null}
                    </td>

                    <td style={{ padding: '0.85rem 1.25rem', color: 'var(--text-main)', fontWeight: 600 }}>
                      {formatMinutes(log.totalMinutes)}
                    </td>

                    <td style={{ padding: '0.85rem 1.25rem' }}>
                      <span className="no-print">
                        {renderPunchModeBadge(hasPunchIn ? log.punchInMode : null, log.employeeId)}
                      </span>
                      <span className="print-only" style={{ fontSize: '7.5pt', fontWeight: 600 }}>
                        {!hasPunchIn
                          ? '—'
                          : (log.punchInMode === 'SECURITY' || log.punchInMode === 'KIOSK'
                            ? 'Security'
                            : log.punchInMode === 'ADMIN'
                            ? 'Admin'
                            : log.punchInMode || log.employeeId || '—')}
                      </span>
                    </td>

                    {/* Interactive Action Column (Screen Only) */}
                    <td className="no-print" style={{ padding: '0.75rem 1.25rem' }}>
                      {isPastDate ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.4rem 0.75rem',
                            borderRadius: '8px',
                            backgroundColor: 'rgba(239, 68, 68, 0.08)',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            color: '#ef4444',
                            fontWeight: 700,
                            fontSize: '0.75rem',
                            cursor: 'not-allowed',
                            userSelect: 'none'
                          }}
                          title="Past Date Locked: Check-in, punch-in, and punch-out are strictly prohibited for past dates."
                        >
                          🔒 Past Date (Locked)
                        </span>
                      ) : isFutureDate ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.4rem 0.75rem',
                            borderRadius: '8px',
                            backgroundColor: 'rgba(100, 116, 139, 0.1)',
                            border: '1px solid rgba(100, 116, 139, 0.25)',
                            color: 'var(--text-muted)',
                            fontWeight: 600,
                            fontSize: '0.75rem',
                            cursor: 'not-allowed',
                            userSelect: 'none'
                          }}
                          title="Future Date: Punch-in is not permitted for upcoming dates."
                        >
                          ⏳ Future Date
                        </span>
                      ) : (
                        <button
                          onClick={() => openPunchModal(log)}
                          style={{
                            padding: '0.45rem 0.9rem',
                            borderRadius: '8px',
                            border: isCurrentlyIn ? '1px solid #ef4444' : '1px solid #10b981',
                            backgroundColor: isCurrentlyIn ? 'rgba(239, 68, 68, 0.12)' : isCompleted ? 'rgba(100, 116, 139, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                            color: isCurrentlyIn ? '#ef4444' : isCompleted ? 'var(--text-main)' : '#10b981',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            transition: 'all 0.2s ease',
                          }}
                        >
                          {isCurrentlyIn ? '🔴 Check-Out' : isCompleted ? '⚡ Punch' : '🟢 Check-In'}
                        </button>
                      )}
                    </td>

                    {/* Signature / Remarks Cell (Print Only) */}
                    <td className="print-only-cell" style={{ height: '32px' }}>
                      {/* Blank for physical signature or handwritten remark */}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View (< 768px Screen Only) */}
        <div className="no-print att-mobile-cards" style={{ display: 'none' }}>
          {filteredLogs.length === 0 ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              {loading ? 'Fetching attendance...' : 'No records found matching current criteria.'}
            </div>
          ) : filteredLogs.map((log) => {
            const hasPunchIn = !!log.punchIn && log.punchIn !== '—' && log.punchIn !== '-'
            let computedLateMinutes = log.lateMinutes || 0
            let isLate = hasPunchIn && (log.status === 'LATE' || !!log.isLate)
            if (hasPunchIn && log.punchIn) {
              const schedTime = (log.scheduledTime && String(log.scheduledTime).trim()) || '09:00'
              const schedMins = parseTimeToMinutes(schedTime)
              const punchMins = parseTimeToMinutes(log.punchIn)
              const diffMins = Math.max(0, punchMins - schedMins)
              const dynIsLate = diffMins > 15
              computedLateMinutes = dynIsLate ? diffMins : 0
              isLate = dynIsLate
            }
            const effectiveStatus = !hasPunchIn
              ? (log.status === 'ON_LEAVE' ? 'ON_LEAVE' : 'ABSENT')
              : (isLate ? 'LATE' : (log.status === 'HALF_DAY' ? 'HALF_DAY' : 'PRESENT'))
            const isCurrentlyIn = hasPunchIn && !log.punchOut
            const isCompleted = hasPunchIn && !!log.punchOut

            return (
              <div
                key={`mob-${log.employeeId}`}
                className="att-mobile-card"
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: '12px',
                  padding: '0.9rem',
                  backgroundColor: 'var(--bg-main)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)', wordBreak: 'break-word' }}>
                      {log.employeeName}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                      {log.employeeId} • {log.department}
                    </div>
                  </div>
                  <span style={{
                    padding: '4px 10px',
                    borderRadius: '999px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    backgroundColor: `${STATUS_COLOR[effectiveStatus] || '#64748b'}22`,
                    color: STATUS_COLOR[effectiveStatus] || '#64748b',
                    flexShrink: 0,
                  }}>
                    {effectiveStatus === 'LATE' ? '⚠️ LATE' : effectiveStatus}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem', padding: '0.55rem', borderRadius: '8px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                  <div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Punch In</div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: isLate ? '#f59e0b' : (hasPunchIn ? 'var(--success)' : 'var(--text-muted)') }}>
                      {formatTime(log.punchIn)}
                    </div>
                    {isLate && computedLateMinutes ? (
                      <div style={{ fontSize: '0.68rem', color: '#f59e0b', fontWeight: 600 }}>
                        +{computedLateMinutes >= 60 ? `${Math.floor(computedLateMinutes / 60)}h ${computedLateMinutes % 60}m` : `${computedLateMinutes}m`}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Punch Out</div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: log.punchOut ? (log.isEarlyOut ? '#f59e0b' : 'var(--text-main)') : 'var(--text-muted)' }}>
                      {formatTime(log.punchOut)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Hours</div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>
                      {formatMinutes(log.totalMinutes)}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <div>{renderPunchModeBadge(hasPunchIn ? log.punchInMode : null, log.employeeId)}</div>
                  {isPastDate ? (
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem',
                      padding: '0.5rem 0.85rem', minHeight: '48px', borderRadius: '8px',
                      backgroundColor: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)',
                      color: '#ef4444', fontWeight: 700, fontSize: '0.78rem', flex: '1 1 auto',
                    }}>
                      🔒 Past Date (Locked)
                    </span>
                  ) : isFutureDate ? (
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem',
                      padding: '0.5rem 0.85rem', minHeight: '48px', borderRadius: '8px',
                      backgroundColor: 'rgba(100, 116, 139, 0.1)', border: '1px solid rgba(100, 116, 139, 0.25)',
                      color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.78rem', flex: '1 1 auto',
                    }}>
                      ⏳ Future Date
                    </span>
                  ) : (
                    <button
                      onClick={() => openPunchModal(log)}
                      style={{
                        padding: '0.55rem 1rem',
                        minHeight: '48px',
                        borderRadius: '8px',
                        border: isCurrentlyIn ? '1px solid #ef4444' : '1px solid #10b981',
                        backgroundColor: isCurrentlyIn ? 'rgba(239, 68, 68, 0.12)' : isCompleted ? 'rgba(100, 116, 139, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                        color: isCurrentlyIn ? '#ef4444' : isCompleted ? 'var(--text-main)' : '#10b981',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.4rem',
                        flex: '1 1 130px',
                      }}
                    >
                      {isCurrentlyIn ? '🔴 Check-Out' : isCompleted ? '⚡ Punch' : '🟢 Check-In'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* PRINT-ONLY OFFICIAL SIGNATURES FOOTER */}
      {/* ========================================================================= */}
      <div className="print-only print-footer-signatures" style={{ marginTop: '36px', paddingTop: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', textAlign: 'center', width: '100%' }}>
          <div style={{ width: '160px' }}>
            <div style={{ borderBottom: '1.5px solid #0f172a', height: '36px', marginBottom: '6px' }} />
            <div style={{ fontSize: '8.5pt', fontWeight: 800, color: '#0f172a' }}>Prepared By</div>
            <div style={{ fontSize: '7.5pt', color: '#64748b' }}>HR / Timekeeper</div>
          </div>
          <div style={{ width: '160px' }}>
            <div style={{ borderBottom: '1.5px solid #0f172a', height: '36px', marginBottom: '6px' }} />
            <div style={{ fontSize: '8.5pt', fontWeight: 800, color: '#0f172a' }}>Verified By</div>
            <div style={{ fontSize: '7.5pt', color: '#64748b' }}>HOD / Security Supervisor</div>
          </div>
          <div style={{ width: '160px' }}>
            <div style={{ borderBottom: '1.5px solid #0f172a', height: '36px', marginBottom: '6px' }} />
            <div style={{ fontSize: '8.5pt', fontWeight: 800, color: '#0f172a' }}>Approved By</div>
            <div style={{ fontSize: '7.5pt', color: '#64748b' }}>General Manager</div>
          </div>
        </div>
      </div>

      {/* One-Tap Punch Interface Modal */}
      {activePunchEmployee && (
        <div
          className="no-print att-modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
          onClick={() => setActivePunchEmployee(null)}
        >
          <div
            className="att-modal-content"
            style={{
              width: '100%',
              maxWidth: '680px',
              maxHeight: '94vh',
              overflowY: 'auto',
              borderRadius: '24px',
            }}
            onClick={e => e.stopPropagation()}
          >
            <OneTapPunchInterface
              employee={activePunchEmployee}
              punchedBy="ADMIN"
              onBack={() => {
                setActivePunchEmployee(null)
                fetchTeamAttendance(date)
              }}
              onSuccess={() => {
                fetchTeamAttendance(date)
              }}
              autoResetSeconds={3}
            />
          </div>
        </div>
      )}

      {/* Responsive & Print CSS Styles */}
      <style jsx global>{`
        @media screen and (max-width: 767px) {
          .att-unit-tabs {
            flex-wrap: nowrap !important;
            overflow-x: auto !important;
            -webkit-overflow-scrolling: touch !important;
            scrollbar-width: none !important;
            padding-bottom: 4px !important;
          }
          .att-unit-tabs::-webkit-scrollbar {
            display: none !important;
          }
          .att-unit-chip {
            min-height: 48px !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            padding: 0 1rem !important;
          }

          .att-controls-bar {
            flex-direction: column !important;
            align-items: stretch !important;
            gap: 0.75rem !important;
          }

          .att-filters-group {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 0.65rem !important;
            width: 100% !important;
          }

          .att-filter-item {
            flex-direction: column !important;
            align-items: stretch !important;
            gap: 0.3rem !important;
            min-width: 0 !important;
            width: 100% !important;
          }

          .att-filter-date {
            grid-column: 1 / -1 !important;
          }

          .att-field-input,
          .att-field-select {
            width: 100% !important;
            min-height: 48px !important;
            font-size: 16px !important;
            box-sizing: border-box !important;
          }

          .att-field-select {
            padding: 0.55rem 2.1rem 0.55rem 0.65rem !important;
            text-overflow: ellipsis !important;
          }

          .att-actions-group {
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) !important;
            gap: 0.6rem !important;
            width: 100% !important;
          }

          .att-search-input {
            grid-column: 1 / -1 !important;
            width: 100% !important;
            max-width: 100% !important;
            min-width: 0 !important;
            min-height: 48px !important;
            font-size: 16px !important;
            box-sizing: border-box !important;
          }

          .att-btn-print,
          .att-btn-csv {
            width: 100% !important;
            min-width: 0 !important;
            min-height: 48px !important;
            padding: 0.6rem 0.6rem !important;
            font-size: 0.85rem !important;
            white-space: normal !important;
            text-align: center !important;
          }

          .att-btn-restore {
            grid-column: 1 / -1 !important;
            width: 100% !important;
            min-width: 0 !important;
            min-height: 48px !important;
            padding: 0.6rem 0.9rem !important;
            white-space: normal !important;
          }

          .att-stats-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            gap: 0.65rem !important;
          }

          .att-stat-card {
            padding: 0.85rem 0.65rem !important;
            height: 100% !important;
            justify-content: center !important;
          }

          .att-desktop-table {
            display: none !important;
          }

          .att-mobile-cards {
            display: flex !important;
            flex-direction: column !important;
            gap: 0.75rem !important;
            padding: 0.75rem !important;
          }

          .att-modal-backdrop {
            padding: max(0.5rem, env(safe-area-inset-top)) max(0.5rem, env(safe-area-inset-right)) max(0.5rem, env(safe-area-inset-bottom)) max(0.5rem, env(safe-area-inset-left)) !important;
          }

          .att-modal-content {
            max-height: 90vh !important;
            max-height: 90dvh !important;
            border-radius: 16px !important;
          }
        }

        @media screen and (max-width: 359px) {
          .att-filters-group {
            grid-template-columns: 1fr !important;
          }
          .att-hide-xs {
            display: none !important;
          }
        }

        @media screen {
          .print-only,
          .print-only-cell {
            display: none !important;
          }
        }

        @media print {
          @page {
            size: A4 landscape;
            margin: 8mm 10mm 10mm 10mm;
          }

          /* Force high contrast crisp paper formatting */
          html, body {
            background: #ffffff !important;
            color: #0f172a !important;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif !important;
            font-size: 8.5pt !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          /* Hide app sidebars, topbars, buttons, controls, search, and navigation */
          aside, nav, header, [class*="sidebar"], [class*="topnavbar"], .no-print, button, input, select, .header {
            display: none !important;
          }

          .print-only {
            display: block !important;
          }

          .print-only-cell {
            display: table-cell !important;
          }

          .page-container {
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
            width: 100% !important;
          }

          .attendance-sheet-card {
            background: #ffffff !important;
            border: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            padding: 0 !important;
            overflow: visible !important;
          }

          .table-scroll-container {
            overflow: visible !important;
            max-height: none !important;
            width: 100% !important;
          }

          table {
            width: 100% !important;
            min-width: 100% !important;
            border-collapse: collapse !important;
            font-size: 8pt !important;
          }

          thead {
            display: table-header-group !important;
          }

          tr {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }

          th {
            background-color: #f1f5f9 !important;
            color: #0f172a !important;
            font-weight: 800 !important;
            border: 1px solid #94a3b8 !important;
            padding: 6px 8px !important;
            font-size: 7.5pt !important;
            text-transform: uppercase !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          td {
            border: 1px solid #cbd5e1 !important;
            padding: 5px 8px !important;
            color: #0f172a !important;
            font-size: 8pt !important;
            background-color: transparent !important;
          }

          tr:nth-child(even) td {
            background-color: #f8fafc !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .print-footer-signatures {
            display: flex !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
        }
      `}</style>

    </div>
  )
}
