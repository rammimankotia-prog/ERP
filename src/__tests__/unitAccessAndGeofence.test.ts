import {
  resolveEmployeeBranch,
  isEmployeeInAllowedBranches,
  GODWIN_CAMPUS_BRANCH_IDS,
} from '../lib/unitAccess';
import {
  DEFAULT_OUTLET_GEOFENCES,
  getEffectiveOutletLocations,
  isWithinAnyHotelFence,
} from '../lib/geofence';

describe('Unit Isolation & Security Guard Scoping', () => {
  const ggStaff = { id: '1', employeeId: 'GG-1005', branchId: 'branch-gg', branch: 'Hotel Grand Godwin' };
  const gdStaff = { id: '2', employeeId: 'GD-1005', branchId: 'branch-gd', branch: 'Hotel Godwin Deluxe' };
  const dmStaff = { id: '3', employeeId: 'DM-1001', branchId: 'branch-dm', branch: 'Delish Mama' };
  const dmgStaff = { id: '4', employeeId: 'DMG-1001', branchId: 'branch-dmg', branch: 'Delish Mama and Gelato' };
  const vkStaff = { id: '5', employeeId: 'VK-1001', branchId: 'branch-vk', branch: 'Valken' };

  test('resolves DMG- prefix before DM- prefix', () => {
    expect(resolveEmployeeBranch({ employeeId: 'DMG-1002' }).branchId).toBe('branch-dmg');
    expect(resolveEmployeeBranch({ employeeId: 'DM-1002' }).branchId).toBe('branch-dm');
    expect(resolveEmployeeBranch({ employeeId: 'VK-1002' }).branchId).toBe('branch-vk');
  });

  test('Godwin security guard sees GG & GD, not Delish Mama / Gelato / Valken', () => {
    expect(isEmployeeInAllowedBranches(ggStaff, GODWIN_CAMPUS_BRANCH_IDS)).toBe(true);
    expect(isEmployeeInAllowedBranches(gdStaff, GODWIN_CAMPUS_BRANCH_IDS)).toBe(true);
    expect(isEmployeeInAllowedBranches(dmStaff, GODWIN_CAMPUS_BRANCH_IDS)).toBe(false);
    expect(isEmployeeInAllowedBranches(dmgStaff, GODWIN_CAMPUS_BRANCH_IDS)).toBe(false);
    expect(isEmployeeInAllowedBranches(vkStaff, GODWIN_CAMPUS_BRANCH_IDS)).toBe(false);
  });

  test('Delish Mama guard sees ONLY Delish Mama staff', () => {
    const allowed = ['branch-dm'];
    expect(isEmployeeInAllowedBranches(dmStaff, allowed)).toBe(true);
    expect(isEmployeeInAllowedBranches(dmgStaff, allowed)).toBe(false);
    expect(isEmployeeInAllowedBranches(vkStaff, allowed)).toBe(false);
    expect(isEmployeeInAllowedBranches(ggStaff, allowed)).toBe(false);
  });

  test('Delish Mama and Gelato guard sees ONLY Delish Mama and Gelato staff', () => {
    const allowed = ['branch-dmg'];
    expect(isEmployeeInAllowedBranches(dmgStaff, allowed)).toBe(true);
    expect(isEmployeeInAllowedBranches(dmStaff, allowed)).toBe(false);
    expect(isEmployeeInAllowedBranches(vkStaff, allowed)).toBe(false);
  });

  test('Valken guard sees ONLY Valken staff', () => {
    const allowed = ['branch-vk'];
    expect(isEmployeeInAllowedBranches(vkStaff, allowed)).toBe(true);
    expect(isEmployeeInAllowedBranches(dmStaff, allowed)).toBe(false);
    expect(isEmployeeInAllowedBranches(dmgStaff, allowed)).toBe(false);
  });

  test('Admin (null allowedBranches) sees all units', () => {
    expect(isEmployeeInAllowedBranches(ggStaff, null)).toBe(true);
    expect(isEmployeeInAllowedBranches(dmStaff, null)).toBe(true);
    expect(isEmployeeInAllowedBranches(dmgStaff, null)).toBe(true);
    expect(isEmployeeInAllowedBranches(vkStaff, null)).toBe(true);
  });
});

describe('250m Outlet Geofencing', () => {
  test('all 3 new outlets have 250m default radius', () => {
    const dm = DEFAULT_OUTLET_GEOFENCES.find((o) => o.id === 'branch-dm');
    const dmg = DEFAULT_OUTLET_GEOFENCES.find((o) => o.id === 'branch-dmg');
    const vk = DEFAULT_OUTLET_GEOFENCES.find((o) => o.id === 'branch-vk');
    expect(dm?.radiusMeters).toBe(250);
    expect(dmg?.radiusMeters).toBe(250);
    expect(vk?.radiusMeters).toBe(250);
  });

  test('accepts punch at Delish Mama coordinates within 250m and rejects outside 250m', () => {
    const locs = getEffectiveOutletLocations(undefined, 'Delish Mama');
    // Exact Delish Mama coordinates
    const inside = isWithinAnyHotelFence(28.7061, 77.1903, 10, 350, locs);
    expect(inside.allowed).toBe(true);
    expect(inside.radius).toBe(250);

    // ~400m north of Delish Mama -> must be rejected even if global fallback radius is 350
    const outside = isWithinAnyHotelFence(28.7097, 77.1903, 10, 350, locs);
    expect(outside.allowed).toBe(false);
    expect(outside.radius).toBe(250);
  });

  test('custom outlet coordinates override defaults', () => {
    const custom = [{ id: 'branch-vk', name: 'Valken', lat: 28.71, lng: 77.20, radiusMeters: 250, enabled: true }];
    const locs = getEffectiveOutletLocations(custom, 'Valken');
    const res = isWithinAnyHotelFence(28.71, 77.20, 5, undefined, locs);
    expect(res.allowed).toBe(true);
    expect(res.name).toBe('Valken');
    expect(res.radius).toBe(250);
  });
});
