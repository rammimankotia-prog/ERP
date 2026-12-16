export interface BranchDefinition {
  id: string;
  name: string;
  prefix: string;
  address: string;
}

export const BRANCH_DEFINITIONS: BranchDefinition[] = [
  {
    id: 'branch-gg',
    name: 'Hotel Grand Godwin',
    prefix: 'GG',
    address: '8502/41, Arakashan Road, Ram Nagar, Paharganj, New Delhi',
  },
  {
    id: 'branch-gd',
    name: 'Hotel Godwin Deluxe',
    prefix: 'GD',
    address: '8501/42, Arakashan Road, Ram Nagar, Paharganj, New Delhi',
  },
  {
    id: 'branch-ig',
    name: 'Indian Grill',
    prefix: 'IG',
    address: 'Hotel Grand Godwin Rooftop, New Delhi',
  },
  {
    id: 'branch-cb',
    name: 'Cafe Brownie',
    prefix: 'CB',
    address: 'Hotel Godwin Deluxe Lobby, New Delhi',
  },
  {
    id: 'branch-dm',
    name: 'Delish Mama',
    prefix: 'DM',
    address: '2nd Main Rd, opp. MCD Parking, Model Town Phase 2, Pocket E, Model Town Phase I, Model Town, Delhi, 110009',
  },
  {
    id: 'branch-dmg',
    name: 'Delish Mama and Gelato',
    prefix: 'DMG',
    address: 'Pocket E, F 14/14, Model Town Phase 2, Pocket E, Model Town Phase I, Model Town, New Delhi, Delhi, 110009',
  },
  {
    id: 'branch-vk',
    name: 'Valken',
    prefix: 'VK',
    address: 'F 14/16, Model Town 3rd Main Road near Delish Mama Cake Studio and Cafe Model Town Phase 2, Delhi, 110009',
  },
];

export const GODWIN_CAMPUS_BRANCH_IDS = ['branch-gg', 'branch-gd', 'branch-ig', 'branch-cb'];

/**
 * Resolves the canonical branchId and branchName for an employee record.
 */
export function resolveEmployeeBranch(emp: any): { branchId: string; branchName: string } {
  const empIdNorm = (emp?.employeeId || emp?.id || '').trim().toUpperCase();
  const rawBranchId =
    (emp?.branchId && String(emp.branchId).trim()) ||
    (typeof emp?.branch === 'object' && emp?.branch?.id ? String(emp.branch.id).trim() : '');

  let branchName = '';
  if (typeof emp?.branch === 'object' && emp?.branch?.name) {
    branchName = String(emp.branch.name).trim();
  } else if (typeof emp?.branch === 'string' && emp.branch.trim()) {
    branchName = emp.branch.trim();
  }

  // Match by branchId first
  if (rawBranchId) {
    const byId = BRANCH_DEFINITIONS.find((b) => b.id.toLowerCase() === rawBranchId.toLowerCase());
    if (byId) {
      return { branchId: byId.id, branchName: branchName || byId.name };
    }
  }

  // Match by branchName
  if (branchName) {
    const lower = branchName.toLowerCase();
    // Check Delish Mama and Gelato before Delish Mama
    if (lower.includes('gelato')) {
      return { branchId: 'branch-dmg', branchName: 'Delish Mama and Gelato' };
    }
    if (lower.includes('delish mama')) {
      return { branchId: 'branch-dm', branchName: 'Delish Mama' };
    }
    if (lower.includes('valken')) {
      return { branchId: 'branch-vk', branchName: 'Valken' };
    }
    const byName = BRANCH_DEFINITIONS.find((b) => b.name.toLowerCase() === lower);
    if (byName) {
      return { branchId: byName.id, branchName: byName.name };
    }
    if (lower.includes('godwin deluxe')) return { branchId: 'branch-gd', branchName: 'Hotel Godwin Deluxe' };
    if (lower.includes('indian grill')) return { branchId: 'branch-ig', branchName: 'Indian Grill' };
    if (lower.includes('cafe brownie') || lower.includes('brownie')) return { branchId: 'branch-cb', branchName: 'Cafe Brownie' };
    if (lower.includes('grand godwin')) return { branchId: 'branch-gg', branchName: 'Hotel Grand Godwin' };
  }

  // Fallback by employeeId prefix (check DMG- before DM-)
  if (empIdNorm.startsWith('DMG-')) return { branchId: 'branch-dmg', branchName: 'Delish Mama and Gelato' };
  if (empIdNorm.startsWith('DM-')) return { branchId: 'branch-dm', branchName: 'Delish Mama' };
  if (empIdNorm.startsWith('VK-')) return { branchId: 'branch-vk', branchName: 'Valken' };
  if (empIdNorm.startsWith('GD-')) return { branchId: 'branch-gd', branchName: 'Hotel Godwin Deluxe' };
  if (empIdNorm.startsWith('IG-')) return { branchId: 'branch-ig', branchName: 'Indian Grill' };
  if (empIdNorm.startsWith('CB-')) return { branchId: 'branch-cb', branchName: 'Cafe Brownie' };

  return {
    branchId: rawBranchId || 'branch-gg',
    branchName: branchName || 'Hotel Grand Godwin',
  };
}

/**
 * Checks whether an employee belongs to one of the allowed branches.
 * Empty/null allowedBranches means unrestricted (Master Admin / Manager).
 */
export function isEmployeeInAllowedBranches(emp: any, allowedBranches?: string[] | null): boolean {
  if (!allowedBranches || allowedBranches.length === 0) return true;
  const normalizedAllowed = allowedBranches.map((b) => b.trim().toLowerCase()).filter(Boolean);
  if (normalizedAllowed.length === 0 || normalizedAllowed.includes('all')) return true;

  const { branchId, branchName } = resolveEmployeeBranch(emp);
  return (
    normalizedAllowed.includes(branchId.toLowerCase()) ||
    normalizedAllowed.includes(branchName.toLowerCase())
  );
}

export function hotelBranchPriority(bName: string): number {
  const lower = (bName || '').toLowerCase();
  if (lower.includes('grand godwin')) return 1;
  if (lower.includes('godwin deluxe')) return 2;
  if (lower.includes('indian grill')) return 3;
  if (lower.includes('cafe brownie') || lower.includes('brownie')) return 4;
  if (lower.includes('delish mama and gelato') || lower.includes('gelato')) return 5;
  if (lower.includes('delish mama')) return 6;
  if (lower.includes('valken')) return 7;
  return 10;
}

/**
 * Parses allowedBranches from a cookie header or query string for server-side enforcement.
 */
export function parseAllowedBranchesParam(param?: string | null): string[] | null {
  if (!param) return null;
  const list = param
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length > 0 ? list : null;
}

export type OutletLogos = Record<string, string>;

export const DEFAULT_OUTLET_LOGOS: OutletLogos = {
  'branch-dm': '/delish_mama_logo.png',
  'branch-dmg': '/delish_mama_logo.png',
  'branch-vk': '/delish_mama_logo.png',
};

/**
 * Resolves the outlet's brand name and logo URL (falling back to outlet default or /godwin_logo.svg).
 */
export function getOutletBrandInfo(
  empOrHint?: any,
  outletLogos?: OutletLogos | null
): { branchId: string; brandName: string; logoUrl: string } {
  let branchId = 'branch-gg';
  if (typeof empOrHint === 'string') {
    const s = empOrHint.trim().toLowerCase();
    if (s === 'branch-dmg' || s.startsWith('dmg-') || s.includes('sec-dmg') || s.includes('gelato') || s === 'delish-gelato' || s === '3' || s === 'terminal3') {
      branchId = 'branch-dmg';
    } else if (s === 'branch-dm' || s.startsWith('dm-') || s.includes('sec-dm') || s.includes('delish') || s === 'delish-mama' || s === '2' || s === 'terminal2') {
      branchId = 'branch-dm';
    } else if (s === 'branch-vk' || s.startsWith('vk-') || s.includes('sec-vk') || s.includes('valken') || s === '4' || s === 'terminal4') {
      branchId = 'branch-vk';
    }
  } else if (empOrHint && typeof empOrHint === 'object') {
    branchId = resolveEmployeeBranch(empOrHint).branchId;
  }

  if (branchId === 'branch-dm') {
    return {
      branchId,
      brandName: 'Delish Mama',
      logoUrl: outletLogos?.['branch-dm'] || DEFAULT_OUTLET_LOGOS['branch-dm'],
    };
  }
  if (branchId === 'branch-dmg') {
    return {
      branchId,
      brandName: 'Delish Mama and Gelato',
      logoUrl: outletLogos?.['branch-dmg'] || DEFAULT_OUTLET_LOGOS['branch-dmg'],
    };
  }
  if (branchId === 'branch-vk') {
    return {
      branchId,
      brandName: 'Valken',
      logoUrl: outletLogos?.['branch-vk'] || DEFAULT_OUTLET_LOGOS['branch-vk'],
    };
  }
  return {
    branchId: 'branch-gg',
    brandName: 'Godwin Hotels',
    logoUrl: '/godwin_logo.svg',
  };
}
