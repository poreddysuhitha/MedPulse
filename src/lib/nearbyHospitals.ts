import type { NearbyHospital } from '../types/database';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export async function getCurrentCoordinates(): Promise<{
  latitude: number;
  longitude: number;
}> {
  if (!navigator.geolocation) {
    throw new Error('Geolocation is not supported by this browser.');
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      (err) => {
        reject(new Error(err.message || 'Location permission was denied.'));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  });
}

export async function reverseGeocode(lat: number, lon: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
    const data = (await res.json()) as { display_name?: string };
    return data.display_name || `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  } catch {
    return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  }
}

export async function fetchNearbyHospitals(lat: number, lon: number): Promise<NearbyHospital[]> {
  try {
    const query = `[out:json][timeout:6];(node["amenity"~"hospital|clinic"](around:6000,${lat},${lon});way["amenity"~"hospital|clinic"](around:6000,${lat},${lon}););out center 8;`;
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: query,
    });
    if (!res.ok) return [];

    const data = (await res.json()) as {
      elements?: Array<{
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }>;
    };

    const list: NearbyHospital[] = [];
    for (const el of data.elements ?? []) {
      const hLat = el.lat ?? el.center?.lat;
      const hLon = el.lon ?? el.center?.lon;
      const name = el.tags?.name;
      if (!hLat || !hLon || !name) continue;
      list.push({
        name,
        address:
          [el.tags?.['addr:street'], el.tags?.['addr:city']].filter(Boolean).join(', ') ||
          el.tags?.['amenity'] ||
          'Emergency Care Center',
        distanceKm: haversineKm(lat, lon, hLat, hLon),
        phone: el.tags?.phone || el.tags?.['contact:phone'],
        latitude: hLat,
        longitude: hLon,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${hLat},${hLon}`,
      });
    }

    return list.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999)).slice(0, 5);
  } catch {
    return [];
  }
}
