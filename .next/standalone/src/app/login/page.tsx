'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { verifyStaffLocation } from '@/lib/geofence';
import { getOutletBrandInfo, OutletLogos } from '@/lib/unitAccess';
import './login.css';

type LoginMode = 'staff' | 'security';

export default function LoginPage() {
  const router = useRouter();
  const { user, login } = useAuth();

  const [mode, setMode] = useState<LoginMode>('staff');
  const [rememberMe, setRememberMe] = useState(true);
  const [geofence, setGeofence] = useState<{enabled: boolean, lat: number, lng: number, radius: number} | null>({
    enabled: true,
    lat: 28.64574210,
    lng: 77.21535140,
    radius: 80,
  });

  const [outletLogos, setOutletLogos] = useState<OutletLogos>({});
  const [urlUnitHint, setUrlUnitHint] = useState<string>('');

  // Staff Reset Password states
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetId, setResetId] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showResetPwds, setShowResetPwds] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      setUrlUnitHint(p.get('unit') || p.get('terminal') || '');
    }
    fetch('/api/settings/global')
      .then(res => res.json())
      .then(data => {
        if (data?.outletLogos && typeof data.outletLogos === 'object') {
          setOutletLogos(data.outletLogos);
        }
        if (data.geofence) {
          setGeofence({
            enabled: data.geofence.enabled !== undefined ? data.geofence.enabled : true,
            lat: data.geofence.lat || 28.64574210,
            lng: data.geofence.lng || 77.21535140,
            radius: typeof data.geofence.radius === 'number' ? data.geofence.radius : 80,
          });
        }
      })
      .catch(console.error);
  }, []);

  const verifyLocation = async (identifier?: string): Promise<boolean> => {
    if (geofence && !geofence.enabled) {
      return true;
    }
    const cleanId = (identifier || '').toLowerCase().trim();
    if (cleanId.includes('sec') || cleanId.includes('guard') || cleanId.includes('security') || mode === 'security') {
      return true;
    }
    try {
      await verifyStaffLocation(identifier);
      return true;
    } catch (err: any) {
      const msg = typeof err === 'string' ? err : err?.message || 'Location verification failed';
      setStaffError(`📍 ${msg}`);
      return false;
    }
  };

  // Staff Login
  const [staffId, setStaffId] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [showStaffPwd, setShowStaffPwd] = useState(false);
  const [staffError, setStaffError] = useState('');
  const [staffLoading, setStaffLoading] = useState(false);

  // Security Login
  const [secId, setSecId] = useState('');
  const [secPassword, setSecPassword] = useState('');
  const [showSecPwd, setShowSecPwd] = useState(false);
  const [secError, setSecError] = useState('');
  const [secLoading, setSecLoading] = useState(false);
  const [deactivatedAlert, setDeactivatedAlert] = useState(false);
  const [logoutAlert, setLogoutAlert] = useState(false);

  // Redirect ?mode=admin links to the proper admin portal; default to Staff Login
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('deactivated') === 'true') {
        setDeactivatedAlert(true);
      }
      if (params.get('logout') === 'true') {
        setLogoutAlert(true);
      }
      const m = params.get('mode') || params.get('type') || params.get('role') || params.get('tab');
      if (m === 'admin' || m === 'manager') {
        router.replace('/admin/login');
      } else if (m === 'security' || m === 'guard') {
        setMode('security');
      } else {
        setMode('staff');
      }
    }
  }, [router]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = mode === 'security' ? 'Security Login | Godwin Hotels' : 'Staff Login | Godwin Hotels';
    }
  }, [mode]);

  // Auto-restore 30-day remembered session on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('deactivated') === 'true') {
      try {
        localStorage.removeItem('kiosk_employee');
        localStorage.removeItem('GODWIN_REMEMBER_30DAYS');
        localStorage.removeItem('GODWIN_LOGGED_IN_USER');
        sessionStorage.removeItem('kiosk_employee');
        document.cookie = 'kiosk_employee=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT';
        document.cookie = 'GODWIN_LOGGED_IN_USER=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      } catch {}
      return;
    }
    if (params.get('logout') === 'true' || params.get('reauth') === 'true') {
      return;
    }

    try {
      const savedStr = localStorage.getItem('kiosk_employee');
      if (savedStr) {
        const saved = JSON.parse(savedStr);
        if (saved && saved.id) {
          const isExpired = saved.expiresAt && saved.expiresAt < Date.now();
          if (!isExpired) {
            if (saved.loginRole === 'security') {
              router.replace('/kiosk');
            } else {
              router.replace('/kiosk/dashboard');
            }
          } else {
            localStorage.removeItem('kiosk_employee');
            localStorage.removeItem('GODWIN_REMEMBER_30DAYS');
          }
        }
      }
    } catch {}
  }, [router]);

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError('');
    setStaffLoading(true);

    try {
      const res = await fetch('/api/kiosk/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: staffId.trim(), password: staffPassword.trim(), loginType: 'staff' }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.employee) {
        const empIdLower = String(data.employee.id || '').toLowerCase();
        const empCodeLower = String(data.employee.employeeId || '').toLowerCase();
        const empRoleLower = String(data.employee.role || '').toLowerCase();
        const empDesigLower = String(data.employee.designation || '').toLowerCase();
        const empDeptLower = String(data.employee.department || '').toLowerCase();
        const empEmailLower = String(data.employee.email || '').toLowerCase();
        const isAdminAccount =
          empIdLower.startsWith('admin-') ||
          empRoleLower === 'master admin' ||
          empRoleLower === 'admin' ||
          ['mail@godwinhotels.com', 'generalmanager@godwinhotels.com', 'ksareen@godwinhotels.com', 'vsareen@godwinhotels.com'].includes(empEmailLower);

        if (isAdminAccount) {
          setStaffError('Admin accounts cannot log into Staff Login. Please use the Admin Portal.');
          setStaffLoading(false);
          return;
        }

        const isSecurityGuardAccount =
          empIdLower.startsWith('sec-') ||
          empCodeLower.startsWith('sec-') ||
          empRoleLower === 'security guard' ||
          (empDesigLower.includes('security') && !empRoleLower.includes('admin') && !empRoleLower.includes('manager')) ||
          (empDeptLower.includes('security') && !empRoleLower.includes('admin') && !empRoleLower.includes('manager'));

        if (isSecurityGuardAccount) {
          setStaffError('Security Guard ID cannot be used in Staff Login. Please switch to Security Login.');
          setStaffLoading(false);
          return;
        }

        // Save employee session with 30-day duration if ticked
        const expiresAt = rememberMe
          ? Date.now() + 30 * 24 * 60 * 60 * 1000 // 30 days
          : Date.now() + 12 * 60 * 60 * 1000;

        const payload = JSON.stringify({
          ...data.employee,
          loginRole: 'staff',
          remember30Days: !!rememberMe,
          expiresAt,
        });

        if (rememberMe) {
          localStorage.setItem('kiosk_employee', payload);
          try {
            document.cookie = `kiosk_employee=${encodeURIComponent(payload)}; path=/; max-age=2592000; SameSite=Lax`;
          } catch {}
          localStorage.setItem('GODWIN_REMEMBER_30DAYS', 'true');
          localStorage.removeItem('GODWIN_LOGGED_OUT');
        } else {
          sessionStorage.setItem('kiosk_employee', payload);
          localStorage.removeItem('kiosk_employee');
          localStorage.removeItem('GODWIN_REMEMBER_30DAYS');
        }
        router.push('/kiosk/dashboard');
      } else {
        setStaffError(data.error || 'Invalid Staff ID or Password. Please try again.');
      }
    } catch {
      setStaffError('Unable to connect. Please check your network.');
    } finally {
      setStaffLoading(false);
    }
  };

  const handleStaffResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');

    if (newPassword.trim() !== confirmNewPassword.trim()) {
      setResetError('New Password and Confirm New Password do not match.');
      return;
    }

    setResetLoading(true);
    try {
      const res = await fetch('/api/kiosk/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: resetId.trim(),
          oldPassword: oldPassword.trim(),
          newPassword: newPassword.trim(),
          confirmPassword: confirmNewPassword.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setResetSuccess(data.message || 'Password updated successfully! Please login with your new password.');
        setStaffId(resetId.trim());
        setStaffPassword('');
        setOldPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
        setTimeout(() => {
          setShowResetPassword(false);
        }, 1800);
      } else {
        setResetError(data.error || 'Failed to update password.');
      }
    } catch {
      setResetError('Unable to connect. Please check your network.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleSecurityLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecError('');
    setSecLoading(true);

    try {
      const res = await fetch('/api/kiosk/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: secId.trim(), password: secPassword.trim(), loginType: 'security' }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.employee) {
        // Strictly allow only Security Guard terminal accounts or Master Admin
        const empIdLower = String(data.employee.id || '').toLowerCase();
        const role = (data.employee.role || '').toLowerCase();
        const isAuthorizedSecurity =
          data.employee.loginRole === 'security' &&
          (empIdLower.startsWith('sec-') ||
            empIdLower.startsWith('admin-') ||
            role === 'security guard' ||
            role === 'master admin');
        if (!isAuthorizedSecurity) {
          setSecError('Access denied. Staff accounts cannot log into Security Login. Please use Staff Login.');
          setSecLoading(false);
          return;
        }
        // Save security session and redirect to full kiosk with 30-day duration if ticked
        const expiresAt = rememberMe
          ? Date.now() + 30 * 24 * 60 * 60 * 1000 // 30 days
          : Date.now() + 12 * 60 * 60 * 1000;

        const payload = JSON.stringify({
          ...data.employee,
          loginRole: 'security',
          remember30Days: !!rememberMe,
          expiresAt,
        });

        if (rememberMe) {
          localStorage.setItem('kiosk_employee', payload);
          try {
            document.cookie = `kiosk_employee=${encodeURIComponent(payload)}; path=/; max-age=2592000; SameSite=Lax`;
          } catch {}
          localStorage.setItem('GODWIN_REMEMBER_30DAYS', 'true');
          localStorage.removeItem('GODWIN_LOGGED_OUT');
        } else {
          sessionStorage.setItem('kiosk_employee', payload);
          localStorage.removeItem('kiosk_employee');
          localStorage.removeItem('GODWIN_REMEMBER_30DAYS');
        }

        const guardUser = {
          id: data.employee.id || data.employee.employeeId,
          username: data.employee.email || data.employee.employeeId,
          name: `${data.employee.firstName} ${data.employee.lastName}`.trim(),
          email: data.employee.email || '',
          role: 'Security Guard',
          status: 'Active',
          branchId: data.employee.branchId || null,
          branchName: data.employee.branchName || null,
          allowedBranches: data.employee.allowedBranches || null,
        };
        login(guardUser, rememberMe);

        router.push('/kiosk');
      } else {
        setSecError(data.error || 'Invalid Guard ID or Password. Please try again.');
      }
    } catch {
      setSecError('Unable to connect. Please check your network.');
    } finally {
      setSecLoading(false);
    }
  };

  const switchMode = (m: LoginMode) => {
    setMode(m);
    setStaffError('');
    setSecError('');
  };

  return (
    <div
      className="lp-wrap"
      style={{
        width: '100%',
        maxWidth: '100vw',
        background: 'radial-gradient(ellipse at 50% 0%, #0f1e2e 0%, #070d14 70%)',
        color: '#f8fafc',
        fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
      }}
    >
      {/* Ambient glows */}
      <div className={`lp-glow lp-glow-top ${mode === 'security' ? 'glow-blue' : 'glow-green'}`} />
      <div className="lp-glow lp-glow-bottom" />

      <div className="lp-card">
        {/* Top accent bar */}
        <div className={`lp-accent-bar ${mode === 'security' ? 'bar-blue' : 'bar-green'}`} />

        {/* Hotel / Outlet brand */}
        {(() => {
          const hint = mode === 'security' ? (secId || urlUnitHint) : (staffId || urlUnitHint);
          const brand = getOutletBrandInfo(hint, outletLogos);
          const isDefaultGodwin = brand.branchId === 'branch-gg';
          return (
            <div className="lp-brand">
              <div className="lp-brand-logo" style={{ background: 'transparent', padding: 0, overflow: 'hidden' }}>
                <img
                  src={brand.logoUrl}
                  alt={`${brand.brandName} Logo`}
                  width={42}
                  height={42}
                  style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '50%' }}
                />
              </div>
              <div className="lp-brand-text">
                <div className="lp-brand-name">{isDefaultGodwin ? 'Hotel Grand Godwin' : brand.brandName}</div>
                <div className="lp-brand-sub">
                  {isDefaultGodwin ? 'Godwin Deluxe · Delish Mama · Gelato · Valken' : 'Employee & Attendance Portal'}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Deactivated Notice Banner */}
        {deactivatedAlert && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1.5px solid rgba(239, 68, 68, 0.4)',
            borderRadius: 14,
            padding: '1rem 1.15rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.85rem',
            color: '#ef4444',
            fontSize: '0.88rem',
            lineHeight: 1.45,
            boxShadow: '0 4px 16px rgba(239,68,68,0.12)'
          }}>
            <span style={{ fontSize: '1.4rem', flexShrink: 0 }}>🚫</span>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.95rem', marginBottom: '0.2rem', color: '#dc2626' }}>
                Account Deactivated
              </div>
              <div style={{ opacity: 0.95 }}>
                Your account has been deactivated. You have been automatically logged out from all platforms, devices, and punch kiosks. Please contact hotel administration.
              </div>
            </div>
          </div>
        )}

        {/* Successful Logout Notice Banner */}
        {logoutAlert && !deactivatedAlert && (
          <div style={{
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1.5px solid rgba(16, 185, 129, 0.4)',
            borderRadius: 14,
            padding: '0.85rem 1.15rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            color: '#10b981',
            fontSize: '0.88rem',
            fontWeight: 600,
            boxShadow: '0 4px 16px rgba(16, 185, 129, 0.12)'
          }}>
            <span style={{ fontSize: '1.25rem', flexShrink: 0 }}>✅</span>
            <span>You have been successfully signed out.</span>
          </div>
        )}

        {/* Mode Switcher */}
        <div className="lp-mode-switcher">
          <button
            type="button"
            onClick={() => switchMode('staff')}
            className={`lp-mode-btn ${mode === 'staff' ? 'mode-active-green' : ''}`}
          >
            <span className="lp-mode-icon">👤</span>
            <div className="lp-mode-text">
              <span className="lp-mode-title">Staff login</span>
              <span className="lp-mode-hint">Punch In / Out your attendance</span>
            </div>
          </button>
          <button
            type="button"
            onClick={() => switchMode('security')}
            className={`lp-mode-btn ${mode === 'security' ? 'mode-active-blue' : ''}`}
          >
            <span className="lp-mode-icon">🛡️</span>
            <div className="lp-mode-text">
              <span className="lp-mode-title">Security login</span>
              <span className="lp-mode-hint">Manage employee attendance</span>
            </div>
          </button>
        </div>

        {/* ===== STAFF LOGIN ===== */}
        {mode === 'staff' && (
          <div className="lp-section">
            <div className="lp-section-header">
              <div className="lp-badge badge-green">
                <span>⚡</span>
                <span>STAFF ATTENDANCE PORTAL</span>
              </div>
              <h1 className="lp-title">Staff login</h1>
              <p className="lp-subtitle">
                Login with your Staff ID and password to punch in or out.
                Your location will be verified via geo-fencing.
              </p>
            </div>

            <form onSubmit={handleStaffLogin} className="lp-form">
              {staffError && (
                <div className="lp-alert lp-alert-error">
                  <span>⚠️</span>
                  <span>{staffError}</span>
                </div>
              )}

              <div className="lp-field">
                <label className="lp-label">Staff ID or Email</label>
                <div className="lp-input-wrap lp-focus-green">
                  <span className="lp-input-icon">🆔</span>
                  <input
                    type="text"
                    required
                    autoFocus
                    autoComplete="username"
                    value={staffId}
                    onChange={e => setStaffId(e.target.value)}
                    placeholder="e.g. GG-1001 or staff email"
                    className="lp-input"
                  />
                </div>
              </div>

              <div className="lp-field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="lp-label" style={{ marginBottom: 0 }}>Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetId(staffId);
                      setResetError('');
                      setResetSuccess('');
                      setOldPassword('');
                      setNewPassword('');
                      setConfirmNewPassword('');
                      setShowResetPassword(true);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#34d399',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      padding: '0.35rem 0.25rem',
                      minHeight: '36px',
                    }}
                  >
                    🔑 Reset Password
                  </button>
                </div>
                <div className="lp-input-wrap lp-focus-green">
                  <span className="lp-input-icon">🔑</span>
                  <input
                    type={showStaffPwd ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={staffPassword}
                    onChange={e => setStaffPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="lp-input"
                  />
                  <button
                    type="button"
                    className="lp-eye-btn"
                    onClick={() => setShowStaffPwd(v => !v)}
                    aria-label="Toggle password"
                  >
                    {showStaffPwd ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              <div
                className="lp-remember-box lp-remember-staff"
                onClick={() => setRememberMe(v => !v)}
              >
                <input
                  type="checkbox"
                  id="remStaff"
                  checked={rememberMe}
                  onChange={e => {
                    e.stopPropagation();
                    setRememberMe(e.target.checked);
                  }}
                  className="lp-checkbox"
                />
                <div className="lp-remember-text">
                  <label
                    htmlFor="remStaff"
                    onClick={e => e.stopPropagation()}
                    className="lp-remember-label"
                  >
                    Remember session for 30 days
                  </label>
                  <span className="lp-remember-hint">
                    Keep me signed in on this device (No need to re-login every day)
                  </span>
                </div>
                {rememberMe && (
                  <span className="lp-remember-badge badge-green-pill">
                    ✓ 30 Days
                  </span>
                )}
              </div>

              {/* Geo-fencing notice */}
              <div className="lp-geo-notice">
                <span>📍</span>
                <span>Location verification (geo-fencing) will confirm you are within hotel premises when punching attendance.</span>
              </div>

              <button
                type="submit"
                disabled={staffLoading}
                className="lp-submit-btn btn-green"
              >
                {staffLoading ? (
                  <><span className="lp-spinner" /> Verifying...</>
                ) : (
                  <><span>⚡</span> Login &amp; Punch Attendance</>
                )}
              </button>
            </form>
            {showResetPassword && (
              <div
                style={{
                  marginTop: '1.25rem',
                  padding: '1.15rem',
                  borderRadius: '14px',
                  border: '1.5px solid #a7f3d0',
                  background: 'rgba(16, 185, 129, 0.06)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#34d399' }}>
                    🔑 Reset Staff Password
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowResetPassword(false)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#94a3b8',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      minHeight: '36px',
                      padding: '0.25rem 0.5rem',
                    }}
                  >
                    ✕ Close
                  </button>
                </div>

                <form onSubmit={handleStaffResetPassword} className="lp-form" style={{ gap: '0.75rem' }}>
                  {resetError && (
                    <div className="lp-alert lp-alert-error">
                      <span>⚠️</span>
                      <span>{resetError}</span>
                    </div>
                  )}
                  {resetSuccess && (
                    <div
                      className="lp-alert"
                      style={{
                        background: '#ecfdf5',
                        color: '#065f46',
                        border: '1px solid #a7f3d0',
                      }}
                    >
                      <span>✅</span>
                      <span>{resetSuccess}</span>
                    </div>
                  )}

                  <div className="lp-field">
                    <label className="lp-label">Staff ID or Email</label>
                    <div className="lp-input-wrap lp-focus-green">
                      <span className="lp-input-icon">🪪</span>
                      <input
                        type="text"
                        required
                        value={resetId}
                        onChange={e => setResetId(e.target.value)}
                        placeholder="e.g. DM-1001 or your email"
                        className="lp-input"
                      />
                    </div>
                  </div>

                  <div className="lp-field">
                    <label className="lp-label">Old Password</label>
                    <div className="lp-input-wrap lp-focus-green">
                      <span className="lp-input-icon">🔒</span>
                      <input
                        type={showResetPwds ? 'text' : 'password'}
                        required
                        value={oldPassword}
                        onChange={e => setOldPassword(e.target.value)}
                        placeholder="Enter old password"
                        className="lp-input"
                      />
                      <button
                        type="button"
                        className="lp-eye-btn"
                        onClick={() => setShowResetPwds(v => !v)}
                        aria-label="Toggle passwords"
                      >
                        {showResetPwds ? '🙈' : '👁️'}
                      </button>
                    </div>
                  </div>

                  <div className="lp-field">
                    <label className="lp-label">New Password</label>
                    <div className="lp-input-wrap lp-focus-green">
                      <span className="lp-input-icon">🔑</span>
                      <input
                        type={showResetPwds ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        placeholder="Enter new password (min 6 chars)"
                        className="lp-input"
                      />
                    </div>
                  </div>

                  <div className="lp-field">
                    <label className="lp-label">Confirm New Password</label>
                    <div className="lp-input-wrap lp-focus-green">
                      <span className="lp-input-icon">✅</span>
                      <input
                        type={showResetPwds ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmNewPassword}
                        onChange={e => setConfirmNewPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="lp-input"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="lp-submit-btn btn-green"
                  >
                    {resetLoading ? (
                      <><span className="lp-spinner" /> Updating Password...</>
                    ) : (
                      <><span>💾</span> Update Password &amp; Login</>
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* ===== SECURITY LOGIN ===== */}
        {mode === 'security' && (
          <div className="lp-section">
            <div className="lp-section-header">
              <div className="lp-badge badge-blue">
                <span>🛡️</span>
                <span>SECURITY GUARD PORTAL</span>
              </div>
              <h1 className="lp-title">Security login</h1>
              <p className="lp-subtitle">
                Login with your Security Guard credentials to access the full kiosk terminal and manage employee check-ins.
              </p>
            </div>

            <form onSubmit={handleSecurityLogin} className="lp-form">
              {secError && (
                <div className="lp-alert lp-alert-error">
                  <span>⚠️</span>
                  <span>{secError}</span>
                </div>
              )}

              <div className="lp-field">
                <label className="lp-label">Guard ID or Email</label>
                <div className="lp-input-wrap lp-focus-blue">
                  <span className="lp-input-icon">🛡️</span>
                  <input
                    type="text"
                    required
                    autoFocus
                    autoComplete="username"
                    value={secId}
                    onChange={e => setSecId(e.target.value)}
                    placeholder="e.g. sec-001 or guard email"
                    className="lp-input"
                  />
                </div>
              </div>

              <div className="lp-field">
                <label className="lp-label">Password</label>
                <div className="lp-input-wrap lp-focus-blue">
                  <span className="lp-input-icon">🔑</span>
                  <input
                    type={showSecPwd ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={secPassword}
                    onChange={e => setSecPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="lp-input"
                  />
                  <button
                    type="button"
                    className="lp-eye-btn"
                    onClick={() => setShowSecPwd(v => !v)}
                    aria-label="Toggle password"
                  >
                    {showSecPwd ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              <div
                className="lp-remember-box lp-remember-sec"
                onClick={() => setRememberMe(v => !v)}
              >
                <input
                  type="checkbox"
                  id="remSec"
                  checked={rememberMe}
                  onChange={e => {
                    e.stopPropagation();
                    setRememberMe(e.target.checked);
                  }}
                  className="lp-checkbox lp-checkbox-blue"
                />
                <div className="lp-remember-text">
                  <label
                    htmlFor="remSec"
                    onClick={e => e.stopPropagation()}
                    className="lp-remember-label"
                  >
                    Remember session for 30 days
                  </label>
                  <span className="lp-remember-hint">
                    Keep guard terminal session active on this device
                  </span>
                </div>
                {rememberMe && (
                  <span className="lp-remember-badge badge-blue-pill">
                    ✓ 30 Days
                  </span>
                )}
              </div>

              {/* Kiosk access info */}
              <div className="lp-kiosk-notice">
                <div className="lp-kiosk-notice-row">
                  <span>🖥️</span>
                  <span>Full kiosk terminal access — view all employees and manage punch in/out on their behalf.</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={secLoading}
                className="lp-submit-btn btn-blue"
              >
                {secLoading ? (
                  <><span className="lp-spinner" /> Verifying...</>
                ) : (
                  <><span>🛡️</span> Login &amp; Open Kiosk Terminal</>
                )}
              </button>
            </form>
          </div>
        )}

        {/* Admin shortcut */}
        <div className="lp-admin-link">
          <span>Are you an Admin or Manager?</span>
          <a href="/admin/login" className="lp-admin-btn">
            Admin Portal →
          </a>
        </div>

        {/* Footer */}
        <div className="lp-footer">
          🔒 Secured by Godwin Hospitality Security Protocol · 
          <a href="mailto:mail@godwinhotels.com" className="lp-footer-link"> mail@godwinhotels.com</a>
        </div>
      </div>
    </div>
  );
}
