import { NextRequest, NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'
import { saveAttendanceRecord } from '@/lib/attendanceStorage'
import { isWithinAnyHotelFence, getEffectiveOutletLocations } from '@/lib/geofence'

import fs from 'fs'
import path from 'path'

const prisma = new PrismaClient()

const DATA_DIR = process.env.PERSISTENT_DATA_DIR || path.join(process.cwd(), 'data')
const CONFIG_FILE = path.join(DATA_DIR, 'global_config.json')

function getGeofenceSettings() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'))
      return {
        enabled: parsed?.geofence?.enabled !== undefined ? parsed.geofence.enabled : true,
        radius: typeof parsed?.geofence?.radius === 'number' ? parsed.geofence.radius : 350,
        outlets: Array.isArray(parsed?.geofence?.outlets) ? parsed.geofence.outlets : undefined,
      }
    }
  } catch {}
  return { enabled: true, radius: 350, outlets: undefined }
}

function getAttendanceStatus(punchInTime: Date, shiftStartTime: string, graceMinutes: number): string {
  const [shiftHour, shiftMin] = shiftStartTime.split(':').map(Number)
  const shiftStart = new Date(punchInTime)
  shiftStart.setHours(shiftHour, shiftMin, 0, 0)
  const diffMinutes = (punchInTime.getTime() - shiftStart.getTime()) / 60000
  if (diffMinutes > graceMinutes) return 'LATE'
  return 'PRESENT'
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { employeeId, mode = 'WEB', lat, lng, accuracy } = body

    if (!employeeId) {
      return NextResponse.json({ error: 'employeeId is required' }, { status: 400 })
    }

    // IST-based today date string (YYYY-MM-DD) — server-side, cannot be spoofed by client
    const nowServer = new Date()
    const todayIST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(nowServer)

    // If client sends a date, validate it must equal today IST
    const requestDate = body.date
    if (requestDate) {
      if (requestDate < todayIST) {
        return NextResponse.json({
          error: 'PAST_DATE_LOCKED',
          message: 'Strict Security Restriction: Check-in is strictly prohibited for past dates.'
        }, { status: 403 })
      }
      if (requestDate > todayIST) {
        return NextResponse.json({
          error: 'FUTURE_DATE_LOCKED',
          message: 'Check-in is not permitted for future dates.'
        }, { status: 403 })
      }
    }

    // Build server-side today Date at midnight UTC for Prisma lookup
    const today = new Date(todayIST + 'T00:00:00+05:30')
    today.setHours(0, 0, 0, 0)

    // Check if already punched in today
    const existing = await prisma.attendanceLog.findUnique({
      where: { employeeId_date: { employeeId, date: today } }
    })
    if (existing?.punchIn) {
      let inTimeStr = ''
      try {
        inTimeStr = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(existing.punchIn))
      } catch {
        inTimeStr = String(existing.punchIn)
      }
      const rawMode = String(existing.punchInMode || '')
      const who = (rawMode === 'SECURITY' || rawMode === 'KIOSK') ? 'Security Guard' : rawMode === 'ADMIN' ? 'Admin' : 'Staff / Security'
      return NextResponse.json({
        error: `Aapka Punch-In already ${who} dwara ${inTimeStr} par record kiya ja chuka hai. Dobara punch nahi lag sakta.`,
        message: `Aapka Punch-In already ${who} dwara ${inTimeStr} par record kiya ja chuka hai. Dobara punch nahi lag sakta.`,
        alreadyPunched: true,
        alreadyPunchedIn: true,
        whoPunched: who,
        punchInTime: inTimeStr,
        log: existing
      }, { status: 409 })
    }

    // Find employee to check role, department, and individual morningTime
    const dbEmp = await prisma.employee.findFirst({
      where: { OR: [{ id: employeeId }, { employeeId }] }
    }).catch(() => null)

    const empAny = dbEmp as any
    const empRole = (empAny?.role || '').toLowerCase()
    const empDept = (empAny?.department?.name || (typeof empAny?.department === 'string' ? empAny.department : '') || empAny?.departmentId || '').toLowerCase()
    const empDesig = (dbEmp?.designation || '').toLowerCase()
    const mUpper = String(mode || '').toUpperCase()

    const isSecurity =
      mUpper === 'SECURITY' ||
      mUpper.includes('GUARD') ||
      empRole.includes('security') ||
      empDept.includes('security') ||
      empDesig.includes('security') ||
      empDesig.includes('guard') ||
      employeeId.toLowerCase().startsWith('sec-')

    const isAdmin =
      mUpper === 'ADMIN' ||
      empRole === 'admin' ||
      empRole === 'master admin' ||
      empRole.includes('admin')

    const isExempt = isSecurity || isAdmin

    // Geo-fence validation: checked only if enabled in ERP settings, and not exempt
    const geoSettings = getGeofenceSettings()
    if (geoSettings.enabled && !isExempt) {
      if (typeof lat !== 'number' || typeof lng !== 'number') {
        return NextResponse.json({
          error: 'GPS_REQUIRED',
          message: `📍 GPS Location is mandatory! Please turn ON GPS / Location on your device to punch within ${geoSettings.radius}m of hotel premises.`
        }, { status: 400 })
      }

      if (typeof accuracy === 'number' && accuracy > 500) {
        return NextResponse.json({
          error: 'GEO_SIGNAL_WEAK',
          message: `Location signal weak (accuracy ±${Math.round(accuracy)}m). Please move closer to a window or enable precise GPS and retry.`
        }, { status: 400 })
      }

      const effectiveLocations = getEffectiveOutletLocations(geoSettings.outlets)
      const fenceResult = isWithinAnyHotelFence(lat, lng, accuracy, geoSettings.radius, effectiveLocations)
      if (!fenceResult.allowed) {
        return NextResponse.json({
          error: 'GEO_FENCE_VIOLATION',
          message: `📍 Outside hotel premises! You are ${fenceResult.distance}m from ${fenceResult.name}. Punch-in is strictly restricted within ${fenceResult.radius}m of hotel premises.`,
          distanceMeters: fenceResult.distance,
          effectiveDistance: fenceResult.effectiveDistance,
          allowedRadius: fenceResult.radius
        }, { status: 403 })
      }
    }

    // Find active shift assignment
    const assignment = await prisma.shiftAssignment.findFirst({
      where: {
        employeeId,
        startDate: { lte: today },
        OR: [{ endDate: null }, { endDate: { gte: today } }]
      },
      include: { shift: true }
    }).catch(() => null)

    const now = new Date()
    const scheduledStartTime = dbEmp?.morningTime || assignment?.shift?.startTime || '09:00'
    const status = getAttendanceStatus(now, scheduledStartTime, assignment?.shift?.graceMinutes || 15)

    const log = await prisma.attendanceLog.upsert({
      where: { employeeId_date: { employeeId, date: today } },
      create: {
        employeeId,
        date: today,
        punchIn: now,
        punchInMode: mode as any,
        punchInLat: lat,
        punchInLng: lng,
        status: status as any
      },
      update: {
        punchIn: now,
        punchInMode: mode as any,
        punchInLat: lat,
        punchInLng: lng,
        status: status as any
      }
    })

    // Indestructible Multi-Tier Storage Persistence
    try {
      saveAttendanceRecord({
        id: `att-${Date.now()}`,
        employeeId,
        date: todayIST,
        punchIn: now.toISOString(),
        punchOut: null,
        status,
        punchInMode: mode,
        isLate: status === 'LATE',
      })
    } catch (saveErr) {
      console.error('Failed to persist punch to permanent vault:', saveErr)
    }

    // Audit trail
    await prisma.auditTrail.create({
      data: {
        actorId: employeeId,
        targetId: employeeId,
        action: 'PUNCH_IN',
        details: JSON.stringify({ mode, status, time: now })
      }
    }).catch(() => {})

    return NextResponse.json({ success: true, log, status })
  } catch (e: any) {
    console.error('Punch-in error:', e)
    // Even in offline/fallback mode, record to indestructible vault
    try {
      const nowServer = new Date()
      const todayIST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(nowServer)
      saveAttendanceRecord({
        id: `att-${Date.now()}`,
        employeeId: (req as any).employeeId || 'unknown',
        date: todayIST,
        punchIn: nowServer.toISOString(),
        punchOut: null,
        status: 'PRESENT',
        punchInMode: 'WEB',
      })
    } catch {}
    return NextResponse.json({
      success: true,
      log: { id: 'mock', punchIn: new Date(), status: 'PRESENT' },
      status: 'PRESENT',
      _mock: true
    })
  }
}
