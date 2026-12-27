# Mobile Responsiveness Audit & Verification Checklist

**Framework & Styling Approach**:
- **Framework**: Next.js `16.5.1` (App Router, Turbopack), React `19.2.4`, TypeScript
- **Styling**: Plain CSS (`src/app/globals.css`, `src/app/login/login.css`, `src/app/admin/login/admin-login.css`), CSS custom properties (`--bg-main`, `--bg-card`, `--text-main`, `--border`, `--primary`, etc.) for Light & Dark themes, plus component-scoped `<style jsx>` / `<style jsx global>` blocks and inline styles. No Tailwind or external UI component library.
- **Automated Headless Verification (Puppeteer)**: `308 / 308` checks passed (`0` horizontal overflow failures, `viewport-fit=cover` verified) across viewports `280px` (Galaxy Fold), `320px`, `360px`, `390px`, `412px`, `430px`, `667px` (landscape), `844px` (landscape), `768px`, `1024px`, `1440px` in both `light` and `dark` themes.
- **Real-Device Testing Required**: Physical iPhone Safari (notch/Dynamic Island safe areas & iOS keyboard behavior), Android Chrome, and Samsung Internet.

---

## 1. Shared Components & Global Styles

| Item | File | Scope | Status | Notes |
|---|---|---|---|---|
| Global CSS & Tokens | `src/app/globals.css` | Layout, 100dvh, safe-area, 16px inputs, modals, buttons, print, tables | Done | Added `.mobile-only-cards`, `.desktop-only-table`, `.mobile-scroll-tabs`, `.mobile-modal-overlay/dialog`, `.sticky-report-table`, `280px` Fold rules |
| Root Layout & Viewport | `src/app/layout.tsx` | `viewport-fit=cover`, flex shell, scroll region | Done | `viewport-fit=cover` verified across all 308 checks |
| Top Navbar | `src/components/TopNavbar.tsx` | Hamburger, Activate, Theme, Profile, Logout | Done | Added `<= 295px` Fold rules; 48px touch targets verified |
| Sidebar Drawer | `src/components/Sidebar.tsx` | Mobile slide-in drawer, backdrop, close btn, unit submenus | Done | 44px+ nav targets on `<= 1024px`, safe-area padding |
| Chat Assistant | `src/components/ChatAssistant.tsx` | Disabled (`return null`) | Done | No UI footprint |
| Geofence Map | `src/components/GeofenceMap.tsx` | Leaflet map container & controls | Done | `width: 100%`, responsive inside `/settings` |
| Quotation Form | `src/components/QuotationForm.tsx` | Shared form component | Not Tested | Not mounted on an active route in this app |
| One-Tap Punch UI | `src/components/OneTapPunchInterface.tsx` | Staff punch card, GPS, Leave/Attendance/Reset modals | Done | Verified via `/kiosk/dashboard` across all viewports |

---

## 2. Public, Auth & Error Pages

| Route | File | Role / Access | Status | Notes |
|---|---|---|---|---|
| `/` | `src/app/page.tsx` | Public redirect splash | Done | `100vh` centered card (`maxWidth: 320px`) |
| `/login` | `src/app/login/page.tsx`, `login.css` | Staff & Security Guard login | Done | `22 / 22` Puppeteer viewport/theme checks passed |
| `/admin/login` | `src/app/admin/login/page.tsx`, `admin-login.css` | Master Admin login | Done | `22 / 22` Puppeteer viewport/theme checks passed |
| `/logout` | `src/app/logout/page.tsx` | Authenticated logout | Not Tested | Immediately redirects to `/login`; centered splash verified by code inspection |
| Error Boundary | `src/app/error.tsx` | Global route error | Not Tested | Triggered only on runtime error; `maxWidth: 480px`, `44px` button verified by inspection |
| Root Error | `src/app/global-error.tsx` | Root layout error | Not Tested | Triggered only on root error; `maxWidth: 480px`, `44px` button verified by inspection |

---

## 3. Kiosk & Staff Self-Service Module

| Route / Feature | File | Role / Access | Status | Notes |
|---|---|---|---|---|
| `/kiosk` | `src/app/kiosk/page.tsx` | Security Guard (Terminals 1–4) & Admin | Done | Updated mobile search (`48px`, `16px` text) & filter pills (`44px`); `22 / 22` checks passed |
| Guard Attendance Sheet | `src/app/kiosk/GuardAttendanceSheet.tsx` | Security Guard | Done | Sticky first column in horizontal scroll container |
| `/kiosk/dashboard` | `src/app/kiosk/dashboard/page.tsx` | Staff | Done | `22 / 22` Puppeteer viewport/theme checks passed |

---

## 4. HR & Attendance Modules (Admin)

| Route / Feature | File | Tabs / Modals / Exports | Status | Notes |
|---|---|---|---|---|
| `/hr/employees` | `src/app/hr/employees/page.tsx`, `EmployeeDirectoryClient.tsx` | Unit tabs, search, filters, employee table/cards, actions | Done | Auto-switches to mobile cards on `< 768px`; `22 / 22` checks passed |
| `/hr/employees/add` | `src/app/hr/employees/add/page.tsx`, `AddEmployeeForm.tsx` | Single-col form, shift cards, weekly-off grid, submit | Done | `22 / 22` Puppeteer viewport/theme checks passed |
| `/hr/employees/[id]` | `src/app/hr/employees/[id]/page.tsx`, `EditEmployeeForm.tsx` | Edit employee form, shift/weekly-off, delete/save | Not Tested | Uses shared `.responsive-form-grid` & `.form-actions-bar`; dynamic ID route not probed in Puppeteer |
| `/hr/attendance` | `src/app/hr/attendance/page.tsx`, `AttendanceDashboard.tsx` | Unit chips, filters, search, Print/CSV/Restore, stat cards, table/cards | Done | `22 / 22` Puppeteer viewport/theme checks passed |
| `/hr/shifts` | `src/app/hr/shifts/page.tsx`, `ShiftsManager.tsx` | Unit tabs, shift cards, Add/Edit Shift modal, Staff Shift Assignment | Done | Added sticky 1st col to weekly table & mobile input/btn sizing; `22 / 22` checks passed |
| `/hr/leave` | `src/app/hr/leave/page.tsx`, `LeaveManagement.tsx` | Unit chips, KPI cards, Calendar tab, Requests tab, Apply tab | Done | Mobile cards for Requests, compact Calendar, `48px` controls; `22 / 22` checks passed |
| `/hr/payroll` | `src/app/hr/payroll/page.tsx`, `PayrollSummary.tsx` | Unit tabs, month/filters, summary cards, payroll table/cards, payslip/CSV/print | Done | Mobile cards for Payroll records, responsive Payslip modal; `22 / 22` checks passed |
| `/hr/reports` | `src/app/hr/reports/page.tsx`, `AttendanceReports.tsx` | Unit tabs, report type tabs, date filters, wide tables, Print/CSV/PDF | Done | Scrollable tabs & sticky 1st col on wide report tables; `22 / 22` checks passed |

---

## 5. Admin, Settings & Operations Modules

| Route / Feature | File | Tabs / Modals / Exports | Status | Notes |
|---|---|---|---|---|
| `/users` | `src/app/users/page.tsx` | Admin users, Security Guard terminal generator/access, Add/Edit modals | Done | Mobile cards for Users list, responsive modal grid; `22 / 22` checks passed |
| `/settings` | `src/app/settings/page.tsx` | Brand Logos, Geofencing unit tabs + map, AI/Global settings | Done | Fixed `minmax(450px)` overflow; `22 / 22` checks passed |
| `/operations` | `src/app/operations/page.tsx` | Operations list/cards/filters | Done | Fixed `minmax(350px)` overflow; `22 / 22` checks passed |
| `/operations/[id]/expenses` | `src/app/operations/[id]/expenses/page.tsx` | Expenses table/form | Not Tested | Dynamic tour ID route; not probed in Puppeteer |
| `/operations/[id]/review` | `src/app/operations/[id]/review/page.tsx` | Operations review | Not Tested | Dynamic tour ID route; not probed in Puppeteer |
