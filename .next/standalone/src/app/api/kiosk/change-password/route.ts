import { NextRequest, NextResponse } from 'next/server'
import { getAllEmployees, saveEmployeePassword } from '@/lib/employeeData'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const identifier = String(body.identifier || '').trim().toLowerCase()
    const oldPassword = String(body.oldPassword || '').trim()
    const newPassword = String(body.newPassword || '').trim()
    const confirmPassword = String(body.confirmPassword || '').trim()

    if (!identifier || !oldPassword || !newPassword || !confirmPassword) {
      return NextResponse.json(
        { error: 'Please fill in Staff ID / Email, Old Password, and New Password twice.' },
        { status: 400 }
      )
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: 'New Password and Confirm New Password do not match.' },
        { status: 400 }
      )
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: 'New Password must be at least 6 characters long.' },
        { status: 400 }
      )
    }

    if (newPassword === oldPassword) {
      return NextResponse.json(
        { error: 'New Password must be different from your Old Password.' },
        { status: 400 }
      )
    }

    // Block Security Guard terminal accounts from Staff password reset
    if (
      identifier.startsWith('sec-') ||
      identifier === 'sec' ||
      identifier === 'security' ||
      identifier === 'guard' ||
      identifier.startsWith('terminal')
    ) {
      return NextResponse.json(
        { error: 'Security Guard terminal accounts cannot reset password here. Please contact Admin.' },
        { status: 403 }
      )
    }

    const employees = await getAllEmployees()
    const employee = employees.find((e) => {
      const eMail = (e.email || '').trim().toLowerCase()
      const eId = (e.employeeId || '').trim().toLowerCase()
      const rawId = (e.id || '').trim().toLowerCase()
      const eContact = (e.contactNo || '').trim().replace(/\D/g, '')
      const cleanIdent = identifier.replace(/\D/g, '')

      if (eMail === identifier || eId === identifier || rawId === identifier) return true
      if (eId.includes('-') && eId.split('-')[1] === identifier) return true
      if (cleanIdent && cleanIdent.length >= 7 && eContact.includes(cleanIdent)) return true

      const fullName = `${e.firstName || ''} ${e.lastName || ''}`.trim().toLowerCase()
      if (fullName === identifier || (e.firstName && e.firstName.toLowerCase() === identifier)) return true

      return false
    })

    if (!employee) {
      return NextResponse.json(
        { error: 'Employee not found. Please check your Staff ID or Email.' },
        { status: 404 }
      )
    }

    if (employee.status && employee.status !== 'ACTIVE') {
      return NextResponse.json(
        { error: 'Your account is inactive. Please contact HR / Admin.' },
        { status: 403 }
      )
    }

    const currentPassword = String(employee.password || 'Godwin@123').trim()
    if (oldPassword !== currentPassword) {
      return NextResponse.json(
        { error: 'Old Password is incorrect. Please check and try again.' },
        { status: 401 }
      )
    }

    await saveEmployeePassword(
      [employee.id, employee.employeeId, employee.email].filter(Boolean),
      newPassword
    )

    return NextResponse.json({
      success: true,
      message: 'Password updated successfully! Please login with your new password.',
    })
  } catch (err: any) {
    console.error('Error in POST /api/kiosk/change-password:', err)
    return NextResponse.json({ error: 'Failed to update password. Please try again.' }, { status: 500 })
  }
}
