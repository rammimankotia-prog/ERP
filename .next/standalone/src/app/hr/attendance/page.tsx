import { Suspense } from 'react'
import AttendanceDashboard from './AttendanceDashboard'

export const metadata = {
  title: 'Attendance | Godwin ERP',
  description: 'Employee attendance tracking for Godwin Hotels'
}

export default function AttendancePage() {
  return (
    <div className="page-container" style={{ maxWidth: '1200px' }}>
      <div className="header no-print">
        <div>
          <h1 style={{ color: 'var(--text-main)', marginBottom: '0.25rem' }}>Attendance</h1>
          <p>Track daily punch-in/out across Web, GPS, and Biometric modes.</p>
        </div>
      </div>
      <Suspense fallback={null}>
        <AttendanceDashboard />
      </Suspense>
    </div>
  )
}
