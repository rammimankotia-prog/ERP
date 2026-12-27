# Mobile Responsiveness Audit & Verification Checklist

**Framework & Styling Approach**:
- **Framework**: Next.js `16.5.1` (App Router, Turbopack), React `19.2.4`, TypeScript
- **Styling**: Plain CSS (`src/app/globals.css`, `src/app/login/login.css`, `src/app/admin/login/admin-login.css`), CSS custom properties (`--bg-main`, `--bg-card`, `--text-main`, `--border`, `--primary`, etc.) for Light & Dark themes, plus component-scoped `<style jsx>` / `<style jsx global>` blocks and inline styles. No Tailwind or external UI component library.
- **Target Viewports**: `280px` (Galaxy Fold), `320px`, `360px`, `390px`, `412px`, `430px`, `768px`, `1024px`, `1440px` (portrait & landscape, light & dark themes).
- **Standards**: `viewport-fit=cover`, `env(safe-area-inset-*)`, `100dvh` with `100vh` fallback, `>= 16px` input font-size, `>= 48px` mobile touch targets, zero horizontal page overflow (`scrollWidth <= innerWidth`), desktop (`>= 1024px`) preserved.

---

## 1. Shared Components & Global Styles

| Item | File | Scope | Status | Notes |
|---|---|---|---|---|
| Global CSS & Tokens | `src/app/globals.css` | Layout, 100dvh, safe-area, 16px inputs, modals, buttons, print, tables | Pending | Verify 280px/320px rules, reusable mobile card & modal utilities |
| Root Layout & Viewport | `src/app/layout.tsx` | `viewport-fit=cover`, flex shell, scroll region | Pending | Verified `viewport-fit=cover`, check `app-shell-main` overflow |
| Top Navbar | `src/components/TopNavbar.tsx` | Hamburger, Activate, Theme, Profile, Logout | Pending | Verify `280px` Fold width fit & `48px` touch targets |
| Sidebar Drawer | `src/components/Sidebar.tsx` | Mobile slide-in drawer, backdrop, close btn, unit submenus | Pending | Verify `48px` mobile touch targets & safe-area |
| Chat Assistant | `src/components/ChatAssistant.tsx` | Floating button & chat drawer/modal | Pending | Audit & ensure mobile viewport fit |
| Geofence Map | `src/components/GeofenceMap.tsx` | Leaflet map container & controls | Pending | Ensure responsive height/width & no overflow |
| Quotation Form | `src/components/QuotationForm.tsx` | Shared form component (if used) | Pending | Audit & fix mobile grid/inputs |
| One-Tap Punch UI | `src/components/OneTapPunchInterface.tsx` | Staff punch card, GPS, Leave/Attendance/Reset modals | Pending | Audit & fix modals + `48px` targets |

---

## 2. Public, Auth & Error Pages

| Route | File | Role / Access | Status | Notes |
|---|---|---|---|---|
| `/` | `src/app/page.tsx` | Public redirect splash | Pending | Check `100dvh` & `280px` |
| `/login` | `src/app/login/page.tsx`, `login.css` | Staff & Security Guard login | Pending | Check logo, inputs `16px`, `48px` submit, `280px` |
| `/admin/login` | `src/app/admin/login/page.tsx`, `admin-login.css` | Master Admin login | Pending | Check `100dvh`, `16px` inputs, `48px` submit |
| `/logout` | `src/app/logout/page.tsx` | Authenticated logout | Pending | Check `100dvh` & mobile padding |
| Error Boundary | `src/app/error.tsx` | Global route error | Pending | Check `100dvh` & `48px` button |
| Root Error | `src/app/global-error.tsx` | Root layout error | Pending | Check `100dvh` & `48px` button |

---

## 3. Kiosk & Staff Self-Service Module

| Route / Feature | File | Role / Access | Status | Notes |
|---|---|---|---|---|
| `/kiosk` | `src/app/kiosk/page.tsx` | Security Guard (Terminals 1–4) & Admin | Pending | Header, search, sort, outlet/dept filters, employee cards, punch/detail modals |
| Guard Attendance Sheet | `src/app/kiosk/GuardAttendanceSheet.tsx` | Security Guard | Pending | Table -> mobile cards or scroll container, print |
| `/kiosk/dashboard` | `src/app/kiosk/dashboard/page.tsx` | Staff | Pending | Header, OneTapPunchInterface, modals (Leave, My Attendance, Reset Password) |

---

## 4. HR & Attendance Modules (Admin)

| Route / Feature | File | Tabs / Modals / Exports | Status | Notes |
|---|---|---|---|---|
| `/hr/employees` | `src/app/hr/employees/page.tsx`, `EmployeeDirectoryClient.tsx` | Unit tabs, search, filters, employee table/cards, actions | Pending | Convert table to mobile cards, `48px` targets |
| `/hr/employees/add` | `src/app/hr/employees/add/page.tsx`, `AddEmployeeForm.tsx` | Single-col form, shift cards, weekly-off grid, submit | Pending | Verify at `280px`–`1440px` |
| `/hr/employees/[id]` | `src/app/hr/employees/[id]/page.tsx`, `EditEmployeeForm.tsx` | Edit employee form, shift/weekly-off, delete/save | Pending | Fix mobile form, buttons, confirm modals |
| `/hr/attendance` | `src/app/hr/attendance/page.tsx`, `AttendanceDashboard.tsx` | Unit chips, filters, search, Print/CSV/Restore, stat cards, table/cards | Pending | Verify at `280px`–`1440px` |
| `/hr/shifts` | `src/app/hr/shifts/page.tsx`, `ShiftsManager.tsx` | Unit tabs, shift cards, Add/Edit Shift modal, Staff Shift Assignment | Pending | Modal scroll, table -> mobile cards, `48px` buttons |
| `/hr/leave` | `src/app/hr/leave/page.tsx`, `LeaveManagement.tsx` | Unit chips, KPI cards, Calendar tab, Requests tab, Apply tab | Pending | Verify at `280px`–`1440px` |
| `/hr/payroll` | `src/app/hr/payroll/page.tsx`, `PayrollSummary.tsx` | Unit tabs, month/filters, summary cards, payroll table/cards, payslip/CSV/print | Pending | Table -> mobile cards, sticky first col or card view, print preserved |
| `/hr/reports` | `src/app/hr/reports/page.tsx`, `AttendanceReports.tsx` | Unit tabs, report type tabs, date filters, wide tables, Print/CSV/PDF | Pending | Wide report horizontal scroll with sticky 1st column, filter bar alignment |

---

## 5. Admin, Settings & Operations Modules

| Route / Feature | File | Tabs / Modals / Exports | Status | Notes |
|---|---|---|---|---|
| `/users` | `src/app/users/page.tsx` | Admin users, Security Guard terminal generator/access, Add/Edit modals | Pending | Table -> mobile cards, modals fit screen |
| `/settings` | `src/app/settings/page.tsx` | Brand Logos (Godwin/Delish Mama/Gelato/Valken), Geofencing unit tabs + map, AI/Global settings | Pending | Tabs horizontal scroll, map & forms responsive |
| `/operations` | `src/app/operations/page.tsx` | Operations list/cards/filters | Pending | Audit & make mobile-responsive |
| `/operations/[id]/expenses` | `src/app/operations/[id]/expenses/page.tsx` | Expenses table/form | Pending | Audit & make mobile-responsive |
| `/operations/[id]/review` | `src/app/operations/[id]/review/page.tsx` | Operations review | Pending | Audit & make mobile-responsive |
