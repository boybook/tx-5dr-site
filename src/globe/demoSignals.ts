import type { GlobeArc, GlobeRing } from './createGlobeScene';
import type { GlobeMarker } from './vendor/globeMarkerLayer';

/**
 * Demonstration traffic for the site's globe. The stations are made up: two
 * per city, a real prefix of the city's country and a random suffix, as in the
 * presentation's warm-up band (tx-5dr-presentation scripts/gen-warmup-band.mjs).
 * Every 15 seconds a slot of them is heard. Each one is drawn as the client's
 * live map draws a heard station (RecentQSOGlobeCard getLiveMarkerStyle, tiers
 * from utils/liveDecodes.ts): a needed station calling CQ gets a coloured
 * diamond and its callsign. A station answering another flies a signal to it
 * (logbookGlobe.ts buildSignalFlightArc / buildSignalLandingRing).
 */

const SLOT_MS = 15_000;
/** The decodes of a slot arrive just after it ends. */
const DECODE_DELAY_MS = 700;
const FLIGHT_BUDGET_MS = 12_000;
const HEARD_PER_SLOT = [44, 60] as const;
const MAX_FLIGHTS_PER_SLOT = 18;
/** Share of heard stations calling CQ; the rest answer someone. */
const CQ_SHARE = 0.45;
/** Share of stations the visitor's log would still need (new call, prefix or grid). */
const NEEDED_SHARE = 0.35;
/** Share of answers that go to a station on the same side of the world. */
const LOCAL_SHARE = 0.55;
const LOCAL_KM = 2500;
/** Two FT8 cycles of receive slots stay on the map. */
const LIVE_DECODE_SLOTS = 4;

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

/** The client's default highlight colours (displayNotificationSettings.ts) and neutral glyph. */
const HIGHLIGHT_COLORS = [
  { color: '#fbbf24', weight: 5 }, // new callsign
  { color: '#22d3ee', weight: 3 }, // new prefix
  { color: '#a855f7', weight: 2 }, // new grid
];
const LIVE_NEUTRAL_COLOR = '#e2e8f0';

// ── cities: [call prefix with district, lat, lng], from the presentation ────
const CITIES: Array<[string, number, number]> = [
  // Pacific
  ['KH6', 21.3, -157.9], ['KH6', 19.7, -155.1], ['KL7', 61.2, -149.9], ['KL7', 64.8, -147.7], ['FO5', -17.5, -149.6],
  ['E51', -21.2, -159.8], ['KH8', -14.3, -170.7], ['A35', -21.1, -175.2], ['3D2', -18.1, 178.4], ['ZL1', -36.8, 174.8],
  ['ZL2', -41.3, 174.8], ['ZL3', -43.5, 172.6], ['T30', 1.45, 173.0], ['V73', 7.1, 171.4], ['YJ0', -17.7, 168.3],
  ['FK8', -22.3, 166.5], ['H44', -9.4, 160.0], ['KH2', 13.4, 144.8], ['P29', -9.4, 147.2],
  // North America
  ['K7', 47.6, -122.3], ['W6', 37.8, -122.4], ['K6', 34.0, -118.2], ['W7', 33.4, -112.1], ['K7', 40.8, -111.9],
  ['W0', 39.7, -105.0], ['VE7', 49.3, -123.1], ['VE6', 51.0, -114.1], ['XE2', 25.7, -100.3], ['XE1', 19.4, -99.1],
  ['W5', 32.8, -96.8], ['W5', 29.8, -95.4], ['W9', 41.9, -87.6], ['W4', 33.7, -84.4], ['W8', 42.3, -83.0],
  ['W4', 25.8, -80.2], ['W2', 40.7, -74.0], ['W1', 42.4, -71.1], ['VE3', 43.7, -79.4], ['VE2', 45.5, -73.6],
  ['VE1', 44.6, -63.6], ['VO1', 47.6, -52.7], ['VP9', 32.3, -64.8],
  // Central and South America
  ['TI2', 9.9, -84.1], ['HP1', 9.0, -79.5], ['HK3', 4.7, -74.1], ['YV5', 10.5, -66.9], ['KP4', 18.5, -66.1],
  ['HI8', 18.5, -69.9], ['CO2', 23.1, -82.4], ['HC1', -0.2, -78.5], ['OA4', -12.0, -77.0], ['CE3', -33.4, -70.7],
  ['LU1', -34.6, -58.4], ['CX1', -34.9, -56.2], ['PY2', -23.5, -46.6], ['PY1', -22.9, -43.2], ['PY7', -8.1, -34.9],
  ['ZP5', -25.3, -57.6], ['CP1', -16.5, -68.1],
  // Atlantic
  ['TF3', 64.1, -21.9], ['CU3', 37.7, -25.7], ['EA8', 28.1, -15.4], ['D44', 14.9, -23.5], ['OX3', 64.2, -51.7],
  // Europe
  ['G4', 51.5, -0.1], ['GM4', 55.95, -3.2], ['EI2', 53.3, -6.3], ['F5', 48.9, 2.35], ['EA4', 40.4, -3.7],
  ['CT1', 38.7, -9.1], ['I2', 45.5, 9.2], ['DL1', 52.5, 13.4], ['DL5', 48.1, 11.6], ['PA3', 52.4, 4.9],
  ['ON4', 50.85, 4.35], ['OE1', 48.2, 16.4], ['SP5', 52.2, 21.0], ['OK1', 50.1, 14.4], ['HA5', 47.5, 19.0],
  ['SM5', 59.3, 18.1], ['LA1', 59.9, 10.75], ['OH2', 60.2, 24.9], ['YO3', 44.4, 26.1], ['SV1', 38.0, 23.7],
  ['TA1', 41.0, 29.0], ['UR5', 50.45, 30.5], ['RA3', 55.8, 37.6], ['UA1', 59.9, 30.3],
  // Africa and the Middle East
  ['CN8', 33.6, -7.6], ['6W1', 14.7, -17.4], ['5N7', 6.5, 3.4], ['9G1', 5.6, -0.2], ['SU1', 30.0, 31.2],
  ['5Z4', -1.3, 36.8], ['ZS6', -26.2, 28.0], ['ZS1', -33.9, 18.4], ['V51', -22.6, 17.1], ['9J2', -15.4, 28.3],
  ['ET3', 9.0, 38.7], ['4X1', 32.1, 34.8], ['A61', 25.2, 55.3], ['HZ1', 24.7, 46.7], ['EP2', 35.7, 51.4],
  // Indian Ocean and South Asia
  ['3B8', -20.2, 57.5], ['FR5', -21.1, 55.5], ['S79', -4.6, 55.45], ['8Q7', 4.2, 73.5], ['AP2', 33.7, 73.0],
  ['VU2', 19.1, 72.9], ['VU2', 13.0, 77.6], ['VU2', 28.6, 77.2], ['4S7', 6.9, 79.9], ['S21', 23.8, 90.4],
  ['9N1', 27.7, 85.3], ['UN7', 43.2, 76.9],
  // Russia
  ['UA9', 55.0, 82.9], ['UA9', 55.0, 73.4], ['UA9', 56.8, 60.6], ['UA0', 52.3, 104.3], ['UA0', 43.1, 131.9],
  ['UA0', 48.5, 135.1], ['UA0', 62.0, 129.7], ['UA0', 59.6, 150.8], ['UA0', 53.0, 158.65],
  // East and South-East Asia, Oceania
  ['HS0', 13.75, 100.5], ['9M2', 3.1, 101.7], ['9V1', 1.35, 103.8], ['XV2', 21.0, 105.85], ['YB0', -6.2, 106.85],
  ['YB9', -8.65, 115.2], ['DU1', 14.6, 121.0], ['BV2', 25.0, 121.5], ['BG1', 39.9, 116.4], ['BG4', 31.2, 121.5],
  ['BG7', 23.1, 113.3], ['BG8', 30.7, 104.1], ['BG9', 36.0, 103.8], ['BG0', 43.8, 87.6], ['BG2', 45.8, 126.6],
  ['VR2', 22.3, 114.2], ['HL1', 37.6, 127.0], ['HL5', 35.2, 129.0], ['JA1', 35.7, 139.7], ['JA3', 34.7, 135.5],
  ['JA8', 43.1, 141.35], ['JA6', 33.6, 130.4], ['JR6', 26.2, 127.7], ['JT1', 47.9, 106.9], ['VK4', -27.5, 153.0],
  ['VK2', -33.9, 151.2], ['VK3', -37.8, 145.0], ['VK6', -32.0, 115.9], ['VK5', -34.9, 138.6], ['VK8', -12.5, 130.8],
  ['VK4', -16.9, 145.8],
];

interface Station {
  callsign: string;
  lat: number;
  lng: number;
  /** Highlight colour when the visitor would still need this station. */
  needed: string | null;
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

function pickHighlight(): string {
  const total = HIGHLIGHT_COLORS.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * total;
  for (const item of HIGHLIGHT_COLORS) {
    roll -= item.weight;
    if (roll <= 0) return item.color;
  }
  return HIGHLIGHT_COLORS[0].color;
}

function makeStations(): Station[] {
  const used = new Set<string>();
  const stations: Station[] = [];
  for (const [prefix, lat, lng] of CITIES) {
    for (let k = 0; k < 2; k += 1) {
      let callsign: string;
      do {
        const length = Math.random() < 0.6 ? 3 : 2;
        callsign = prefix + Array.from({ length }, () => pick([...LETTERS])).join('');
      } while (used.has(callsign));
      used.add(callsign);
      stations.push({
        callsign,
        lat: Math.max(-80, Math.min(80, lat + (Math.random() - 0.5) * 1.6)),
        lng: lng + (Math.random() - 0.5) * 2,
        needed: Math.random() < NEEDED_SHARE ? pickHighlight() : null,
      });
    }
  }
  return stations;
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
      dashTailFade: true,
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

interface Decode { station: Station; isCq: boolean; to: Station | null }

interface Heard {
  station: Station;
  slot: number;
  isCq: boolean;
  flashAt?: number;
  popAt?: number;
}

/** `utils/liveDecodes.ts` getLiveStationOpacity. */
function ageOpacity(ageSlots: number): number {
  if (ageSlots <= 1) return 1;
  if (ageSlots === 2) return 0.6;
  return 0.35;
}

/** The client's tiers and glyphs for a heard station. */
function markerOf(heard: Heard, ageSlots: number): GlobeMarker {
  const { station, isCq } = heard;
  const age = ageOpacity(ageSlots);
  const fresh = ageSlots <= 1;
  const base = { id: `live:${station.callsign}`, lat: station.lat, lng: station.lng, hollow: false, flashAt: heard.flashAt, data: null };
  if (station.needed && isCq && fresh) {
    return { ...base, shape: 'diamond', size: 13, color: station.needed, opacity: age, priority: 8, popAt: heard.popAt, label: station.callsign };
  }
  if (station.needed) {
    return { ...base, shape: isCq ? 'diamond' : 'dot', size: 8, color: station.needed, opacity: 0.9 * age, priority: 6 };
  }
  if (isCq) {
    return { ...base, shape: 'diamond', size: 9, color: LIVE_NEUTRAL_COLOR, opacity: 0.55 * age, priority: 4 };
  }
  return { ...base, shape: 'dot', size: 4, color: LIVE_NEUTRAL_COLOR, opacity: 0.4 * age, priority: 1 };
}

export interface DemoFrame {
  arcs: GlobeArc[];
  rings: GlobeRing[];
  markers: GlobeMarker[];
}

/**
 * Plays slot after slot of the demonstration band; calls `onChange` with the
 * arcs, rings and station markers to draw. Returns the stop function.
 */
export function playDemoSignals(onChange: (frame: DemoFrame) => void): () => void {
  const stations = makeStations();
  const near = new Map(stations.map(station => [
    station,
    stations.filter(other => other !== station && distanceKm(station, other) < LOCAL_KM),
  ]));
  const heard = new Map<string, Heard>();
  const arcs = new Map<string, GlobeArc>();
  const rings = new Map<string, GlobeRing>();
  let markers: GlobeMarker[] = [];
  const timers = new Set<number>();
  const later = (ms: number, run: () => void) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      run();
    }, ms);
    timers.add(id);
  };
  const publish = () => onChange({ arcs: [...arcs.values()], rings: [...rings.values()], markers });

  const decodeSlot = (): Decode[] => {
    const [min, max] = HEARD_PER_SLOT;
    const count = min + Math.floor(Math.random() * (max - min + 1));
    const chosen = new Set<Station>();
    while (chosen.size < count) chosen.add(pick(stations));
    return [...chosen].map((station) => {
      if (Math.random() < CQ_SHARE) return { station, isCq: true, to: null };
      const local = near.get(station) ?? [];
      const to = local.length > 0 && Math.random() < LOCAL_SHARE ? pick(local) : pick(stations.filter(other => other !== station));
      return { station, isCq: false, to };
    });
  };

  /** The decodes of `slot` arrive; `live` flashes them and flies their signals. */
  const receive = (slot: number, live: boolean) => {
    const now = performance.now();
    const decodes = decodeSlot();
    for (const decode of decodes) {
      const previous = heard.get(decode.station.callsign);
      const wasActionable = !!previous && !!decode.station.needed && previous.isCq && slot - previous.slot <= 2;
      const actionable = !!decode.station.needed && decode.isCq;
      heard.set(decode.station.callsign, {
        station: decode.station,
        slot,
        isCq: decode.isCq,
        flashAt: live ? now : undefined,
        popAt: actionable ? (wasActionable ? previous?.popAt : live ? now : undefined) : undefined,
      });
    }
    for (const [callsign, entry] of heard) {
      if (slot - entry.slot >= LIVE_DECODE_SLOTS) heard.delete(callsign);
    }
    markers = [...heard.values()].map(entry => markerOf(entry, slot - entry.slot));
    publish();
    if (!live) return;

    const answers = decodes.filter(decode => decode.to).slice(0, MAX_FLIGHTS_PER_SLOT);
    const gap = FLIGHT_BUDGET_MS / Math.max(1, answers.length);
    answers.forEach((decode, index) => {
      later(Math.round(index * gap + Math.random() * gap * 0.4), () => {
        const signal: Signal = { id: `${slot}:${decode.station.callsign}`, from: decode.station, to: decode.to! };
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
    });
  };

  // Slots start on the quarter minute, as on the air. The map opens with the
  // last few slots already heard, then the one that just ended arrives live.
  const currentSlot = () => Math.floor(Date.now() / SLOT_MS);
  const opening = currentSlot();
  for (let slot = opening - LIVE_DECODE_SLOTS; slot < opening - 1; slot += 1) receive(slot, false);
  receive(opening - 1, true);
  let interval = 0;
  later(SLOT_MS - (Date.now() % SLOT_MS) + DECODE_DELAY_MS, () => {
    receive(currentSlot() - 1, true);
    interval = window.setInterval(() => receive(currentSlot() - 1, true), SLOT_MS);
  });

  return () => {
    timers.forEach(id => window.clearTimeout(id));
    timers.clear();
    window.clearInterval(interval);
  };
}
