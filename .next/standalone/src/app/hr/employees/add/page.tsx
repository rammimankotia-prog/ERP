import Link from "next/link";
import { getBranches, getDepartments } from "../../actions";
import AddEmployeeForm from "./AddEmployeeForm";

export const dynamic = 'force-dynamic'

export default async function AddEmployeePage() {
  const [branches, departments] = await Promise.all([
    getBranches().catch(() => []),
    getDepartments().catch(() => []),
  ]);

  return (
    <div className="page-container add-emp-page" style={{ maxWidth: '1080px' }}>
      {/* Breadcrumb & Friendly Onboarding Hero */}
      <div style={{ marginBottom: '1.5rem' }}>
        <Link
          href="/hr/employees"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            color: 'var(--text-muted)',
            fontSize: '0.9rem',
            fontWeight: 600,
            textDecoration: 'none',
            marginBottom: '0.75rem',
            minHeight: '44px',
            transition: 'color 0.15s ease',
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
          Back to Employee Directory
        </Link>

        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: '16px',
            padding: 'clamp(1rem, 3vw, 1.5rem)',
            boxShadow: 'var(--shadow)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <h1
                style={{
                  fontSize: 'clamp(1.35rem, 4vw, 1.75rem)',
                  fontWeight: 800,
                  color: 'var(--text-main)',
                  letterSpacing: '-0.025em',
                  margin: 0,
                }}
              >
                Add New Employee
              </h1>
              <span
                style={{
                  padding: '4px 12px',
                  borderRadius: '999px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  backgroundColor: 'rgba(37, 99, 235, 0.12)',
                  color: 'var(--primary)',
                  border: '1px solid rgba(37, 99, 235, 0.2)',
                }}
              >
                ✨ Staff Onboarding
              </span>
            </div>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              Create a staff profile, assign their outlet &amp; shift schedule, and auto-generate kiosk login credentials.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            {['1. Personal', '2. Outlet & Role', '3. Shift & Off'].map((step) => (
              <span
                key={step}
                style={{
                  padding: '0.35rem 0.7rem',
                  borderRadius: '8px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  backgroundColor: 'var(--bg-main)',
                  border: '1px solid var(--border)',
                  color: 'var(--text-muted)',
                }}
              >
                {step}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Form Card */}
      <AddEmployeeForm branches={branches} departments={departments} />
    </div>
  );
}
