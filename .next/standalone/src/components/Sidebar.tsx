'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from '@/components/ThemeProvider';
import { useAuth } from '@/components/AuthProvider';
import { useSidebar } from '@/components/SidebarContext';

export default function Sidebar() {
  const pathname = usePathname();
  const { theme } = useTheme();
  const { user, logout, hasPermission, isMasterAdmin } = useAuth();
  const { isCollapsed, isMobileOpen, closeMobileSidebar } = useSidebar();
  const [terminalsOpen, setTerminalsOpen] = useState(false);
  const [attendanceMenuOpen, setAttendanceMenuOpen] = useState(pathname.startsWith('/hr/attendance'));
  const [shiftsMenuOpen, setShiftsMenuOpen] = useState(pathname.startsWith('/hr/shifts'));
  const [leaveMenuOpen, setLeaveMenuOpen] = useState(pathname.startsWith('/hr/leave'));
  const [reportsMenuOpen, setReportsMenuOpen] = useState(pathname.startsWith('/hr/reports'));

  // Auto-close mobile sidebar whenever pathname changes
  useEffect(() => {
    closeMobileSidebar();
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const cleanPath = (pathname || '').split('?')[0].replace(/\/$/, '') || '/';
  if (!user || !isMasterAdmin || cleanPath.startsWith('/login') || cleanPath.startsWith('/logout') || cleanPath.startsWith('/admin/login') || cleanPath.startsWith('/kiosk')) return null;

  // Helper: show HR sublink only if user has view permission
  const canSee = (module: string) => isMasterAdmin || hasPermission(module, 'view');

  // Check if ANY hr module is visible (to show parent HR & Attendance link)
  const showHR = canSee('hr.employees') || canSee('hr.attendance') || canSee('hr.shifts') ||
    canSee('hr.leave') || canSee('hr.payroll') || canSee('hr.reports');

  const isLight = theme === 'light';

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      <div
        className={`sidebar-backdrop ${isMobileOpen ? 'active' : ''}`}
        onClick={closeMobileSidebar}
        aria-hidden={!isMobileOpen}
      />

      {/* Main Sidebar (Desktop Sticky + Mobile Drawer) */}
      <aside
        className={`sidebar no-print ${isCollapsed ? 'desktop-collapsed' : ''} ${isMobileOpen ? 'mobile-open' : ''}`}
        style={{
          background: isLight ? '#ffffff' : '#0f172a',
          borderRight: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b',
        }}
      >
        {/* Header with Title & Mobile Close Button */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
          padding: '0 0.25rem',
          minWidth: 0
        }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <img
                src="/godwin_logo.svg"
                alt="Godwin Hotels Logo"
                width={34}
                height={34}
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  objectFit: 'contain',
                  flexShrink: 0,
                  boxShadow: '0 2px 6px rgba(0,0,0,0.18)'
                }}
              />
              <h2 style={{
                color: isLight ? '#1e293b' : 'white',
                letterSpacing: '-0.02em',
                fontSize: '1.15rem',
                fontWeight: 900,
                margin: 0,
                whiteSpace: 'nowrap'
              }}>
                GODWIN ERP
              </h2>
            </div>
            <p style={{
              color: isLight ? '#64748b' : '#94a3b8',
              fontSize: '0.68rem',
              marginTop: '0.2rem',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              margin: 0
            }}>
              HR &amp; Attendance Software
            </p>
          </div>

          {/* Close button - visible only on mobile/tablet drawer */}
          <button
            type="button"
            onClick={closeMobileSidebar}
            className="mobile-close-btn"
            aria-label="Close Navigation Menu"
            style={{
              background: isLight ? '#f1f5f9' : 'rgba(255, 255, 255, 0.1)',
              border: isLight ? '1px solid #e2e8f0' : '1px solid rgba(255, 255, 255, 0.1)',
              color: isLight ? '#475569' : '#cbd5e1',
              fontSize: '1.2rem',
              lineHeight: 1,
              cursor: 'pointer',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '8px',
              flexShrink: 0
            }}
          >
            ✕
          </button>
        </div>

        {/* Navigation Items */}
        <nav style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.35rem',
          flex: 1,
          overflowY: 'auto',
          paddingRight: '0.25rem'
        }}>
          {/* Quick Punch Terminal (Collapsible) */}
          <button
            type="button"
            className="nav-link-hover"
            onClick={() => setTerminalsOpen(o => !o)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              width: '100%',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.93rem',
              fontWeight: pathname.startsWith('/kiosk') ? 700 : 500,
              color: pathname.startsWith('/kiosk') ? 'var(--primary)' : (theme === 'light' ? '#334155' : '#cbd5e1'),
              backgroundColor: pathname.startsWith('/kiosk') ? 'rgba(37, 99, 235, 0.1)' : 'transparent',
              transition: 'all 0.15s ease',
              textAlign: 'left',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
              <span style={{ fontSize: '1.1rem', flexShrink: 0 }}>⚡</span>
              <span>Punch In / Out</span>
            </span>
            <span style={{ fontSize: '0.72rem', opacity: 0.7 }}>{terminalsOpen ? '▾' : '▸'}</span>
          </button>
          {terminalsOpen && (
            <div style={{
              marginLeft: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.2rem',
              borderLeft: '2px solid rgba(16, 185, 129, 0.35)',
              paddingLeft: '0.75rem',
              marginBottom: '0.25rem'
            }}>
              <SubLink
                href="/kiosk?terminal=1"
                label="Terminal 1 · Godwin"
                active={false}
                theme={theme}
                onClick={closeMobileSidebar}
              />
              <SubLink
                href="/kiosk?terminal=2"
                label="Terminal 2 · Delish Mama"
                active={false}
                theme={theme}
                onClick={closeMobileSidebar}
              />
              <SubLink
                href="/kiosk?terminal=3"
                label="Terminal 3 · Delish Gelato"
                active={false}
                theme={theme}
                onClick={closeMobileSidebar}
              />
              <SubLink
                href="/kiosk?terminal=4"
                label="Terminal 4 · Valken"
                active={false}
                theme={theme}
                onClick={closeMobileSidebar}
              />
            </div>
          )}

          {showHR && (
            <>
              <NavLink
                href="/hr/employees"
                icon="👔"
                label="HR & Attendance"
                active={pathname.startsWith('/hr')}
                theme={theme}
                onClick={closeMobileSidebar}
              />
              <div style={{
                marginLeft: '1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.2rem',
                borderLeft: '2px solid rgba(37, 99, 235, 0.3)',
                paddingLeft: '0.75rem'
              }}>
                {canSee('hr.employees') && (
                  <>
                    <SubLink
                      href="/hr/employees"
                      label="Employees"
                      active={pathname === '/hr/employees' || (pathname.startsWith('/hr/employees/') && !pathname.startsWith('/hr/employees/add'))}
                      theme={theme}
                      onClick={closeMobileSidebar}
                    />
                    <SubLink
                      href="/hr/employees/add"
                      label="+ Add New Employee"
                      active={pathname.startsWith('/hr/employees/add')}
                      theme={theme}
                      onClick={closeMobileSidebar}
                    />
                  </>
                )}
                {canSee('hr.attendance') && (
                  <>
                    <button
                      type="button"
                      className="nav-link-hover"
                      onClick={() => setAttendanceMenuOpen(o => !o)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        width: '100%',
                        padding: '0.55rem 0.75rem',
                        borderRadius: '8px',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '0.88rem',
                        fontWeight: pathname.startsWith('/hr/attendance') ? 700 : 500,
                        color: pathname.startsWith('/hr/attendance') ? 'var(--primary)' : (theme === 'light' ? '#475569' : '#94a3b8'),
                        backgroundColor: pathname.startsWith('/hr/attendance') ? 'rgba(37, 99, 235, 0.08)' : 'transparent',
                        transition: 'all 0.15s ease',
                        textAlign: 'left',
                      }}
                    >
                      <span>Attendance Sheet</span>
                      <span style={{ fontSize: '0.72rem', opacity: 0.7 }}>{attendanceMenuOpen ? '▾' : '▸'}</span>
                    </button>
                    {attendanceMenuOpen && (
                      <div style={{
                        marginLeft: '0.75rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.15rem',
                        borderLeft: '2px solid rgba(59, 130, 246, 0.25)',
                        paddingLeft: '0.65rem',
                      }}>
                        <SubLink
                          href="/hr/attendance"
                          label="All Units"
                          active={false}
                          theme={theme}
                          onClick={closeMobileSidebar}
                        />
                        <SubLink
                          href="/hr/attendance?unit=godwin"
                          label="Godwin"
                          active={false}
                          theme={theme}
                          onClick={closeMobileSidebar}
                        />
                        <SubLink
                          href="/hr/attendance?unit=delish-mama"
                          label="Delish Mama"
                          active={false}
                          theme={theme}
                          onClick={closeMobileSidebar}
                        />
                        <SubLink
                          href="/hr/attendance?unit=delish-gelato"
                          label="Delish Mama Gelato"
                          active={false}
                          theme={theme}
                          onClick={closeMobileSidebar}
                        />
                        <SubLink
                          href="/hr/attendance?unit=valken"
                          label="Valken"
                          active={false}
                          theme={theme}
                          onClick={closeMobileSidebar}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}

          <div style={{
            margin: '0.85rem 0.5rem',
            borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b'
          }} />

          {canSee('hr.shifts') && (
            <>
              <button
                type="button"
                className="nav-link-hover"
                onClick={() => setShiftsMenuOpen(o => !o)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  padding: '0.75rem 1rem',
                  borderRadius: '10px',
                  width: '100%',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.93rem',
                  fontWeight: pathname.startsWith('/hr/shifts') ? 700 : 500,
                  color: pathname.startsWith('/hr/shifts') ? 'var(--primary)' : (theme === 'light' ? '#334155' : '#cbd5e1'),
                  backgroundColor: pathname.startsWith('/hr/shifts') ? 'rgba(37, 99, 235, 0.1)' : 'transparent',
                  transition: 'all 0.15s ease',
                  textAlign: 'left',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                  <span style={{ fontSize: '1.1rem', flexShrink: 0 }}>🕒</span>
                  <span>Shift Manager</span>
                </span>
                <span style={{ fontSize: '0.72rem', opacity: 0.7 }}>{shiftsMenuOpen ? '▾' : '▸'}</span>
              </button>
              {shiftsMenuOpen && (
                <div style={{
                  marginLeft: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.15rem',
                  borderLeft: '2px solid rgba(59, 130, 246, 0.25)',
                  paddingLeft: '0.75rem',
                }}>
                  <SubLink
                    href="/hr/shifts"
                    label="All Units"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                  <SubLink
                    href="/hr/shifts?unit=godwin"
                    label="Godwin"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                  <SubLink
                    href="/hr/shifts?unit=delish-mama"
                    label="Delish Mama"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                  <SubLink
                    href="/hr/shifts?unit=delish-gelato"
                    label="Delish Mama Gelato"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                  <SubLink
                    href="/hr/shifts?unit=valken"
                    label="Valken"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                </div>
              )}
            </>
          )}
          {canSee('hr.leave') && (
            <>
              <button
                type="button"
                className="nav-link-hover"
                onClick={() => setLeaveMenuOpen(o => !o)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  padding: '0.75rem 1rem',
                  borderRadius: '10px',
                  width: '100%',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.93rem',
                  fontWeight: pathname.startsWith('/hr/leave') ? 700 : 500,
                  color: pathname.startsWith('/hr/leave') ? 'var(--primary)' : (theme === 'light' ? '#334155' : '#cbd5e1'),
                  backgroundColor: pathname.startsWith('/hr/leave') ? 'rgba(37, 99, 235, 0.1)' : 'transparent',
                  transition: 'all 0.15s ease',
                  textAlign: 'left',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                  <span style={{ fontSize: '1.1rem', flexShrink: 0 }}>🏖️</span>
                  <span>Leave</span>
                </span>
                <span style={{ fontSize: '0.72rem', opacity: 0.7 }}>{leaveMenuOpen ? '▾' : '▸'}</span>
              </button>
              {leaveMenuOpen && (
                <div style={{
                  marginLeft: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.15rem',
                  borderLeft: '2px solid rgba(59, 130, 246, 0.25)',
                  paddingLeft: '0.75rem',
                }}>
                  <SubLink
                    href="/hr/leave"
                    label="All Units"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                  <SubLink
                    href="/hr/leave?unit=godwin"
                    label="Godwin"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                  <SubLink
                    href="/hr/leave?unit=delish-mama"
                    label="Delish Mama"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                  <SubLink
                    href="/hr/leave?unit=delish-gelato"
                    label="Delish Mama Gelato"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                  <SubLink
                    href="/hr/leave?unit=valken"
                    label="Valken"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                </div>
              )}
            </>
          )}
          {canSee('hr.payroll') && (
            <NavLink
              href="/hr/payroll"
              icon="💰"
              label="Payroll"
              active={pathname.startsWith('/hr/payroll')}
              theme={theme}
              onClick={closeMobileSidebar}
            />
          )}
          {canSee('hr.reports') && (
            <>
              <button
                type="button"
                className="nav-link-hover"
                onClick={() => setReportsMenuOpen(o => !o)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  padding: '0.75rem 1rem',
                  borderRadius: '10px',
                  width: '100%',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.93rem',
                  fontWeight: pathname.startsWith('/hr/reports') ? 700 : 500,
                  color: pathname.startsWith('/hr/reports') ? 'var(--primary)' : (theme === 'light' ? '#334155' : '#cbd5e1'),
                  backgroundColor: pathname.startsWith('/hr/reports') ? 'rgba(37, 99, 235, 0.1)' : 'transparent',
                  transition: 'all 0.15s ease',
                  textAlign: 'left',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                  <span style={{ fontSize: '1.1rem', flexShrink: 0 }}>📊</span>
                  <span>Reports</span>
                </span>
                <span style={{ fontSize: '0.72rem', opacity: 0.7 }}>{reportsMenuOpen ? '▾' : '▸'}</span>
              </button>
              {reportsMenuOpen && (
                <div style={{
                  marginLeft: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.15rem',
                  borderLeft: '2px solid rgba(59, 130, 246, 0.25)',
                  paddingLeft: '0.75rem',
                }}>
                  <SubLink
                    href="/hr/reports"
                    label="All Units"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                  <SubLink
                    href="/hr/reports?unit=godwin"
                    label="Godwin"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                  <SubLink
                    href="/hr/reports?unit=delish-mama"
                    label="Delish Mama"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                  <SubLink
                    href="/hr/reports?unit=delish-gelato"
                    label="Delish Mama Gelato"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                  <SubLink
                    href="/hr/reports?unit=valken"
                    label="Valken"
                    active={false}
                    theme={theme}
                    onClick={closeMobileSidebar}
                  />
                </div>
              )}
            </>
          )}
          {canSee('userAccess') && (
            <NavLink
              href="/users"
              icon="👥"
              label="User Access"
              active={pathname === '/users'}
              theme={theme}
              onClick={closeMobileSidebar}
            />
          )}
          {canSee('settings') && (
            <NavLink
              href="/settings"
              icon="⚙️"
              label="Settings"
              active={pathname === '/settings'}
              theme={theme}
              onClick={closeMobileSidebar}
            />
          )}
        </nav>

        {/* Mobile Drawer User Card & Logout Button */}
        <div
          className="mobile-drawer-footer"
          style={{
            marginTop: 'auto',
            paddingTop: '1rem',
            borderTop: isLight ? '1px solid #e2e8f0' : '1px solid #1e293b',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.9rem',
                fontWeight: 800,
                color: 'white',
                flexShrink: 0
              }}
            >
              {user?.name ? user.name.slice(0, 2).toUpperCase() : 'GH'}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800, color: isLight ? '#0f172a' : '#f8fafc', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.name || 'Godwin Admin'}
              </p>
              <p style={{ margin: 0, fontSize: '0.7rem', fontWeight: 700, color: '#d97706', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {user?.role || 'Root Admin'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              closeMobileSidebar();
              logout();
            }}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              padding: '0.65rem 1rem',
              borderRadius: '9px',
              border: 'none',
              background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
              color: 'white',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(239, 68, 68, 0.25)'
            }}
          >
            <span>🚪</span>
            <span>Log Out</span>
          </button>
        </div>

        <style jsx>{`
          .sidebar-backdrop {
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.6);
            backdrop-filter: blur(3px);
            -webkit-backdrop-filter: blur(3px);
            z-index: 998;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.25s ease;
          }

          .sidebar {
            width: 280px;
            height: 100vh;
            padding: 1.5rem 1.25rem;
            display: flex;
            flex-direction: column;
            position: sticky;
            top: 0;
            flex-shrink: 0;
            z-index: 999;
            color: ${isLight ? '#374151' : '#94a3b8'};
            transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
          }

          .mobile-close-btn {
            display: none;
          }

          .desktop-collapsed {
            display: none;
          }

          @media (max-width: 1024px) {
            .sidebar-backdrop {
              display: block;
            }
            .sidebar-backdrop.active {
              opacity: 1;
              pointer-events: auto;
            }

            .sidebar {
              position: fixed;
              top: 0;
              left: 0;
              bottom: 0;
              width: 285px;
              max-width: 85vw;
              transform: translateX(-100%);
              box-shadow: none;
            }

            .sidebar.mobile-open {
              transform: translateX(0);
              box-shadow: 10px 0 30px rgba(0, 0, 0, 0.35);
            }

            .desktop-collapsed {
              display: flex; /* On mobile, isCollapsed does not hide drawer - mobile-open controls visibility */
            }

            .mobile-close-btn {
              display: block;
            }
          }

          .nav-link-hover:hover {
            background-color: rgba(37, 99, 235, 0.1) !important;
            color: #2563eb !important;
          }
        `}</style>
      </aside>
    </>
  );
}

function NavLink({
  href,
  icon,
  label,
  badge,
  active,
  theme,
  onClick
}: {
  href: string;
  icon: string;
  label: string;
  badge?: string;
  active?: boolean;
  theme?: string;
  onClick?: () => void;
}) {
  const isLight = theme === 'light';
  return (
    <Link
      href={href}
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.85rem',
        padding: '0.75rem 1rem',
        borderRadius: '10px',
        textDecoration: 'none',
        color: active ? (isLight ? '#2563eb' : '#fff') : (isLight ? '#374151' : '#94a3b8'),
        background: active ? (isLight ? 'rgba(59, 130, 246, 0.1)' : 'rgba(59, 130, 246, 0.15)') : 'transparent',
        fontSize: '0.9rem',
        fontWeight: active ? 700 : 500,
        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        border: active ? (isLight ? '1px solid rgba(59, 130, 246, 0.2)' : '1px solid rgba(59, 130, 246, 0.2)') : '1px solid transparent'
      }}
      className={active ? '' : 'nav-link-hover'}
    >
      <span style={{
        fontSize: '1.1rem',
        filter: active ? 'none' : 'grayscale(0.4)',
        opacity: active ? 1 : 0.8
      }}>
        {icon}
      </span>
      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flex: 1 }}>
        <span>{label}</span>
        {badge && (
          <span style={{
            fontSize: '0.65rem',
            padding: '2px 7px',
            borderRadius: '999px',
            fontWeight: 800,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            backgroundColor: isLight ? 'rgba(16, 185, 129, 0.14)' : 'rgba(16, 185, 129, 0.25)',
            color: isLight ? '#059669' : '#34d399',
            border: isLight ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid rgba(16, 185, 129, 0.4)',
          }}>
            {badge}
          </span>
        )}
      </span>
    </Link>
  );
}

function SubLink({
  href,
  label,
  active,
  theme,
  onClick
}: {
  href: string;
  label: string;
  active?: boolean;
  theme?: string;
  onClick?: () => void;
}) {
  const isLight = theme === 'light';
  return (
    <Link
      href={href}
      onClick={onClick}
      style={{
        display: 'block',
        padding: '0.45rem 0.75rem',
        borderRadius: '8px',
        textDecoration: 'none',
        color: active
          ? (isLight ? '#1d4ed8' : '#93c5fd')
          : (isLight ? '#374151' : '#94a3b8'),
        background: active
          ? (isLight ? 'rgba(37, 99, 235, 0.1)' : 'rgba(37, 99, 235, 0.15)')
          : 'transparent',
        fontSize: '0.825rem',
        fontWeight: active ? 700 : 500,
        transition: 'all 0.15s',
      }}
      className={active ? '' : 'nav-link-hover'}
    >
      {label}
    </Link>
  );
}
