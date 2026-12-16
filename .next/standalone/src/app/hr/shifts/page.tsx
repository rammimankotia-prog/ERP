import { Suspense } from 'react'
import ShiftsManager from './ShiftsManager'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Shift & Roster Manager | Godwin ERP',
  description: 'Manage staff schedules with interactive weekly and monthly rosters across all units'
}

export default function ShiftsPage() {
  return (
    <div className="page-container" style={{ minHeight: '100%' }}>
      <Suspense fallback={null}>
        <ShiftsManager />
      </Suspense>
    </div>
  )
}
