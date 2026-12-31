import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const MASTER_ADMIN_IDS = new Set(['admin-001', 'admin-002', 'admin-003', 'admin-004'])
const MASTER_ADMIN_EMAILS = new Set([
  'mail@godwinhotels.com',
  'generalmanager@godwinhotels.com',
  'ksareen@godwinhotels.com',
  'vsareen@godwinhotels.com',
])

function isAuthorizedAdmin(req: NextRequest): boolean {
  try {
    const raw = req.cookies.get('GODWIN_LOGGED_IN_USER')?.value
    if (!raw) return false
    const user = JSON.parse(decodeURIComponent(raw))
    const role = String(user?.role || '').toLowerCase()
    const id = String(user?.id || '').toLowerCase()
    const email = String(user?.email || '').toLowerCase()
    return (
      role === 'master admin' ||
      role === 'admin' ||
      MASTER_ADMIN_IDS.has(id) ||
      MASTER_ADMIN_EMAILS.has(email)
    )
  } catch {
    return false
  }
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedAdmin(req)) {
    return NextResponse.json({ error: 'Unauthorized: Master Admin access required' }, { status: 403 })
  }

  try {
    const body = await req.json().catch(() => ({}))
    const clearAll = body?.clearAll !== false
    const managerNames: string[] = Array.isArray(body?.managerNames)
      ? body.managerNames.map((n: unknown) => String(n).trim()).filter(Boolean)
      : []

    if (clearAll || managerNames.length === 0) {
      const dailyExpenses = await prisma.dailyExpense.deleteMany({})
      const tourExpenses = await prisma.tourExpense.deleteMany({})
      const quotationTours = await prisma.quotationTour.deleteMany({})

      return NextResponse.json({
        success: true,
        scope: 'ALL_TOURS',
        deleted: {
          dailyExpenses: dailyExpenses.count,
          tourExpenses: tourExpenses.count,
          quotationTours: quotationTours.count,
        },
      })
    }

    const matchingUsers = await prisma.user.findMany({
      where: {
        OR: managerNames.map((name) => ({
          name: { equals: name, mode: 'insensitive' },
        })),
      },
      select: { id: true, name: true },
    })

    const managerIds = matchingUsers.map((u) => u.id)
    if (managerIds.length === 0) {
      return NextResponse.json({
        success: true,
        scope: 'MANAGERS',
        matchedManagers: [],
        deleted: { dailyExpenses: 0, tourExpenses: 0, quotationTours: 0 },
      })
    }

    const expenses = await prisma.tourExpense.findMany({
      where: { managerId: { in: managerIds } },
      select: { id: true, quotationTourId: true },
    })
    const expenseIds = expenses.map((e) => e.id)
    const tourIds = expenses.map((e) => e.quotationTourId)

    const dailyExpenses = expenseIds.length
      ? await prisma.dailyExpense.deleteMany({ where: { tourExpenseId: { in: expenseIds } } })
      : { count: 0 }
    const tourExpenses = expenseIds.length
      ? await prisma.tourExpense.deleteMany({ where: { id: { in: expenseIds } } })
      : { count: 0 }
    const quotationTours = tourIds.length
      ? await prisma.quotationTour.deleteMany({ where: { id: { in: tourIds } } })
      : { count: 0 }

    return NextResponse.json({
      success: true,
      scope: 'MANAGERS',
      matchedManagers: matchingUsers,
      deleted: {
        dailyExpenses: dailyExpenses.count,
        tourExpenses: tourExpenses.count,
        quotationTours: quotationTours.count,
      },
    })
  } catch (error: any) {
    console.error('Error clearing tours:', error)
    return NextResponse.json(
      { error: error?.message || 'Failed to clear tours' },
      { status: 500 }
    )
  }
}
