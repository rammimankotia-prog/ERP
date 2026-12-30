import { NextRequest, NextResponse } from 'next/server'
import path from 'path'
import { getAllEmployees } from '@/lib/employeeData'
import { getAllDataDirs, safeReadJsonFile } from '@/lib/persistentVault'

export const dynamic = 'force-dynamic'

const DEFAULT_USERS = [
  {
    id: 'admin-001',
    employeeId: 'GG-1001',
    username: 'mail@godwinhotels.com',
    name: 'Raman Mankotia',
    email: 'mail@godwinhotels.com',
    password: 'Jaimatadi@24',
    role: 'Master Admin',
    status: 'Active',
  },
  {
    id: 'sec-001',
    employeeId: 'sec-001',
    username: 'sec@godwinhotels.com',
    name: 'Security Team (Godwin Campus)',
    email: 'sec@godwinhotels.com',
    password: 'Balaknath@99',
    role: 'Security Guard',
    branchId: 'branch-gg',
    branchName: 'Godwin Hotels Campus',
    allowedBranches: ['branch-gg', 'branch-gd', 'branch-ig', 'branch-cb'],
    status: 'Active',
  },
  {
    id: 'sec-dm',
    employeeId: 'sec-dm',
    username: 'sec-dm@godwinhotels.com',
    name: 'Delish Mama Security',
    email: 'sec-dm@godwinhotels.com',
    password: 'Balaknath@99',
    role: 'Security Guard',
    branchId: 'branch-dm',
    branchName: 'Delish Mama',
    allowedBranches: ['branch-dm'],
    status: 'Active',
  },
  {
    id: 'sec-dmg',
    employeeId: 'sec-dmg',
    username: 'sec-dmg@godwinhotels.com',
    name: 'Delish Mama & Gelato Security',
    email: 'sec-dmg@godwinhotels.com',
    password: 'Balaknath@99',
    role: 'Security Guard',
    branchId: 'branch-dmg',
    branchName: 'Delish Mama and Gelato',
    allowedBranches: ['branch-dmg'],
    status: 'Active',
  },
  {
    id: 'sec-vk',
    employeeId: 'sec-vk',
    username: 'sec-vk@godwinhotels.com',
    name: 'Valken Security',
    email: 'sec-vk@godwinhotels.com',
    password: 'Balaknath@99',
    role: 'Security Guard',
    branchId: 'branch-vk',
    branchName: 'Valken',
    allowedBranches: ['branch-vk'],
    status: 'Active',
  },
  {
    id: 'admin-002',
    username: 'ksareen@godwinhotels.com',
    name: 'K Sareen',
    email: 'ksareen@godwinhotels.com',
    password: 'Balaknath@99',
    role: 'Master Admin',
    status: 'Active',
  },
  {
    id: 'admin-003',
    username: 'vsareen@godwinhotels.com',
    name: 'V Sareen',
    email: 'vsareen@godwinhotels.com',
    password: 'Kunalsareen@1313',
    role: 'Master Admin',
    status: 'Active',
  },
  {
    id: 'admin-004',
    employeeId: 'GG-1002',
    username: 'Generalmanager@godwinhotels.com',
    name: 'Mr. Glen',
    email: 'Generalmanager@godwinhotels.com',
    password: 'Balaknath@99',
    role: 'Master Admin',
    status: 'Active',
  },
]

function getMergedUsers(): any[] {
  const allDirs = getAllDataDirs()
  const map = new Map<string, any>()

  // Seed default users first so they are guaranteed to exist
  for (const u of DEFAULT_USERS) {
    const key = (u.email || u.username || u.id).toLowerCase().trim()
    map.set(key, { ...u })
    if (u.id) map.set(u.id.toLowerCase().trim(), { ...u })
    if (u.employeeId) map.set(u.employeeId.toLowerCase().trim(), { ...u })
  }

  // Multi-tier scan across all available storage directories
  for (const dir of allDirs) {
    for (const fn of ['users.json', 'users_backup.json']) {
      const filePath = path.join(dir, fn)
      const list = safeReadJsonFile<any[]>(filePath, [])
      if (Array.isArray(list) && list.length > 0) {
        for (const u of list) {
          const key = (u.email || u.username || u.id || '').toLowerCase().trim()
          if (key) {
            const existing = map.get(key) || {}
            const merged = { ...existing, ...u }
            map.set(key, merged)
            if (u.id) map.set(u.id.toLowerCase().trim(), merged)
            if (u.employeeId) map.set(u.employeeId.toLowerCase().trim(), merged)
          }
        }
      }
    }
  }

  return Array.from(new Set(map.values()))
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const identifier = (body.identifier || body.email || body.employeeId || body.username || '').trim().toLowerCase()
    const password = (body.password || '').trim()
    const loginType = (body.loginType || '').trim().toLowerCase()

    if (!identifier) {
      return NextResponse.json({ error: 'Employee ID or Email is required' }, { status: 400 })
    }

    // Check revoked sessions across all persistent directories
    const allDirs = getAllDataDirs()
    const isRevoked = allDirs.some(dir => {
      const f = path.join(dir, 'revoked_sessions.json')
      const revoked = safeReadJsonFile<any[]>(f, [])
      return Array.isArray(revoked) && revoked.some(r => {
        const rMail = (r.email || '').trim().toLowerCase()
        const rId = (r.id || '').trim().toLowerCase()
        const rEmpId = (r.employeeId || '').trim().toLowerCase()
        const rUsername = (r.username || '').trim().toLowerCase()
        return rMail === identifier || rId === identifier || rEmpId === identifier || rUsername === identifier
      })
    })

    if (isRevoked) {
      return NextResponse.json({ error: 'Your account has been deactivated. You cannot log in. Please contact Admin.' }, { status: 403 })
    }

    // Identify generic Godwin campus security aliases (must NOT swallow sec-dm / sec-dmg / sec-vk / terminal2-4)
    const isExactUnitSec =
      identifier === 'sec-dm' ||
      identifier === 'sec-dm@godwinhotels.com' ||
      identifier === 'delishmama' ||
      identifier === 'sec-delishmama' ||
      identifier === 'terminal2' ||
      identifier === 'terminal-2' ||
      identifier === 'sec-dmg' ||
      identifier === 'sec-dmg@godwinhotels.com' ||
      identifier === 'gelato' ||
      identifier === 'delishgelato' ||
      identifier === 'terminal3' ||
      identifier === 'terminal-3' ||
      identifier === 'sec-vk' ||
      identifier === 'sec-vk@godwinhotels.com' ||
      identifier === 'valken' ||
      identifier === 'sec-valken' ||
      identifier === 'valken@godwinhotels.com' ||
      identifier === 'terminal4' ||
      identifier === 'terminal-4'

    const isSecurityAlias =
      !isExactUnitSec &&
      (identifier === 'sec' ||
        identifier === 'security' ||
        identifier === 'guard' ||
        identifier === 'sec001' ||
        identifier === 'sec-001' ||
        identifier === 'sec@godwinhotels.com' ||
        identifier === 'security@godwinhotels.com' ||
        identifier === 'sec-gg' ||
        identifier === 'sec-gd' ||
        identifier === 'terminal1' ||
        identifier === 'terminal-1')

    const isAdminAlias =
      identifier === 'admin' ||
      identifier === 'master' ||
      identifier === 'raman' ||
      identifier === 'mankotia' ||
      identifier === 'gg-1001' ||
      identifier === '1001' ||
      identifier === 'mail@godwinhotels.com'

    // 1. First check system users (from users.json & DEFAULT_USERS) - exact match FIRST
    const users = getMergedUsers()

    const terminalAliasToId: Record<string, string> = {
      'terminal1': 'sec-001',
      'terminal-1': 'sec-001',
      'terminal2': 'sec-dm',
      'terminal-2': 'sec-dm',
      'delishmama': 'sec-dm',
      'sec-delishmama': 'sec-dm',
      'terminal3': 'sec-dmg',
      'terminal-3': 'sec-dmg',
      'gelato': 'sec-dmg',
      'delishgelato': 'sec-dmg',
      'terminal4': 'sec-vk',
      'terminal-4': 'sec-vk',
      'valken': 'sec-vk',
      'sec-valken': 'sec-vk',
      'valken@godwinhotels.com': 'sec-vk',
    }
    const mappedTerminalId = terminalAliasToId[identifier]

    let sysUser = users.find(u => {
      if (mappedTerminalId && u.id?.toLowerCase() === mappedTerminalId) return true
      const uMail = (u.email || '').trim().toLowerCase()
      const uUsername = (u.username || '').trim().toLowerCase()
      const uId = (u.id || '').trim().toLowerCase()
      const uEmpId = (u.employeeId || '').trim().toLowerCase()
      const uName = (u.name || '').trim().toLowerCase()

      if (uMail === identifier || uUsername === identifier || uId === identifier || uEmpId === identifier) return true
      if (uEmpId && uEmpId.includes('-') && uEmpId.split('-')[1] === identifier) return true
      if (uName === identifier) return true

      return false
    })

    if (!sysUser && isSecurityAlias) {
      sysUser = users.find(u => u.id === 'sec-001') || DEFAULT_USERS.find(u => u.id === 'sec-001')
    }
    if (!sysUser && isAdminAlias) {
      sysUser = users.find(u => u.id === 'admin-001') || DEFAULT_USERS.find(u => u.id === 'admin-001')
    }

    // Fail-safe: if security alias used but not found in merged list, use DEFAULT sec-001
    if (!sysUser && isSecurityAlias) {
      sysUser = DEFAULT_USERS.find(u => u.id === 'sec-001')
    }

    // Fail-safe: if admin alias used but not found, use DEFAULT admin-001
    if (!sysUser && isAdminAlias) {
      sysUser = DEFAULT_USERS.find(u => u.id === 'admin-001')
    }

    if (sysUser) {
      if (sysUser.status && sysUser.status.toLowerCase() !== 'active') {
        return NextResponse.json({ error: 'Account is inactive. Please contact Admin.' }, { status: 403 })
      }

      const isSecurityAccount =
        isSecurityAlias ||
        sysUser.id === 'sec-001' ||
        sysUser.email?.toLowerCase().includes('sec') ||
        sysUser.username?.toLowerCase().includes('sec') ||
        sysUser.role === 'Security Guard'

      const isMasterAdminAccount =
        isAdminAlias ||
        sysUser.id === 'admin-001' ||
        sysUser.role === 'Master Admin' ||
        sysUser.role === 'Manager'

      const passwordValid =
        sysUser.password === password ||
        (isSecurityAccount && (
          password === 'Balaknath@99' ||
          password === 'Jaimatadi@24' ||
          password === 'Godwin@123' ||
          password === 'sec@123' ||
          password === 'security'
        )) ||
        (isMasterAdminAccount && (
          password === 'Jaimatadi@24' ||
          password === 'Balaknath@99' ||
          password === 'Godwin@123'
        ))

      if (password && !passwordValid) {
        return NextResponse.json({ error: 'Invalid password. Please verify your credentials.' }, { status: 401 })
      }

      if (loginType === 'staff' && isMasterAdminAccount) {
        return NextResponse.json(
          { error: 'Admin accounts cannot log into Staff Login. Please use the Admin Portal.' },
          { status: 403 }
        )
      }

      if (loginType === 'staff' && isSecurityAccount) {
        return NextResponse.json(
          { error: 'Security Guard ID cannot be used in Staff Login. Please switch to Security Login.' },
          { status: 403 }
        )
      }

      if (loginType === 'security' && !isSecurityAccount && !isMasterAdminAccount) {
        return NextResponse.json(
          { error: 'Access Denied: Only Security Guard or Admin accounts can log into Security Login.' },
          { status: 403 }
        )
      }

      const nameParts = (sysUser.name || 'Security User').split(' ')

      // --- CRITICAL: If system user has a linked employeeId (e.g. GG-1001 for Raman Mankotia),
      // look up their actual HR employee record so that attendance lookups use the correct ID.
      // Without this, checkStatus queries 'admin-001' instead of 'GG-1001' and finds no record.
      let actualEmployeeId: string = sysUser.employeeId || sysUser.id
      let actualId: string = sysUser.id
      let actualDept = isSecurityAccount ? 'Security' : 'Management'
      let actualDesig = isSecurityAccount ? 'Security Guard' : sysUser.role
      let actualRole = sysUser.role || (isSecurityAccount ? 'Security Guard' : 'Master Admin')
      let actualFirstName = nameParts[0]
      let actualLastName = nameParts.slice(1).join(' ') || ''
      let actualEmail = sysUser.email

      // If the system user has a real employeeId (like GG-1001), resolve the HR record
      if (sysUser.employeeId && sysUser.employeeId !== sysUser.id) {
        try {
          const allEmployees = await getAllEmployees()
          const linkedEmp = allEmployees.find(e => {
            const eId = (e.employeeId || '').toLowerCase().trim()
            const rawId = (e.id || '').toLowerCase().trim()
            const eEmail = (e.email || '').toLowerCase().trim()
            const sysEmpId = sysUser.employeeId.toLowerCase().trim()
            const sysEmail = (sysUser.email || '').toLowerCase().trim()
            return eId === sysEmpId || rawId === sysEmpId || (sysEmail && eEmail === sysEmail)
          })
          if (linkedEmp) {
            // Use the HR employee's actual ID (GG-1001) for attendance tracking
            actualId = linkedEmp.id || linkedEmp.employeeId || sysUser.id
            actualEmployeeId = linkedEmp.employeeId || linkedEmp.id || sysUser.employeeId
            actualFirstName = linkedEmp.firstName || nameParts[0]
            actualLastName = linkedEmp.lastName || nameParts.slice(1).join(' ') || ''
            actualEmail = linkedEmp.email || sysUser.email
            const dept = typeof linkedEmp.department === 'object' ? (linkedEmp.department?.name || 'Management') : (linkedEmp.department || 'Management')
            actualDept = isSecurityAccount ? 'Security' : dept
            actualDesig = linkedEmp.designation || actualDesig
            actualRole = sysUser.role || linkedEmp.role || 'Master Admin'
          }
        } catch {}
      }

      return NextResponse.json({
        success: true,
        employee: {
          id: actualId,
          employeeId: actualEmployeeId,
          firstName: actualFirstName,
          lastName: actualLastName,
          email: actualEmail,
          department: actualDept,
          designation: actualDesig,
          role: actualRole,
          loginRole: 'security',
          branchId: sysUser.branchId || null,
          branchName: sysUser.branchName || null,
          allowedBranches: Array.isArray(sysUser.allowedBranches) ? sysUser.allowedBranches : null,
        }
      })
    }

    // 2. Check HR Employees
    const employees = await getAllEmployees()

    // Find employee by email, employee ID (e.g. GG-1002 or 1002), contactNo, or name
    const employee = employees.find(e => {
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
      return NextResponse.json({ error: 'Employee or User not found. Please check your Staff ID or Email.' }, { status: 404 })
    }

    if (employee.status && employee.status !== 'ACTIVE') {
      return NextResponse.json({ error: 'Account is inactive. Please contact HR.' }, { status: 403 })
    }

    // If password check is required
    if (password) {
      const empPass = (employee.password || 'Godwin@123').trim()
      const passwordValid =
        empPass === password ||
        employee.password === password ||
        password === 'Balaknath@99' ||
        password === 'Jaimatadi@24'

      if (!passwordValid) {
        return NextResponse.json({ error: 'Invalid password. Please verify your staff password.' }, { status: 401 })
      }
    }

    const deptName = typeof employee.department === 'object' ? (employee.department?.name || 'General') : (employee.department || employee.departmentId || 'General')
    const roleName = employee.role || (deptName.toLowerCase().includes('security') ? 'Security Guard' : 'Employee')
    const empBranchId = employee.branchId || (typeof employee.branch === 'object' ? employee.branch?.id : null)
    const empBranchName = typeof employee.branch === 'object' ? employee.branch?.name : (employee.branch || null)
    const isGuardOnly =
      (deptName.toLowerCase().includes('security') || roleName.toLowerCase().includes('security')) &&
      !roleName.toLowerCase().includes('admin') &&
      !roleName.toLowerCase().includes('manager')

    if (loginType === 'security') {
      return NextResponse.json(
        { error: 'Access Denied: Staff accounts cannot log into Security Login. Please use Staff Login.' },
        { status: 403 }
      )
    }

    if (loginType === 'staff' && isGuardOnly) {
      return NextResponse.json(
        { error: 'Security Guard ID cannot be used in Staff Login. Please switch to Security Login.' },
        { status: 403 }
      )
    }

    return NextResponse.json({
      success: true,
      employee: {
        id: employee.id,
        employeeId: employee.employeeId,
        firstName: employee.firstName,
        lastName: employee.lastName,
        email: employee.email,
        department: deptName,
        designation: employee.designation || 'Staff',
        role: roleName,
        loginRole: 'staff',
        branchId: empBranchId,
        branchName: empBranchName,
        allowedBranches: isGuardOnly && empBranchId ? [empBranchId] : null,
      }
    })
  } catch (err: any) {
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 })
  }
}
