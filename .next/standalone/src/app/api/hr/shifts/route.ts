import { NextRequest, NextResponse } from 'next/server'
import {
  getMergedShifts,
  updateShift,
  createShift,
  deleteShift,
  normalizeShiftUnit,
  ShiftRecord,
  DEFAULT_SHIFTS,
} from '@/lib/shiftStorage'

export const dynamic = 'force-dynamic'

function filterShiftsByUnit(shifts: ShiftRecord[], unit?: string | null): ShiftRecord[] {
  if (!unit || unit.toUpperCase() === 'ALL') return shifts
  const targetUnit = normalizeShiftUnit(unit)
  return shifts.filter((s) => normalizeShiftUnit(s.branchId) === targetUnit)
}

// ─── GET: Fetch defined shifts (optionally scoped by unit) ─────────────────────
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const unit = searchParams.get('unit')
    const allShifts = getMergedShifts()
    const shifts = filterShiftsByUnit(allShifts, unit)
    return NextResponse.json({ shifts, allShifts })
  } catch (e: any) {
    return NextResponse.json({ shifts: DEFAULT_SHIFTS, error: e.message })
  }
}

// ─── POST: Create a new shift ──────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { name, type, startTime, endTime, firstSlot, secondSlot, breakTime, graceMinutes, branchId } = body

    if (!name || !startTime || !endTime) {
      return NextResponse.json({ error: 'name, startTime, endTime are required' }, { status: 400 })
    }

    const newShift: ShiftRecord = {
      id: 'shift-' + Date.now(),
      name,
      type: type || 'FIXED',
      startTime,
      endTime,
      firstSlot: firstSlot || null,
      secondSlot: secondSlot || null,
      breakTime: breakTime || null,
      graceMinutes: typeof graceMinutes === 'number' ? graceMinutes : 15,
      branchId: branchId || 'mock-1',
    }

    createShift(newShift)
    const allShifts = getMergedShifts()

    return NextResponse.json({ shift: newShift, shifts: allShifts }, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Failed to create shift' }, { status: 500 })
  }
}

// ─── PUT: Update an existing shift ─────────────────────────────────────────────
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json()
    const { id, unit, ...updates } = body

    if (!id) {
      return NextResponse.json({ error: 'Shift id is required' }, { status: 400 })
    }

    const allBefore = getMergedShifts()
    const existing = allBefore.find((s) => s.id === id)
    if (!existing) {
      return NextResponse.json({ error: `Shift with id "${id}" not found` }, { status: 404 })
    }

    // Ensure edits stay strictly within the target outlet
    if (unit && unit.toUpperCase() !== 'ALL') {
      const targetUnit = normalizeShiftUnit(unit)
      const shiftUnit = normalizeShiftUnit(existing.branchId)
      if (targetUnit !== shiftUnit) {
        return NextResponse.json(
          { error: `Shift "${existing.name}" belongs to another unit and cannot be modified from this outlet.` },
          { status: 403 }
        )
      }
    }

    const updated = updateShift(id, updates)

    if (!updated) {
      return NextResponse.json({ error: `Shift with id "${id}" not found` }, { status: 404 })
    }

    const allShifts = getMergedShifts()
    const shifts = filterShiftsByUnit(allShifts, unit)
    return NextResponse.json({ success: true, shift: updated, shifts, allShifts })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Failed to update shift' }, { status: 500 })
  }
}

// ─── DELETE: Remove a shift ────────────────────────────────────────────────────
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')
    const unit = searchParams.get('unit')

    if (!id) {
      return NextResponse.json({ error: 'Shift id is required' }, { status: 400 })
    }

    if (unit && unit.toUpperCase() !== 'ALL') {
      const existing = getMergedShifts().find((s) => s.id === id)
      if (existing && normalizeShiftUnit(existing.branchId) !== normalizeShiftUnit(unit)) {
        return NextResponse.json(
          { error: `Shift "${existing.name}" belongs to another unit and cannot be deleted from this outlet.` },
          { status: 403 }
        )
      }
    }

    const remainingAll = deleteShift(id)
    const remaining = filterShiftsByUnit(remainingAll, unit)
    return NextResponse.json({ success: true, shifts: remaining, allShifts: remainingAll })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Failed to delete shift' }, { status: 500 })
  }
}

