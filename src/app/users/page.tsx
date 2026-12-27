'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useTheme } from '@/components/ThemeProvider';
import { useAuth } from '@/components/AuthProvider';
import PermissionGuard from '@/components/PermissionGuard';

interface PermissionSet {
  hr?: {
    employees?: { view?: boolean; edit?: boolean; delete?: boolean };
    attendance?: { view?: boolean; edit?: boolean };
    shifts?: { view?: boolean; edit?: boolean };
    leave?: { view?: boolean; approve?: boolean };
    payroll?: { view?: boolean; edit?: boolean };
    reports?: { view?: boolean };
  };
  kiosk?: { access?: boolean };
  userAccess?: { view?: boolean; edit?: boolean };
  settings?: { view?: boolean; edit?: boolean };
}

interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  role: string;
  status: string;
  createdAt?: string;
  branchId?: string | null;
  branchName?: string | null;
  allowedBranches?: string[] | null;
  permissions?: PermissionSet;
}

const TERMINAL_PRESETS = [
  {
    key: 't1',
    label: 'Terminal 1 · Godwin Campus',
    shortLabel: 'Terminal 1 · Godwin',
    prefix: 'gg',
    branchId: 'branch-gg',
    branchName: 'Godwin Hotels Campus',
    allowedBranches: ['branch-gg', 'branch-gd', 'branch-ig', 'branch-cb'],
  },
  {
    key: 't2',
    label: 'Terminal 2 · Delish Mama',
    shortLabel: 'Terminal 2 · Delish Mama',
    prefix: 'dm',
    branchId: 'branch-dm',
    branchName: 'Delish Mama',
    allowedBranches: ['branch-dm'],
  },
  {
    key: 't3',
    label: 'Terminal 3 · Delish Mama Gelato',
    shortLabel: 'Terminal 3 · Gelato',
    prefix: 'dmg',
    branchId: 'branch-dmg',
    branchName: 'Delish Mama and Gelato',
    allowedBranches: ['branch-dmg'],
  },
  {
    key: 't4',
    label: 'Terminal 4 · Valken',
    shortLabel: 'Terminal 4 · Valken',
    prefix: 'vk',
    branchId: 'branch-vk',
    branchName: 'Valken',
    allowedBranches: ['branch-vk'],
  },
];

const BRANCH_OPTIONS = [
  { id: 'branch-gg', label: 'Hotel Grand Godwin' },
  { id: 'branch-gd', label: 'Hotel Godwin Deluxe' },
  { id: 'branch-ig', label: 'Indian Grill' },
  { id: 'branch-cb', label: 'Cafe Brownie' },
  { id: 'branch-dm', label: 'Delish Mama' },
  { id: 'branch-dmg', label: 'Delish Mama & Gelato' },
  { id: 'branch-vk', label: 'Valken' },
];

function getTerminalLabelsForUser(u: User): string[] {
  if (u.role !== 'Security Guard' && !String(u.id || '').toLowerCase().startsWith('sec-')) return [];
  const branches = Array.isArray(u.allowedBranches) && u.allowedBranches.length > 0
    ? u.allowedBranches
    : (u.branchId ? [u.branchId] : []);
  const labels: string[] = [];
  if (branches.some(b => ['branch-gg', 'branch-gd', 'branch-ig', 'branch-cb'].includes(b))) {
    labels.push('🖥️ Terminal 1 · Godwin');
  }
  if (branches.includes('branch-dm')) labels.push('🖥️ Terminal 2 · Delish Mama');
  if (branches.includes('branch-dmg')) labels.push('🖥️ Terminal 3 · Gelato');
  if (branches.includes('branch-vk')) labels.push('🖥️ Terminal 4 · Valken');
  if (labels.length === 0) {
    labels.push(u.branchName ? `🖥️ ${u.branchName}` : '🖥️ Terminal 1 · Godwin');
  }
  return labels;
}

const EMPTY_PERMISSIONS: PermissionSet = {
  hr: {
    employees: { view: false, edit: false, delete: false },
    attendance: { view: false, edit: false },
    shifts: { view: false, edit: false },
    leave: { view: false, approve: false },
    payroll: { view: false, edit: false },
    reports: { view: false },
  },
  kiosk: { access: false },
  userAccess: { view: false, edit: false },
  settings: { view: false, edit: false },
};

const DEFAULT_USER_PERMISSIONS: PermissionSet = {
  hr: {
    employees: { view: false, edit: false, delete: false },
    attendance: { view: false, edit: false },
    shifts: { view: false, edit: false },
    leave: { view: false, approve: false },
    payroll: { view: false, edit: false },
    reports: { view: false },
  },
  kiosk: { access: true }, // Default: Punch In/Out ONLY
  userAccess: { view: false, edit: false },
  settings: { view: false, edit: false },
};

const PERMISSION_MODULES = [
  {
    label: 'HR — Employees', key: 'hr.employees',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'edit', label: 'Edit' },
      { key: 'delete', label: 'Delete' },
    ]
  },
  {
    label: 'HR — Attendance', key: 'hr.attendance',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'edit', label: 'Edit' },
    ]
  },
  {
    label: 'HR — Shift Manager', key: 'hr.shifts',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'edit', label: 'Edit' },
    ]
  },
  {
    label: 'HR — Leave', key: 'hr.leave',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'approve', label: 'Approve' },
    ]
  },
  {
    label: 'HR — Payroll', key: 'hr.payroll',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'edit', label: 'Edit' },
    ]
  },
  {
    label: 'HR — Reports', key: 'hr.reports',
    actions: [
      { key: 'view', label: 'View' },
    ]
  },
  {
    label: 'Punch Terminal / Kiosk', key: 'kiosk',
    actions: [
      { key: 'access', label: 'Access (Punch In/Out)' },
    ]
  },
  {
    label: 'User Access', key: 'userAccess',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'edit', label: 'Edit' },
    ]
  },
  {
    label: 'Settings', key: 'settings',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'edit', label: 'Edit' },
    ]
  },
];

function getNestedValue(obj: any, path: string): any {
  return path.split('.').reduce((acc, key) => acc?.[key], obj);
}

function setNestedValue(obj: any, path: string, value: any): any {
  const keys = path.split('.');
  const result = JSON.parse(JSON.stringify(obj)); // deep clone
  let cur = result;
  for (let i = 0; i < keys.length - 1; i++) {
    if (!cur[keys[i]]) cur[keys[i]] = {};
    cur = cur[keys[i]];
  }
  cur[keys[keys.length - 1]] = value;
  return result;
}

function getRoleBadgeStyle(role: string, isLight: boolean) {
  if (role === 'Master Admin') return { bg: 'rgba(124,58,237,0.12)', color: '#7c3aed' };
  if (role === 'Manager') return { bg: 'rgba(37,99,235,0.1)', color: '#2563eb' };
  if (role === 'Admin') return { bg: 'rgba(239,68,68,0.1)', color: '#dc2626' };
  if (role === 'Security Guard') return { bg: 'rgba(245,158,11,0.1)', color: '#d97706' };
  return { bg: isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)', color: isLight ? '#374151' : '#94a3b8' };
}

export default function UsersManagementPage() {
  const { theme } = useTheme();
  const { user: currentUser, isMasterAdmin } = useAuth();
  const isLight = theme === 'light';

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'name' | 'role' | 'createdAt'>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // Modal states
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    id: '', username: '', name: '', email: '', password: '', role: 'Staff', status: 'Active', createdAt: '',
    branchId: 'branch-gg', branchName: 'Godwin Hotels Campus', allowedBranches: ['branch-gg', 'branch-gd', 'branch-ig', 'branch-cb'] as string[],
  });
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [formPermissions, setFormPermissions] = useState<PermissionSet>(EMPTY_PERMISSIONS);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/users');
      const data = await res.json();
      if (res.ok && data.users) setUsers(data.users);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const openAdd = () => {
    setEditingUser(null);
    setFormData({
      id: '',
      username: '',
      name: '',
      email: '',
      password: '',
      role: 'Staff',
      status: 'Active',
      createdAt: new Date().toISOString().split('T')[0],
      branchId: 'branch-gg',
      branchName: 'Godwin Hotels Campus',
      allowedBranches: ['branch-gg', 'branch-gd', 'branch-ig', 'branch-cb'],
    });
    setShowModalPassword(false);
    setFormPermissions(JSON.parse(JSON.stringify(DEFAULT_USER_PERMISSIONS)));
    setFormError(''); setFormSuccess('');
    setShowModal(true);
  };

  const generateSecurityCredentials = (presetKey?: string) => {
    const preset = TERMINAL_PRESETS.find(t => t.key === presetKey)
      || TERMINAL_PRESETS.find(t => t.branchId === formData.branchId)
      || TERMINAL_PRESETS[3];
    const randNum = Math.floor(100 + Math.random() * 900);
    const secId = `sec-${preset.prefix}-${randNum}`;
    const secEmail = `${secId}@godwinhotels.com`;
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let pwd = 'Sec@';
    for (let i = 0; i < 6; i++) pwd += chars[Math.floor(Math.random() * chars.length)];
    setFormData(p => ({
      ...p,
      id: editingUser ? p.id : secId,
      username: editingUser ? p.username : secEmail,
      name: editingUser ? p.name : `${preset.branchName} Security (${randNum})`,
      email: secEmail,
      password: pwd,
      role: 'Security Guard',
      branchId: preset.branchId,
      branchName: preset.branchName,
      allowedBranches: [...preset.allowedBranches],
    }));
    setShowModalPassword(true);
  };

  const openGenerateSecurity = () => {
    setEditingUser(null);
    const preset = TERMINAL_PRESETS[3]; // Default Valken or user can switch terminal
    const randNum = Math.floor(100 + Math.random() * 900);
    const secId = `sec-${preset.prefix}-${randNum}`;
    const secEmail = `${secId}@godwinhotels.com`;
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let pwd = 'Sec@';
    for (let i = 0; i < 6; i++) pwd += chars[Math.floor(Math.random() * chars.length)];
    setFormData({
      id: secId,
      username: secEmail,
      name: `${preset.branchName} Security (${randNum})`,
      email: secEmail,
      password: pwd,
      role: 'Security Guard',
      status: 'Active',
      createdAt: new Date().toISOString().split('T')[0],
      branchId: preset.branchId,
      branchName: preset.branchName,
      allowedBranches: [...preset.allowedBranches],
    });
    setShowModalPassword(true);
    setFormPermissions(JSON.parse(JSON.stringify(DEFAULT_USER_PERMISSIONS)));
    setFormError(''); setFormSuccess('');
    setShowModal(true);
  };

  const openEdit = (u: User) => {
    setEditingUser(u);
    const creationDate = u.createdAt
      ? (u.createdAt.includes('T') ? u.createdAt.split('T')[0] : u.createdAt)
      : new Date().toISOString().split('T')[0];

    const fallbackPreset = TERMINAL_PRESETS.find(t => t.branchId === u.branchId) || TERMINAL_PRESETS[0];
    setFormData({
      id: u.id,
      username: u.username,
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      status: u.status,
      createdAt: creationDate,
      branchId: u.branchId || fallbackPreset.branchId,
      branchName: u.branchName || fallbackPreset.branchName,
      allowedBranches: Array.isArray(u.allowedBranches) && u.allowedBranches.length > 0
        ? u.allowedBranches
        : (u.branchId ? [u.branchId] : fallbackPreset.allowedBranches),
    });
    setShowModalPassword(false);
    
    // Default: Every user must have Punch In/Out (kiosk) permission
    const existingPerms = u.permissions ? JSON.parse(JSON.stringify(u.permissions)) : {};
    if (!existingPerms.kiosk) existingPerms.kiosk = { access: true };
    if (existingPerms.kiosk.access === undefined) existingPerms.kiosk.access = true;
    
    setFormPermissions(u.permissions ? existingPerms : JSON.parse(JSON.stringify(DEFAULT_USER_PERMISSIONS)));
    setFormError(''); setFormSuccess('');
    setShowModal(true);
  };

  // Role changes keep default 1 permission (Punch in/out) unless Master Admin
  const handleRoleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newRole = e.target.value;
    setFormData(p => ({ ...p, role: newRole }));
    
    if (newRole === 'Master Admin') {
      // Grant all permissions for Master Admin
      setFormPermissions(prev => {
        const full: any = JSON.parse(JSON.stringify(prev));
        PERMISSION_MODULES.forEach(mod => {
          mod.actions.forEach(act => {
            setNestedValueInPlace(full, `${mod.key}.${act.key}`, true);
          });
        });
        return full;
      });
    } else {
      // For all regular roles (Manager, Supervisor, Staff, Guard, Employee): default strictly to 1 permission (Punch Terminal / Kiosk)
      setFormPermissions(prev => ({
        ...prev,
        kiosk: { access: true }
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(''); setFormSuccess('');
    if (!formData.name || !formData.username || !formData.email) {
      setFormError('Name, username and email are required.');
      return;
    }
    if (!editingUser && !formData.password) {
      setFormError('Password is required for new users.');
      return;
    }
    setIsSubmitting(true);
    try {
      const body = editingUser
        ? { ...formData, id: editingUser.id, newId: formData.id, permissions: formPermissions }
        : { ...formData, permissions: formPermissions };
      const res = await fetch('/api/auth/users', {
        method: editingUser ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) { setFormError(data.error || 'Something went wrong.'); return; }

      // If user was set to Inactive, ensure instant deactivation and logout across platforms
      if (editingUser && formData.status === 'Inactive') {
        try {
          await fetch('/api/auth/deactivate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: editingUser.id,
              email: editingUser.email,
              username: editingUser.username,
              reason: 'User marked Inactive in User Access settings',
            }),
          });
          const channel = new BroadcastChannel('GODWIN_AUTH_BROADCAST_CHANNEL');
          channel.postMessage({
            type: 'FORCE_LOGOUT_USER',
            payload: { userId: editingUser.id, email: editingUser.email, username: editingUser.username },
          });
          channel.close();
          localStorage.setItem('GODWIN_DEACTIVATED_USER', JSON.stringify({
            userId: editingUser.id, email: editingUser.email, username: editingUser.username, timestamp: Date.now()
          }));
        } catch (e) {}
      }

      setFormSuccess(editingUser ? 'User updated successfully!' : 'User created successfully!');
      fetchUsers();
      setTimeout(() => setShowModal(false), 800);
    } catch {
      setFormError('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleUserStatus = async (u: User) => {
    if (u.id === 'admin-001' || u.role === 'Master Admin') {
      alert('Master Admin cannot be deactivated.');
      return;
    }
    const isActivating = u.status !== 'Active';
    const confirmMsg = isActivating
      ? `Activate user "${u.name}"? They will regain access to log in.`
      : `⚠️ Deactivate user "${u.name}"?\n\nThis will IMMEDIATELY log out the user from all platforms (Admin ERP, Kiosk, Staff Portal) and all devices.`;
    if (!confirm(confirmMsg)) return;

    if (!isActivating) {
      // Deactivating
      try {
        await fetch('/api/auth/deactivate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: u.id,
            email: u.email,
            username: u.username,
            reason: 'Deactivated by Admin from User Access',
          }),
        });
      } catch (err) {
        console.error('Deactivate API error:', err);
      }

      // Broadcast force logout to all open tabs / windows
      try {
        const channel = new BroadcastChannel('GODWIN_AUTH_BROADCAST_CHANNEL');
        channel.postMessage({
          type: 'FORCE_LOGOUT_USER',
          payload: { userId: u.id, email: u.email, username: u.username },
        });
        channel.close();
      } catch {}

      try {
        localStorage.setItem(
          'GODWIN_DEACTIVATED_USER',
          JSON.stringify({ userId: u.id, email: u.email, username: u.username, timestamp: Date.now() })
        );
      } catch {}

      // Update local state immediately
      setUsers(prev => prev.map(item => (item.id === u.id ? { ...item, status: 'Inactive' } : item)));
      alert(`User "${u.name}" deactivated and logged out from all platforms.`);
    } else {
      // Activating
      try {
        const res = await fetch('/api/auth/users', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: u.id, status: 'Active' }),
        });
        if (res.ok) {
          setUsers(prev => prev.map(item => (item.id === u.id ? { ...item, status: 'Active' } : item)));
        } else {
          alert('Failed to activate user.');
        }
      } catch {
        alert('Network error while activating user.');
      }
    }
  };

  const handleDelete = async (u: User) => {
    if (!confirm(`Delete user "${u.name}"? This cannot be undone.`)) return;

    // Trigger deactivation/logout as well
    try {
      await fetch('/api/auth/deactivate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: u.id,
          email: u.email,
          username: u.username,
          reason: 'User deleted from User Access',
        }),
      });
      const channel = new BroadcastChannel('GODWIN_AUTH_BROADCAST_CHANNEL');
      channel.postMessage({
        type: 'FORCE_LOGOUT_USER',
        payload: { userId: u.id, email: u.email, username: u.username },
      });
      channel.close();
    } catch {}

    const res = await fetch(`/api/auth/users?id=${u.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok) { fetchUsers(); } else { alert(data.error || 'Failed to delete.'); }
  };

  const togglePermission = (path: string, action: string) => {
    const fullPath = `${path}.${action}`;
    const current = getNestedValue(formPermissions, fullPath);
    setFormPermissions(prev => setNestedValue(prev, fullPath, !current));
  };

  const filteredUsers = useMemo(() => {
    let list = [...users];
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(u => u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
    }
    if (roleFilter !== 'ALL') list = list.filter(u => u.role === roleFilter);
    if (statusFilter !== 'ALL') list = list.filter(u => u.status === statusFilter);
    list.sort((a, b) => {
      const va = (a as any)[sortBy] || '';
      const vb = (b as any)[sortBy] || '';
      return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
    });
    return list;
  }, [users, searchQuery, roleFilter, statusFilter, sortBy, sortDir]);

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(col); setSortDir('asc'); }
  };

  const card = { background: isLight ? '#fff' : '#1e293b', border: `1px solid ${isLight ? '#e2e8f0' : '#334155'}`, borderRadius: 16 };
  const input = {
    width: '100%', padding: '0.65rem 0.9rem', borderRadius: 10,
    border: `1.5px solid ${isLight ? '#e2e8f0' : '#334155'}`,
    background: isLight ? '#f8fafc' : '#0f172a',
    color: isLight ? '#1e293b' : '#f1f5f9',
    fontSize: '0.88rem', outline: 'none',
  };

  return (
    <PermissionGuard module="userAccess" action="view">
      <div style={{ padding: '2rem', maxWidth: 1100, margin: '0 auto' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: isLight ? '#1e293b' : '#f1f5f9', margin: 0 }}>
              👥 User Access
            </h1>
            <p style={{ color: isLight ? '#64748b' : '#94a3b8', marginTop: '0.25rem', fontSize: '0.92rem' }}>
              Manage login credentials and module permissions for each team member
            </p>
          </div>
          {isMasterAdmin && (
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button onClick={openGenerateSecurity} style={{
                padding: '0.7rem 1.25rem', borderRadius: 12, border: 'none', cursor: 'pointer',
                background: 'linear-gradient(135deg, #d97706, #f59e0b)',
                color: '#fff', fontWeight: 700, fontSize: '0.9rem',
                display: 'flex', alignItems: 'center', gap: '0.5rem',
                boxShadow: '0 4px 14px rgba(217,119,6,0.3)',
              }}>
                🛡️ Generate Security Login
              </button>
              <button onClick={openAdd} style={{
                padding: '0.7rem 1.5rem', borderRadius: 12, border: 'none', cursor: 'pointer',
                background: 'linear-gradient(135deg, #2563eb, #7c3aed)',
                color: '#fff', fontWeight: 700, fontSize: '0.9rem',
                display: 'flex', alignItems: 'center', gap: '0.5rem',
                boxShadow: '0 4px 14px rgba(37,99,235,0.35)',
              }}>
                + Add New User
              </button>
            </div>
          )}
        </div>

        {/* Stats row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          {[
            { label: 'Total Users', value: users.length, color: '#2563eb' },
            { label: 'Active', value: users.filter(u => u.status === 'Active').length, color: '#10b981' },
            { label: 'Inactive', value: users.filter(u => u.status !== 'Active').length, color: '#f59e0b' },
            { label: 'Master Admin', value: users.filter(u => u.role === 'Master Admin').length, color: '#7c3aed' },
          ].map(stat => (
            <div key={stat.label} style={{ ...card, padding: '1.25rem', textAlign: 'center' }}>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: stat.color }}>{stat.value}</div>
              <div style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '0.25rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{stat.label}</div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div style={{ ...card, padding: '1rem 1.25rem', marginBottom: '1.25rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            placeholder="Search by name, username, email..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{ ...input, width: 260, flex: 'none' }}
          />
          <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} style={{ ...input, width: 150, flex: 'none' }}>
            <option value="ALL">All Roles</option>
            <option value="Master Admin">Master Admin</option>
            <option value="Manager">Manager</option>
            <option value="Staff">Staff</option>
            <option value="Security Guard">Security Guard</option>
          </select>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ ...input, width: 140, flex: 'none' }}>
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.5rem' }}>
            {(['name', 'role', 'createdAt'] as const).map(col => (
              <button key={col} onClick={() => toggleSort(col)} style={{
                padding: '0.45rem 0.85rem', borderRadius: 8, border: `1.5px solid ${isLight ? '#e2e8f0' : '#334155'}`,
                background: sortBy === col ? (isLight ? 'rgba(37,99,235,0.08)' : 'rgba(37,99,235,0.15)') : 'transparent',
                color: sortBy === col ? '#2563eb' : (isLight ? '#374151' : '#94a3b8'),
                cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600,
              }}>
                {col === 'createdAt' ? 'Date' : col.charAt(0).toUpperCase() + col.slice(1)}
                {sortBy === col && (sortDir === 'asc' ? ' ↑' : ' ↓')}
              </button>
            ))}
          </div>
        </div>

        {/* User Table */}
        <div style={{ ...card, overflow: 'hidden' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8' }}>Loading users...</div>
          ) : filteredUsers.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: isLight ? '#64748b' : '#94a3b8' }}>No users found.</div>
          ) : (
            <>
            <div className="desktop-only-table" style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: isLight ? '#f8fafc' : '#0f172a', borderBottom: `1px solid ${isLight ? '#e2e8f0' : '#334155'}` }}>
                  {['User', 'Role', 'Status', 'Created', 'Modules', 'Actions'].map(h => (
                    <th key={h} style={{ padding: '0.85rem 1rem', textAlign: 'left', fontSize: '0.72rem', fontWeight: 700, color: isLight ? '#64748b' : '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u, i) => {
                  const badge = getRoleBadgeStyle(u.role, isLight);
                  const isMaster = u.id === 'admin-001' || u.role === 'Master Admin';
                  const permCount = u.permissions ? countPermissions(u.permissions) : 0;
                  return (
                    <tr key={u.id} style={{ borderBottom: `1px solid ${isLight ? '#f1f5f9' : '#1e293b'}`, background: i % 2 === 0 ? 'transparent' : (isLight ? 'rgba(0,0,0,0.015)' : 'rgba(255,255,255,0.015)') }}>
                      <td style={{ padding: '1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div style={{
                            width: 38, height: 38, borderRadius: '50%', background: `linear-gradient(135deg, ${isMaster ? '#7c3aed' : '#2563eb'}, ${isMaster ? '#2563eb' : '#10b981'})`,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            color: '#fff', fontWeight: 800, fontSize: '0.85rem', flexShrink: 0,
                          }}>
                            {u.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: isLight ? '#1e293b' : '#f1f5f9', fontSize: '0.9rem' }}>{u.name}</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.2rem', flexWrap: 'wrap' }}>
                              <span style={{
                                fontSize: '0.68rem', fontWeight: 800, padding: '1px 6px', borderRadius: 4,
                                background: isLight ? 'rgba(37,99,235,0.08)' : 'rgba(37,99,235,0.2)',
                                color: isLight ? '#2563eb' : '#93c5fd',
                                letterSpacing: '0.02em',
                              }}>
                                ID: {u.id}
                              </span>
                              {u.username && u.username.toLowerCase() !== u.email.toLowerCase() && (
                                <span style={{ fontSize: '0.75rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                                  @{u.username}
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: isLight ? '#64748b' : '#94a3b8', marginTop: '0.15rem' }}>{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '1rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'flex-start' }}>
                          <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: '0.75rem', fontWeight: 700, background: badge.bg, color: badge.color }}>
                            {u.role}
                          </span>
                          {getTerminalLabelsForUser(u).length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                              {getTerminalLabelsForUser(u).map(lbl => (
                                <span key={lbl} style={{
                                  padding: '2px 8px',
                                  borderRadius: 6,
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  background: isLight ? '#eff6ff' : 'rgba(59,130,246,0.15)',
                                  color: isLight ? '#1d4ed8' : '#93c5fd',
                                  border: `1px solid ${isLight ? '#bfdbfe' : 'rgba(59,130,246,0.3)'}`,
                                }}>
                                  {lbl}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '1rem' }}>
                        <span style={{
                          padding: '3px 10px', borderRadius: 999, fontSize: '0.75rem', fontWeight: 600,
                          background: u.status === 'Active' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
                          color: u.status === 'Active' ? '#10b981' : '#ef4444',
                        }}>
                          {u.status}
                        </span>
                      </td>
                      <td style={{ padding: '1rem', fontSize: '0.82rem', color: isLight ? '#334155' : '#cbd5e1', fontWeight: 600 }}>
                        {u.createdAt ? (u.createdAt.includes('T') ? u.createdAt.split('T')[0] : u.createdAt) : '—'}
                      </td>
                      <td style={{ padding: '1rem' }}>
                        {isMaster ? (
                          <span style={{ fontSize: '0.8rem', color: '#7c3aed', fontWeight: 700 }}>All Access ✓</span>
                        ) : (
                          <span style={{ fontSize: '0.8rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                            {permCount} permission{permCount !== 1 ? 's' : ''}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '1rem' }}>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          {isMasterAdmin && (
                            <button onClick={() => openEdit(u)} style={{
                              padding: '0.4rem 0.9rem', borderRadius: 8, border: `1.5px solid ${isLight ? '#e2e8f0' : '#334155'}`,
                              background: 'transparent', color: isLight ? '#2563eb' : '#93c5fd', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600,
                            }}>Edit</button>
                          )}
                          {isMasterAdmin && !isMaster && (
                            <button
                              onClick={() => handleToggleUserStatus(u)}
                              style={{
                                padding: '0.4rem 0.9rem',
                                borderRadius: 8,
                                border: u.status === 'Active' ? '1.5px solid rgba(245,158,11,0.4)' : '1.5px solid rgba(16,185,129,0.4)',
                                background: u.status === 'Active' ? 'rgba(245,158,11,0.08)' : 'rgba(16,185,129,0.08)',
                                color: u.status === 'Active' ? '#d97706' : '#10b981',
                                cursor: 'pointer',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                              }}
                              title={u.status === 'Active' ? 'Deactivate user and log out from all platforms' : 'Activate user account'}
                            >
                              {u.status === 'Active' ? '⏸ Deactivate' : '▶ Activate'}
                            </button>
                          )}
                          {isMasterAdmin && !isMaster && (
                            <button onClick={() => handleDelete(u)} style={{
                              padding: '0.4rem 0.9rem', borderRadius: 8, border: '1.5px solid rgba(239,68,68,0.3)',
                              background: 'rgba(239,68,68,0.05)', color: '#ef4444', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600,
                            }}>Delete</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              </table>
            </div>

            {/* Mobile Card List (< 768px) */}
            <div className="mobile-only-cards" style={{ padding: '0.75rem' }}>
              {filteredUsers.map((u) => {
                const badge = getRoleBadgeStyle(u.role, isLight);
                const isMaster = u.id === 'admin-001' || u.role === 'Master Admin';
                const permCount = u.permissions ? countPermissions(u.permissions) : 0;
                const terminals = getTerminalLabelsForUser(u);
                return (
                  <div key={u.id} style={{
                    border: `1px solid ${isLight ? '#e2e8f0' : '#334155'}`,
                    borderRadius: '12px',
                    padding: '0.9rem',
                    background: isLight ? '#f8fafc' : '#0f172a',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.65rem',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, color: isLight ? '#1e293b' : '#f1f5f9', fontSize: '0.95rem' }}>{u.name}</div>
                        <div style={{ fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8', wordBreak: 'break-all' }}>{u.email}</div>
                        <div style={{ fontSize: '0.72rem', color: isLight ? '#2563eb' : '#93c5fd', fontWeight: 700, marginTop: '2px' }}>ID: {u.id}</div>
                      </div>
                      <span style={{
                        padding: '3px 10px', borderRadius: 999, fontSize: '0.72rem', fontWeight: 700, flexShrink: 0,
                        background: u.status === 'Active' ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                        color: u.status === 'Active' ? '#10b981' : '#ef4444',
                      }}>
                        {u.status}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
                      <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: '0.72rem', fontWeight: 700, background: badge.bg, color: badge.color }}>
                        {u.role}
                      </span>
                      {terminals.map(lbl => (
                        <span key={lbl} style={{
                          padding: '2px 8px', borderRadius: 6, fontSize: '0.7rem', fontWeight: 700,
                          background: isLight ? '#eff6ff' : 'rgba(59,130,246,0.15)',
                          color: isLight ? '#1d4ed8' : '#93c5fd',
                          border: `1px solid ${isLight ? '#bfdbfe' : 'rgba(59,130,246,0.3)'}`,
                        }}>{lbl}</span>
                      ))}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: isLight ? '#64748b' : '#94a3b8' }}>
                      <span>Created: {u.createdAt ? (u.createdAt.includes('T') ? u.createdAt.split('T')[0] : u.createdAt) : '—'}</span>
                      <span>{isMaster ? 'All Access ✓' : `${permCount} permission${permCount !== 1 ? 's' : ''}`}</span>
                    </div>

                    {isMasterAdmin && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.15rem' }}>
                        <button onClick={() => openEdit(u)} style={{
                          flex: '1 1 80px', minHeight: '48px', borderRadius: 8, border: `1.5px solid ${isLight ? '#e2e8f0' : '#334155'}`,
                          background: 'transparent', color: isLight ? '#2563eb' : '#93c5fd', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600,
                        }}>Edit</button>
                        {!isMaster && (
                          <button onClick={() => handleToggleUserStatus(u)} style={{
                            flex: '1 1 110px', minHeight: '48px', borderRadius: 8,
                            border: u.status === 'Active' ? '1.5px solid rgba(245,158,11,0.4)' : '1.5px solid rgba(16,185,129,0.4)',
                            background: u.status === 'Active' ? 'rgba(245,158,11,0.08)' : 'rgba(16,185,129,0.08)',
                            color: u.status === 'Active' ? '#d97706' : '#10b981',
                            cursor: 'pointer', fontSize: '0.82rem', fontWeight: 700,
                          }}>
                            {u.status === 'Active' ? '⏸ Deactivate' : '▶ Activate'}
                          </button>
                        )}
                        {!isMaster && (
                          <button onClick={() => handleDelete(u)} style={{
                            flex: '1 1 80px', minHeight: '48px', borderRadius: 8, border: '1.5px solid rgba(239,68,68,0.3)',
                            background: 'rgba(239,68,68,0.05)', color: '#ef4444', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600,
                          }}>Delete</button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            </>
          )}
        </div>

        {/* Add/Edit Modal */}
        {showModal && (
          <div className="mobile-modal-overlay" style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 1000,
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem',
            backdropFilter: 'blur(4px)',
          }} onClick={e => { if (e.target === e.currentTarget) setShowModal(false); }}>
            <div className="mobile-modal-dialog" style={{
              ...card, width: '100%', maxWidth: 700, maxHeight: '90vh', overflowY: 'auto',
              padding: 'clamp(1rem, 3vw, 2rem)', boxShadow: '0 25px 60px rgba(0,0,0,0.35)',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ margin: 0, fontWeight: 800, fontSize: '1.25rem', color: isLight ? '#1e293b' : '#f1f5f9' }}>
                  {editingUser ? '✏️ Edit User' : '➕ Create New User'}
                </h2>
                <button onClick={() => setShowModal(false)} style={{ background: 'transparent', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: isLight ? '#64748b' : '#94a3b8' }}>✕</button>
              </div>

              <form onSubmit={handleSubmit}>
                {/* Basic Info */}
                <div className="responsive-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: isLight ? '#374151' : '#94a3b8', display: 'block', marginBottom: 5 }}>User ID / Code</label>
                    <input
                      value={formData.id}
                      onChange={e => setFormData(p => ({ ...p, id: e.target.value }))}
                      placeholder="e.g. GG-1002, admin-001"
                      style={input}
                      disabled={editingUser?.id === 'admin-001'}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: isLight ? '#374151' : '#94a3b8', display: 'block', marginBottom: 5 }}>Username / Login ID *</label>
                    <input
                      value={formData.username}
                      onChange={e => setFormData(p => ({ ...p, username: e.target.value }))}
                      placeholder="e.g. priya.sharma"
                      style={input}
                      required
                      disabled={editingUser?.id === 'admin-001'}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: isLight ? '#374151' : '#94a3b8', display: 'block', marginBottom: 5 }}>Full Name *</label>
                    <input value={formData.name} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Priya Sharma" style={input} required />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: isLight ? '#374151' : '#94a3b8', display: 'block', marginBottom: 5 }}>Email *</label>
                    <input type="email" value={formData.email} onChange={e => setFormData(p => ({ ...p, email: e.target.value }))} placeholder="email@godwinhotels.com" style={input} required />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: isLight ? '#374151' : '#94a3b8', display: 'block', marginBottom: 5 }}>{editingUser ? 'New Password (leave blank to keep)' : 'Password *'}</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showModalPassword ? 'text' : 'password'}
                        value={formData.password}
                        onChange={e => setFormData(p => ({ ...p, password: e.target.value }))}
                        placeholder="••••••••"
                        style={{ ...input, paddingRight: '2.5rem' }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowModalPassword(v => !v)}
                        style={{
                          position: 'absolute',
                          right: '0.6rem',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '1rem',
                        }}
                        title={showModalPassword ? 'Hide password' : 'Show password'}
                      >
                        {showModalPassword ? '🙈' : '👁️'}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: isLight ? '#374151' : '#94a3b8', display: 'block', marginBottom: 5 }}>Date of Creation / Joining</label>
                    <input
                      type="date"
                      value={formData.createdAt}
                      onChange={e => setFormData(p => ({ ...p, createdAt: e.target.value }))}
                      style={input}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: isLight ? '#374151' : '#94a3b8', display: 'block', marginBottom: 5 }}>Role</label>
                    <select value={formData.role} onChange={handleRoleChange} style={input} disabled={editingUser?.id === 'admin-001'}>
                      <option value="Staff">Staff</option>
                      <option value="Manager">Manager</option>
                      <option value="Master Admin">Master Admin</option>
                      <option value="Security Guard">Security Guard</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: isLight ? '#374151' : '#94a3b8', display: 'block', marginBottom: 5 }}>Status</label>
                    <select value={formData.status} onChange={e => setFormData(p => ({ ...p, status: e.target.value }))} style={input} disabled={editingUser?.id === 'admin-001'}>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                {/* Security Terminal & Credentials Generator (shown for Security Guard role) */}
                {formData.role === 'Security Guard' && (
                  <div style={{
                    marginBottom: '1.5rem',
                    padding: '1.1rem',
                    borderRadius: 14,
                    background: isLight ? '#fffbeb' : 'rgba(245, 158, 11, 0.08)',
                    border: `1.5px solid ${isLight ? '#fde68a' : 'rgba(245, 158, 11, 0.3)'}`,
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: isLight ? '#92400e' : '#fcd34d' }}>
                          🛡️ Security Terminal Access &amp; Credential Generator
                        </h4>
                        <p style={{ margin: '0.2rem 0 0', fontSize: '0.75rem', color: isLight ? '#b45309' : '#fde68a' }}>
                          Select which Kiosk Terminal / Outlet this Security Guard email ID can view and manage.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => generateSecurityCredentials()}
                        style={{
                          padding: '0.45rem 0.9rem',
                          borderRadius: 8,
                          border: 'none',
                          background: '#d97706',
                          color: '#fff',
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                        }}
                      >
                        ⚡ Generate Email &amp; Password
                      </button>
                    </div>

                    {/* Multi-Select Terminal Access (Godwin, Delish Mama, Delish Mama Gelato, Valken) */}
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: isLight ? '#78350f' : '#fcd34d', marginBottom: '0.4rem' }}>
                      Terminals This ID Can Access (Click to Toggle 1 or Multiple):
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.5rem', marginBottom: '0.9rem' }}>
                      {TERMINAL_PRESETS.map(preset => {
                        const isActive = preset.allowedBranches.every(b => formData.allowedBranches.includes(b));
                        return (
                          <button
                            key={preset.key}
                            type="button"
                            onClick={() => {
                              setFormData(p => {
                                const next = isActive
                                  ? p.allowedBranches.filter(b => !preset.allowedBranches.includes(b))
                                  : Array.from(new Set([...p.allowedBranches, ...preset.allowedBranches]));
                                const finalList = next.length > 0 ? next : [...preset.allowedBranches];
                                const firstMatched = TERMINAL_PRESETS.find(t => t.allowedBranches.some(b => finalList.includes(b)));
                                return {
                                  ...p,
                                  branchId: firstMatched?.branchId || finalList[0],
                                  branchName: firstMatched?.branchName || preset.branchName,
                                  allowedBranches: finalList,
                                };
                              });
                            }}
                            style={{
                              padding: '0.55rem 0.75rem',
                              borderRadius: 8,
                              border: isActive ? '2px solid #d97706' : `1px solid ${isLight ? '#fcd34d' : '#475569'}`,
                              background: isActive ? '#d97706' : (isLight ? '#fff' : '#0f172a'),
                              color: isActive ? '#fff' : (isLight ? '#1e293b' : '#e2e8f0'),
                              fontWeight: 700,
                              fontSize: '0.76rem',
                              cursor: 'pointer',
                              textAlign: 'left',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                            }}
                          >
                            <span>🖥️ {preset.label}</span>
                            <span>{isActive ? '✓' : '+'}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Fine-grained Unit / Branch Checkboxes */}
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: isLight ? '#78350f' : '#fcd34d', marginBottom: '0.4rem' }}>
                      Allowed Outlets Visible in Terminal:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                      {BRANCH_OPTIONS.map(b => {
                        const checked = formData.allowedBranches.includes(b.id);
                        return (
                          <label
                            key={b.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.3rem 0.6rem',
                              borderRadius: 6,
                              background: isLight ? '#fff' : '#0f172a',
                              border: `1px solid ${checked ? '#10b981' : (isLight ? '#e2e8f0' : '#334155')}`,
                              fontSize: '0.74rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={e => {
                                setFormData(p => {
                                  const next = e.target.checked
                                    ? Array.from(new Set([...p.allowedBranches, b.id]))
                                    : p.allowedBranches.filter(x => x !== b.id);
                                  return {
                                    ...p,
                                    allowedBranches: next,
                                    branchId: next[0] || p.branchId,
                                  };
                                });
                              }}
                              style={{ accentColor: '#10b981' }}
                            />
                            <span>{b.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Permissions Panel */}
                {editingUser?.id !== 'admin-001' && formData.role !== 'Master Admin' && (
                  <div style={{ marginBottom: '1.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                      <h3 style={{ margin: 0, fontWeight: 700, fontSize: '0.95rem', color: isLight ? '#1e293b' : '#f1f5f9' }}>
                        🔐 Module Permissions
                      </h3>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button type="button" onClick={() => setFormPermissions(JSON.parse(JSON.stringify(EMPTY_PERMISSIONS)))} style={{ padding: '0.3rem 0.75rem', borderRadius: 8, border: `1.5px solid ${isLight ? '#e2e8f0' : '#334155'}`, background: 'transparent', color: '#ef4444', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600 }}>
                          Clear All
                        </button>
                        <button type="button" onClick={() => {
                          const full: any = {};
                          PERMISSION_MODULES.forEach(mod => {
                            const actions: any = {};
                            mod.actions.forEach(a => { actions[a.key] = true; });
                            setNestedValueInPlace(full, mod.key, actions);
                          });
                          setFormPermissions(full as PermissionSet);
                        }} style={{ padding: '0.3rem 0.75rem', borderRadius: 8, border: `1.5px solid ${isLight ? '#e2e8f0' : '#334155'}`, background: 'transparent', color: '#10b981', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600 }}>
                          Grant All
                        </button>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {PERMISSION_MODULES.map(mod => (
                        <div key={mod.key} style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                          padding: '0.75rem 1rem', borderRadius: 10,
                          border: `1px solid ${isLight ? '#e2e8f0' : '#334155'}`,
                          background: isLight ? '#f8fafc' : '#0f172a',
                        }}>
                          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: isLight ? '#374151' : '#cbd5e1', minWidth: 160 }}>
                            {mod.label}
                          </span>
                          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            {mod.actions.map(action => {
                              const val = getNestedValue(formPermissions, `${mod.key}.${action.key}`) === true;
                              return (
                                <button
                                  type="button"
                                  key={action.key}
                                  onClick={() => togglePermission(mod.key, action.key)}
                                  style={{
                                    padding: '0.3rem 0.75rem', borderRadius: 8, cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700,
                                    border: val ? 'none' : `1.5px solid ${isLight ? '#e2e8f0' : '#334155'}`,
                                    background: val ? (action.key === 'delete' || action.key === 'approve' ? 'rgba(239,68,68,0.12)' : 'rgba(37,99,235,0.12)') : 'transparent',
                                    color: val ? (action.key === 'delete' || action.key === 'approve' ? '#dc2626' : '#2563eb') : (isLight ? '#94a3b8' : '#475569'),
                                    transition: 'all 0.15s',
                                  }}
                                >
                                  {val ? '✓' : '○'} {action.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {editingUser?.id === 'admin-001' && (
                  <div style={{ padding: '0.75rem 1rem', borderRadius: 10, background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.2)', marginBottom: '1rem' }}>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: '#7c3aed', fontWeight: 600 }}>
                      🛡️ Master Admin has full access to all modules by default. Permissions cannot be restricted.
                    </p>
                  </div>
                )}

                {formError && (
                  <div style={{ padding: '0.75rem 1rem', borderRadius: 10, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', marginBottom: '1rem' }}>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: '#ef4444' }}>⚠️ {formError}</p>
                  </div>
                )}
                {formSuccess && (
                  <div style={{ padding: '0.75rem 1rem', borderRadius: 10, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', marginBottom: '1rem' }}>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: '#10b981' }}>✓ {formSuccess}</p>
                  </div>
                )}

                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                  <button type="button" onClick={() => setShowModal(false)} style={{
                    padding: '0.65rem 1.25rem', borderRadius: 10, border: `1.5px solid ${isLight ? '#e2e8f0' : '#334155'}`,
                    background: 'transparent', color: isLight ? '#374151' : '#94a3b8', cursor: 'pointer', fontWeight: 600, fontSize: '0.88rem',
                  }}>
                    Cancel
                  </button>
                  <button type="submit" disabled={isSubmitting} style={{
                    padding: '0.65rem 1.75rem', borderRadius: 10, border: 'none', cursor: 'pointer',
                    background: 'linear-gradient(135deg, #2563eb, #7c3aed)',
                    color: '#fff', fontWeight: 700, fontSize: '0.88rem',
                    opacity: isSubmitting ? 0.7 : 1,
                  }}>
                    {isSubmitting ? 'Saving...' : (editingUser ? 'Save Changes' : 'Create User')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </PermissionGuard>
  );
}

// Count total active permissions
function countPermissions(perms: PermissionSet): number {
  let count = 0;
  function recurse(obj: any) {
    if (typeof obj === 'boolean') { if (obj) count++; return; }
    if (obj && typeof obj === 'object') Object.values(obj).forEach(recurse);
  }
  recurse(perms);
  return count;
}

// Helper to set nested value in-place (for Grant All)
function setNestedValueInPlace(obj: any, path: string, value: any): void {
  const keys = path.split('.');
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (!cur[keys[i]]) cur[keys[i]] = {};
    cur = cur[keys[i]];
  }
  cur[keys[keys.length - 1]] = value;
}
