// ===== CONFIG: Godwin Hotels & Outlets coordinates =====
export const HOTEL_LAT = 28.64574210;
export const HOTEL_LNG = 77.21535140;
export const ALLOWED_RADIUS_METERS = 350; // Expanded to 350m to cover Grand Godwin, Godwin Deluxe, Indian Grill, Cafe Brownie & indoor GPS drift

export interface GeofenceLocation {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  enabled?: boolean;
}

export const DEFAULT_OUTLET_GEOFENCES: GeofenceLocation[] = [
  { id: 'branch-gg', name: 'Hotel Grand Godwin', lat: 28.64574210, lng: 77.21535140, radiusMeters: 350, enabled: true },
  { id: 'branch-gd', name: 'Hotel Godwin Deluxe', lat: 28.64450000, lng: 77.21420000, radiusMeters: 350, enabled: true },
  { id: 'branch-dm', name: 'Delish Mama', lat: 28.70610000, lng: 77.19030000, radiusMeters: 250, enabled: true },
  { id: 'branch-dmg', name: 'Delish Mama and Gelato', lat: 28.70660000, lng: 77.19130000, radiusMeters: 250, enabled: true },
  { id: 'branch-vk', name: 'Valken', lat: 28.70583000, lng: 77.19036000, radiusMeters: 250, enabled: true },
];

export const HOTEL_CAMPUS_LOCATIONS = DEFAULT_OUTLET_GEOFENCES;

/**
 * Merges default outlet geofences with any admin-configured outlet overrides
 * and filters to active outlets with valid coordinates.
 */
export function getEffectiveOutletLocations(
  customOutlets?: Partial<GeofenceLocation>[] | null,
  branchFilter?: string | null
): GeofenceLocation[] {
  const merged = DEFAULT_OUTLET_GEOFENCES.map((def) => {
    const override = Array.isArray(customOutlets)
      ? customOutlets.find((o) => o.id === def.id || o.name?.toLowerCase() === def.name.toLowerCase())
      : undefined;
    if (!override) return def;
    return {
      ...def,
      lat: typeof override.lat === 'number' ? override.lat : def.lat,
      lng: typeof override.lng === 'number' ? override.lng : def.lng,
      radiusMeters: typeof override.radiusMeters === 'number' && override.radiusMeters > 0 ? override.radiusMeters : def.radiusMeters,
      enabled: override.enabled !== undefined ? override.enabled : def.enabled,
    };
  });

  // Include any extra custom outlets not in defaults
  if (Array.isArray(customOutlets)) {
    for (const o of customOutlets) {
      if (o.id && o.name && !merged.some((m) => m.id === o.id)) {
        merged.push({
          id: o.id,
          name: o.name,
          lat: Number(o.lat) || 0,
          lng: Number(o.lng) || 0,
          radiusMeters: Number(o.radiusMeters) || 250,
          enabled: o.enabled !== undefined ? o.enabled : true,
        });
      }
    }
  }

  const active = merged.filter((loc) => loc.enabled !== false && loc.lat !== 0 && loc.lng !== 0);

  if (branchFilter) {
    const lower = branchFilter.trim().toLowerCase();
    const matched = active.filter((loc) => {
      const n = loc.name.toLowerCase();
      if (lower.includes('gelato')) return loc.id === 'branch-dmg' || n.includes('gelato');
      if (lower.includes('delish mama')) return loc.id === 'branch-dm' || (n.includes('delish mama') && !n.includes('gelato'));
      if (lower.includes('valken')) return loc.id === 'branch-vk' || n.includes('valken');
      return loc.id.toLowerCase() === lower || n === lower;
    });
    if (matched.length > 0) return matched;
  }

  return active;
}

// Test user accounts that are allowed for remote QA / testing
export const TEST_STAFF_IDENTIFIERS = [
  'test-001',
  'test.staff',
  'test.staff@godwinhotels.com',
  'demo@godwinhotels.com',
  'samrat',
  'samratsamratsingh25@gmail.com',
  'ksareen@godwinhotels.com',
  'vsareen@godwinhotels.com',
];

export function isTestStaffAccount(identifier?: string | null): boolean {
  return false;
}

export function isExemptAccount(identifier?: string | null, role?: string | null): boolean {
  if (!identifier && !role) return false;
  const cleanId = (identifier || '').trim().toLowerCase();
  const cleanRole = (role || '').trim().toLowerCase();

  // ONLY Admin and Security Guard are exempt
  const isAdmin =
    cleanId === 'admin' ||
    cleanRole === 'admin' ||
    cleanRole === 'master admin' ||
    cleanRole.includes('admin');

  const isSecurity =
    cleanId === 'security' ||
    cleanId === 'guard' ||
    cleanId.startsWith('sec-') ||
    cleanRole.includes('security') ||
    cleanRole.includes('guard');

  return isAdmin || isSecurity;
}

// ===== Correct Haversine distance formula =====
export function getDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function isWithinAnyHotelFence(
  lat: number,
  lng: number,
  accuracy?: number,
  customRadius?: number,
  customLocations?: GeofenceLocation[],
  branchFilter?: string | null
): { allowed: boolean; distance: number; effectiveDistance: number; name: string; radius: number } {
  const defaultRadius = customRadius || ALLOWED_RADIUS_METERS;
  const locations = customLocations && customLocations.length > 0
    ? customLocations
    : getEffectiveOutletLocations(undefined, branchFilter);
  let minDist = Infinity;
  let minEffectiveDist = Infinity;
  let nearestName = '';
  let nearestRadius = defaultRadius;
  const acc = typeof accuracy === 'number' && accuracy > 0 ? Math.min(accuracy, 300) : 0;

  for (const loc of locations) {
    // Respect per-outlet radiusMeters (e.g. 250m for Delish Mama / Gelato / Valken) over global fallback
    const locRadius = loc.radiusMeters || customRadius || defaultRadius;
    const d = getDistanceMeters(lat, lng, loc.lat, loc.lng);
    const effectiveDist = Math.max(0, d - acc);
    if (effectiveDist < minEffectiveDist) {
      minDist = Math.round(d);
      minEffectiveDist = Math.round(effectiveDist);
      nearestName = loc.name;
      nearestRadius = locRadius;
    }
    if (effectiveDist <= locRadius) {
      return {
        allowed: true,
        distance: Math.round(d),
        effectiveDistance: Math.round(effectiveDist),
        name: loc.name,
        radius: locRadius,
      };
    }
  }

  return {
    allowed: false,
    distance: minDist,
    effectiveDistance: minEffectiveDist,
    name: nearestName,
    radius: nearestRadius,
  };
}

export interface StaffLocationSuccess {
  allowed: boolean;
  distance: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  nearestHotel?: string;
}

// ===== Robust location fetch supporting all properties, progressive GPS locking, and indoor tolerance =====
export function verifyStaffLocation(identifier?: string, role?: string, branch?: string): Promise<StaffLocationSuccess> {
  return new Promise((resolve, reject) => {
    // 1. If this is an Admin or Security Guard, bypass location requirement
    if (isExemptAccount(identifier, role)) {
      console.log('🛡️ Admin / Security Guard detected: Bypassing geofence.');
      resolve({
        allowed: true,
        distance: '0',
        latitude: HOTEL_LAT,
        longitude: HOTEL_LNG,
        accuracy: 5,
        nearestHotel: 'Hotel Grand Godwin (Authorized Exempt Mode)',
      });
      return;
    }

    let dynamicRadius = ALLOWED_RADIUS_METERS;
    let customOutlets: Partial<GeofenceLocation>[] | undefined = undefined;

    // 2. Check if geofencing is globally disabled or customized in ERP settings
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('GODWIN_GLOBAL_CONFIG') || sessionStorage.getItem('GODWIN_GLOBAL_CONFIG');
        if (cached) {
          const cfg = JSON.parse(cached);
          if (cfg?.geofence?.enabled === false) {
            console.log('🌐 Geofence disabled in ERP settings: Bypassing location check.');
            resolve({
              allowed: true,
              distance: '0',
              latitude: HOTEL_LAT,
              longitude: HOTEL_LNG,
              accuracy: 5,
              nearestHotel: 'Hotel Grand Godwin (Geofencing Disabled)',
            });
            return;
          }
          if (typeof cfg?.geofence?.radius === 'number' && cfg.geofence.radius > 0) {
            dynamicRadius = cfg.geofence.radius;
          }
          if (Array.isArray(cfg?.geofence?.outlets)) {
            customOutlets = cfg.geofence.outlets;
          }
        }
      } catch {}
    }

    const activeLocations = getEffectiveOutletLocations(customOutlets, branch);

    if (typeof window === 'undefined' || !navigator.geolocation) {
      reject('Geolocation not supported on this device');
      return;
    }

    let settled = false;
    let watchId: number | null = null;
    let timerId: any = null;
    let bestPosition: GeolocationPosition | null = null;

    const cleanup = () => {
      if (watchId !== null) {
        try { navigator.geolocation.clearWatch(watchId); } catch {}
        watchId = null;
      }
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    };

    const evaluatePosition = (position: GeolocationPosition, forceFinal = false) => {
      if (settled) return;
      const { latitude, longitude, accuracy } = position.coords;

      // Keep track of best reading (lowest accuracy value = highest precision)
      if (!bestPosition || accuracy < bestPosition.coords.accuracy) {
        bestPosition = position;
      }

      // Check distance to active outlet properties with realistic indoor tolerance
      const distances = activeLocations.map((loc) => {
        const rawDist = getDistanceMeters(latitude, longitude, loc.lat, loc.lng);
        const radiusToUse = loc.radiusMeters || dynamicRadius || ALLOWED_RADIUS_METERS;
        // Indoor tolerance: buffer up to radiusToUse for corridors/reception/basements/kitchens
        const effectiveDist = Math.max(0, rawDist - Math.min(accuracy || 0, radiusToUse));
        return {
          name: loc.name,
          rawDistance: rawDist,
          effectiveDistance: effectiveDist,
          radius: radiusToUse,
        };
      });

      // Pick closest property
      const closest = distances.reduce((prev, curr) =>
        curr.effectiveDistance < prev.effectiveDistance ? curr : prev
      );

      console.log(`📍 GPS Sample:`, {
        latitude,
        longitude,
        accuracy: `±${accuracy?.toFixed(1)}m`,
        closestHotel: closest.name,
        rawDistance: `${closest.rawDistance.toFixed(1)}m`,
        effectiveDistance: `${closest.effectiveDistance.toFixed(1)}m`,
        allowedRadius: `${closest.radius}m`,
        forceFinal,
      });

      // Early success: within hotel campus radius with indoor tolerance (accuracy <= 500m)
      if (closest.effectiveDistance <= closest.radius && accuracy <= 500) {
        settled = true;
        cleanup();
        resolve({
          allowed: true,
          distance: closest.rawDistance.toFixed(0),
          latitude,
          longitude,
          accuracy,
          nearestHotel: closest.name,
        });
        return;
      }

      // If not forced final and accuracy is still coarse (> 150m), allow watchPosition another sample to lock GPS
      if (!forceFinal && accuracy > 150) {
        return;
      }

      // Final evaluation
      if (forceFinal) {
        settled = true;
        cleanup();

        // If effective distance is within campus radius, approve even on desktop/laptop
        if (closest.effectiveDistance <= closest.radius) {
          resolve({
            allowed: true,
            distance: closest.rawDistance.toFixed(0),
            latitude,
            longitude,
            accuracy,
            nearestHotel: closest.name,
          });
          return;
        }

        const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
        const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

        // Desktop PCs using IP/Wi-Fi positioning outside campus
        if (!isMobile && closest.effectiveDistance > closest.radius) {
          reject(
            `Desktop Location (accuracy ±${accuracy.toFixed(0)}m). Desktop PCs use IP/Wi-Fi positioning (${closest.rawDistance.toFixed(0)}m away). For staff punches, please use your mobile phone with GPS turned ON, or punch via the Front Desk Security Kiosk.`
          );
          return;
        }

        // Android Approximate location detected (typically ~2000m)
        if (isAndroid && accuracy >= 1200) {
          reject(
            `Precise GPS is OFF (accuracy ±${accuracy.toFixed(0)}m). In Android Chrome, tap the 🎛️ icon next to the address bar -> Permissions -> Turn ON "Use precise location".`
          );
          return;
        }

        if (accuracy >= 1200) {
          reject(
            `Precise GPS is OFF (accuracy ±${accuracy.toFixed(0)}m). Please enable High Accuracy / Precise Location in your device settings.`
          );
          return;
        }

        // Weak signal (> 500m)
        if (accuracy > 500) {
          reject(
            `Location signal weak (accuracy ±${accuracy.toFixed(0)}m). Please move closer to a window or turn ON high-accuracy GPS and retry.`
          );
          return;
        }

        reject(
          `Access Denied: You are ${closest.rawDistance.toFixed(0)}m away from ${closest.name}. (Accuracy ±${accuracy.toFixed(0)}m, must be within ${closest.radius}m of hotel campus)`
        );
      }
    };

    const handleError = (error: GeolocationPositionError) => {
      if (settled) return;
      settled = true;
      cleanup();
      let msg = `Location error: ${error.message}`;
      if (error.code === 1) {
        const isIOS = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent);
        if (isIOS) {
          msg = 'Location Access Denied: In iPhone Safari, tap the 🎛️ or "aA" icon in the address bar -> Website Settings -> Location -> choose "Allow". If using Chrome, go to iPhone Settings -> Chrome -> Location -> "While Using the App".';
        } else {
          msg = 'Location Access Denied: In your browser, tap the 🔒 or 🎛️ icon next to the address bar -> Permissions -> Turn ON Location.';
        }
      } else if (error.code === 2) {
        msg =
          'Device GPS is OFF: Please turn ON GPS / Location in your phone settings to verify you are on hotel premises.';
      } else if (error.code === 3) {
        msg =
          'GPS Signal Timeout: Could not detect your location. Please move near a window or ensure device GPS is turned ON and retry.';
      }
      reject(msg);
    };

    // Use watchPosition for up to 5.5 seconds to acquire high-accuracy satellite fix
    try {
      watchId = navigator.geolocation.watchPosition(
        (pos) => evaluatePosition(pos, false),
        (err) => handleError(err),
        {
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 0,
        }
      );

      timerId = setTimeout(() => {
        if (!settled) {
          if (bestPosition) {
            evaluatePosition(bestPosition, true);
          } else {
            settled = true;
            cleanup();
            reject('GPS Signal Timeout: Unable to acquire GPS lock. Please turn ON GPS / Location and retry.');
          }
        }
      }, 5500);
    } catch {
      navigator.geolocation.getCurrentPosition(
        (pos) => evaluatePosition(pos, true),
        (err) => handleError(err),
        {
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 0,
        }
      );
    }
  });
}
