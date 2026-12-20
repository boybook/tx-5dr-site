import type { GlobeArc, GlobeRing } from './createGlobeScene';

/**
 * Demonstration traffic for the site's globe: no station, no callsign, only
 * places where amateur stations are common and FT8's 15 second rhythm. The
 * look of each flight follows the client's live map (logbookGlobe.ts
 * buildSignalFlightArc / buildSignalLandingRing).
 */

const SLOT_MS = 15_000;
const SLOT_BUDGET_MS = 12_000;
const SIGNALS_PER_SLOT = [10, 18] as const;
/** Share of signals that stay on their own continent. */
const LOCAL_SHARE = 0.55;

const SIGNAL_FLIGHT_COLOR = '125, 211, 252';
const SIGNAL_FLIGHT_ALPHA = 0.9;
const SIGNAL_FLIGHT_STREAK = 0.18;
const SIGNAL_FLIGHT_STROKE_SCALE = 0.8;
const SIGNAL_LANDING_RADIUS = 1.6;
const SIGNAL_LANDING_SPEED = 2.4;
const EARTH_RADIUS_KM = 6371;
const ARC_SURFACE_CLEARANCE = 0.008;
const LONG_ARC_LIFT_SOFTENING = 0.82;
const LONG_ARC_KM = 8000;

type Region = 'eu' | 'na' | 'as' | 'oc' | 'sa' | 'af';
interface Hotspot { lat: number; lng: number; weight: number; region: Region }

/** Rough centres of busy areas on the HF bands, weighted by how busy. */
const HOTSPOTS: Hotspot[] = [
  { lat: 51.5, lng: -0.1, weight: 5, region: 'eu' },
  { lat: 52.5, lng: 13.4, weight: 6, region: 'eu' },
  { lat: 48.1, lng: 11.6, weight: 4, region: 'eu' },
  { lat: 45.5, lng: 9.2, weight: 4, region: 'eu' },
  { lat: 40.4, lng: -3.7, weight: 3, region: 'eu' },
  { lat: 48.9, lng: 2.4, weight: 3, region: 'eu' },
  { lat: 52.2, lng: 21.0, weight: 3, region: 'eu' },
  { lat: 55.8, lng: 37.6, weight: 4, region: 'eu' },
  { lat: 59.3, lng: 18.1, weight: 2, region: 'eu' },
  { lat: 50.1, lng: 14.4, weight: 2, region: 'eu' },
  { lat: 41.9, lng: 12.5, weight: 2, region: 'eu' },
  { lat: 40.7, lng: -74.0, weight: 5, region: 'na' },
  { lat: 41.9, lng: -87.6, weight: 4, region: 'na' },
  { lat: 34.1, lng: -118.2, weight: 4, region: 'na' },
  { lat: 47.6, lng: -122.3, weight: 3, region: 'na' },
  { lat: 32.8, lng: -96.8, weight: 3, region: 'na' },
  { lat: 33.7, lng: -84.4, weight: 3, region: 'na' },
  { lat: 39.7, lng: -105.0, weight: 2, region: 'na' },
  { lat: 43.7, lng: -79.4, weight: 3, region: 'na' },
  { lat: 45.5, lng: -73.6, weight: 2, region: 'na' },
  { lat: 35.7, lng: 139.7, weight: 6, region: 'as' },
  { lat: 34.7, lng: 135.5, weight: 4, region: 'as' },
  { lat: 43.1, lng: 141.3, weight: 2, region: 'as' },
  { lat: 37.6, lng: 127.0, weight: 3, region: 'as' },
  { lat: 39.9, lng: 116.4, weight: 4, region: 'as' },
  { lat: 31.2, lng: 121.5, weight: 4, region: 'as' },
  { lat: 23.1, lng: 113.3, weight: 3, region: 'as' },
  { lat: 30.6, lng: 104.1, weight: 2, region: 'as' },
  { lat: 25.0, lng: 121.5, weight: 2, region: 'as' },
  { lat: 22.3, lng: 114.2, weight: 2, region: 'as' },
  { lat: 1.35, lng: 103.8, weight: 1, region: 'as' },
  { lat: 13.8, lng: 100.5, weight: 1, region: 'as' },
  { lat: 28.6, lng: 77.2, weight: 2, region: 'as' },
  { lat: -33.9, lng: 151.2, weight: 3, region: 'oc' },
  { lat: -37.8, lng: 145.0, weight: 3, region: 'oc' },
  { lat: -27.5, lng: 153.0, weight: 2, region: 'oc' },
  { lat: -31.9, lng: 115.9, weight: 1, region: 'oc' },
  { lat: -36.8, lng: 174.8, weight: 2, region: 'oc' },
  { lat: -23.5, lng: -46.6, weight: 3, region: 'sa' },
  { lat: -34.6, lng: -58.4, weight: 2, region: 'sa' },
  { lat: -33.4, lng: -70.7, weight: 1, region: 'sa' },
  { lat: 4.7, lng: -74.1, weight: 1, region: 'sa' },
  { lat: -26.2, lng: 28.0, weight: 2, region: 'af' },
  { lat: -33.9, lng: 18.4, weight: 1, region: 'af' },
  { lat: 30.0, lng: 31.2, weight: 1, region: 'af' },
  { lat: 33.6, lng: -7.6, weight: 1, region: 'af' },
];

const TOTAL_WEIGHT = HOTSPOTS.reduce((sum, spot) => sum + spot.weight, 0);

function pickHotspot(region?: Region): Hotspot {
  const pool = region ? HOTSPOTS.filter(spot => spot.region === region) : HOTSPOTS;
  const total = region ? pool.reduce((sum, spot) => sum + spot.weight, 0) : TOTAL_WEIGHT;
  let roll = Math.random() * total;
  for (const spot of pool) {
    roll -= spot.weight;
    if (roll <= 0) return spot;
  }
  return pool[pool.length - 1];
}

/** A station somewhere around a hotspot: a few hundred kilometres either way. */
function jitter(spot: Hotspot): { lat: number; lng: number } {
  return {
    lat: Math.max(-80, Math.min(80, spot.lat + (Math.random() - 0.5) * 6)),
    lng: spot.lng + (Math.random() - 0.5) * 8,
  };
}

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (value: number) => value * Math.PI / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function arcAltitude(km: number): number {
  const base = Math.min(0.35, 0.08 + km / 40000);
  const angle = km / EARTH_RADIUS_KM;
  const clear = Math.min(0.92, Math.max(0, (1 - Math.cos(angle / 2)) * LONG_ARC_LIFT_SOFTENING + ARC_SURFACE_CLEARANCE));
  return Number(Math.max(base, clear).toFixed(3));
}

interface Signal { id: string; from: { lat: number; lng: number }; to: { lat: number; lng: number } }

let nextId = 0;
function makeSignal(): Signal {
  const fromSpot = pickHotspot();
  const toSpot = Math.random() < LOCAL_SHARE ? pickHotspot(fromSpot.region) : pickHotspot();
  return { id: `s${nextId++}`, from: jitter(fromSpot), to: jitter(toSpot) };
}

function flightOf(signal: Signal): { arc: GlobeArc; ring: GlobeRing; durationMs: number; landsAtMs: number } {
  const km = distanceKm(signal.from, signal.to);
  const crossMs = Math.round(1300 + Math.min(1, km / 20000) * 1200);
  const color = `rgba(${SIGNAL_FLIGHT_COLOR}, ${SIGNAL_FLIGHT_ALPHA})`;
  return {
    arc: {
      startLat: signal.from.lat,
      startLng: signal.from.lng,
      endLat: signal.to.lat,
      endLng: signal.to.lng,
      color,
      altitude: arcAltitude(km),
      stroke: (km > LONG_ARC_KM ? 0.8 : 0.6) * SIGNAL_FLIGHT_STROKE_SCALE,
      dashLength: SIGNAL_FLIGHT_STREAK,
      dashGap: 1,
      dashInitialGap: 1,
      dashAnimateTime: crossMs,
    },
    ring: {
      id: signal.id,
      lat: signal.to.lat,
      lng: signal.to.lng,
      color: [color, `rgba(${SIGNAL_FLIGHT_COLOR}, ${(SIGNAL_FLIGHT_ALPHA * 0.4).toFixed(3)})`, `rgba(${SIGNAL_FLIGHT_COLOR}, 0)`],
      maxRadius: SIGNAL_LANDING_RADIUS,
      propagationSpeed: SIGNAL_LANDING_SPEED,
      repeatPeriod: 0,
    },
    durationMs: Math.round(crossMs * (1 + SIGNAL_FLIGHT_STREAK)),
    landsAtMs: crossMs,
  };
}

/**
 * Plays slot after slot of demonstration signals; calls `onChange` with the
 * arcs and rings to draw. Returns the stop function.
 */
export function playDemoSignals(onChange: (arcs: GlobeArc[], rings: GlobeRing[]) => void): () => void {
  const arcs = new Map<string, GlobeArc>();
  const rings = new Map<string, GlobeRing>();
  const timers = new Set<number>();
  const later = (ms: number, run: () => void) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      run();
    }, ms);
    timers.add(id);
  };
  const publish = () => onChange([...arcs.values()], [...rings.values()]);

  const playSlot = () => {
    const [min, max] = SIGNALS_PER_SLOT;
    const count = min + Math.floor(Math.random() * (max - min + 1));
    const gap = SLOT_BUDGET_MS / count;
    for (let index = 0; index < count; index += 1) {
      later(Math.round(index * gap + Math.random() * gap * 0.4), () => {
        const signal = makeSignal();
        const flight = flightOf(signal);
        arcs.set(signal.id, flight.arc);
        publish();
        later(flight.landsAtMs, () => {
          rings.set(signal.id, flight.ring);
          publish();
          later(Math.round((SIGNAL_LANDING_RADIUS / SIGNAL_LANDING_SPEED) * 1000), () => {
            rings.delete(signal.id);
            publish();
          });
        });
        later(flight.durationMs, () => {
          arcs.delete(signal.id);
          publish();
        });
      });
    }
  };

  // Slots start on the quarter minute, as on the air.
  const untilSlot = SLOT_MS - (Date.now() % SLOT_MS);
  playSlot();
  let interval = 0;
  later(untilSlot, () => {
    playSlot();
    interval = window.setInterval(playSlot, SLOT_MS);
  });

  return () => {
    timers.forEach(id => window.clearTimeout(id));
    timers.clear();
    window.clearInterval(interval);
  };
}
