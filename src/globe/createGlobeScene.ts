import Globe, { type GlobeInstance } from 'globe.gl';
import * as THREE from 'three';
import { feature } from 'topojson-client';
import landTopology from 'world-atlas/land-110m.json';
import { PixelRatioGovernor, getPixelRatioLevels } from './vendor/adaptivePixelRatio';
import { createGlobeHazeLayer } from './vendor/globeAtmosphere';
import { installGlobeDragFeel } from './vendor/globeDragFeel';
import {
  createGlobeMapProjection,
  createGlobeMapSceneSync,
  getFlatMapViewLimits,
  installGlobeMapPasses,
  needsSidePasses,
} from './vendor/globeMapProjection';
import { GLOBE_LAND_CAP_ALTITUDE, LAND_CAP_DEPTH_BIAS, applyGlobeLayerOrder, getCameraNear } from './vendor/globeShell';
import { createGlobeMarkerLayer } from './vendor/globeMarkerLayer';
import { createMaidenheadGridLayer } from './vendor/maidenheadGridLayer';
import { createSolarTerminatorLayer, getSubsolarPoint, latLngToGlobeDirection } from './vendor/solarTerminator';

/**
 * The site's copy of the TX-5DR globe scene (packages/web useGlobeScene and
 * useGlobeMapView), assembled without React on globe.gl itself. The layers are
 * the client's own modules, copied by scripts/sync-globe.mjs; only the wiring
 * lives here.
 */

const TERMINATOR_TICK_MS = 60_000;
const LAND_ORDER_PATCH_FRAMES = 180;
const TEXTURE_WAIT_FRAMES = 3600;
const MORPH_MS = 1200;
/** About four minutes a turn, as the client's presentation backdrop. */
const BACKDROP_ROTATE_SPEED = 0.25;

const LAND_TINT_RGB = [226, 232, 240] as const;
const LAND_TINT_LIFT = 0.15;

export interface GlobeSceneOptions {
  base: string;
  /** Turn slowly on its own. */
  rotate: boolean;
  /** Shift the globe in the canvas, in pixels (globe.gl's globeOffset). */
  offset?: [number, number];
  onReady?: () => void;
}

export interface GlobeArc {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  color: string;
  altitude: number;
  stroke: number;
  dashLength: number;
  dashGap: number;
  dashInitialGap: number;
  dashAnimateTime: number;
}

export interface GlobeRing {
  id: string;
  lat: number;
  lng: number;
  color: string[];
  maxRadius: number;
  propagationSpeed: number;
  repeatPeriod: number;
}

export interface GlobeScene {
  globe: GlobeInstance;
  resize(width: number, height: number): void;
  setOffset(offset: [number, number]): void;
  setFlights(arcs: GlobeArc[], rings: GlobeRing[]): void;
  setView(view: 'globe' | 'flat'): void;
  pointOfView(pov: { lat?: number; lng?: number; altitude?: number }, ms?: number): void;
  setActive(active: boolean): void;
  dispose(): void;
}

type LandFeature = { geometry: unknown };

function getLandPolygons(): LandFeature[] {
  const topology = landTopology as unknown as { objects: { land: unknown } };
  const land = feature(topology, topology.objects.land) as { type: string; features?: LandFeature[] };
  return land.type === 'FeatureCollection' ? land.features ?? [] : [land as unknown as LandFeature];
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

type ShellLayer = { mesh: object; altitude: number; setGlobeRadius?: (radius: number) => void };

export function createGlobeScene(container: HTMLElement, options: GlobeSceneOptions): GlobeScene {
  const url = (name: string) => `${options.base.replace(/\/$/, '')}/globe/${name}`;

  const projection = createGlobeMapProjection();
  const gridLayer = createMaidenheadGridLayer(projection);
  const terminatorLayer = createSolarTerminatorLayer(undefined, projection);
  const hazeLayer = createGlobeHazeLayer(projection);
  const markerLayer = createGlobeMarkerLayer(projection);

  const globeMaterial = new THREE.MeshPhongMaterial({
    color: new THREE.Color('#dbeafe'),
    emissive: new THREE.Color('#0f172a'),
    emissiveIntensity: 0.08,
    shininess: 7,
    specular: new THREE.Color('#475569'),
    bumpScale: 0.004,
  });
  const landCapMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: LAND_CAP_DEPTH_BIAS.factor,
    polygonOffsetUnits: LAND_CAP_DEPTH_BIAS.units,
  });
  const [r, g, b] = LAND_TINT_RGB;
  landCapMaterial.color.setRGB((r / 255) * LAND_TINT_LIFT, (g / 255) * LAND_TINT_LIFT, (b / 255) * LAND_TINT_LIFT, THREE.SRGBColorSpace);

  const globe = new Globe(container, {
    animateIn: true,
    waitForGlobeReady: true,
    rendererConfig: { antialias: true, alpha: true, powerPreference: 'high-performance' },
  });

  globe
    .backgroundColor('rgba(0,0,0,0)')
    .backgroundImageUrl(url('night-sky.png'))
    .globeImageUrl(url('earth-night.jpg'))
    .bumpImageUrl(url('earth-topology.png'))
    .globeMaterial(globeMaterial)
    .enablePointerInteraction(false)
    .showGraticules(false)
    .showAtmosphere(true)
    .atmosphereColor('#7dd3fc')
    .atmosphereAltitude(0.17)
    .polygonsData(getLandPolygons())
    .polygonGeoJsonGeometry((polygon: object) => (polygon as LandFeature).geometry as never)
    .polygonAltitude(GLOBE_LAND_CAP_ALTITUDE)
    .polygonCapMaterial(landCapMaterial)
    .polygonSideColor(() => 'rgba(51, 65, 85, 0.08)')
    .polygonStrokeColor(() => 'rgba(241, 245, 249, 0.2)')
    .customLayerData([gridLayer, terminatorLayer, hazeLayer, markerLayer])
    .customThreeObject((layer: object, radius: number) => {
      const shell = layer as ShellLayer;
      if (shell.setGlobeRadius) {
        shell.setGlobeRadius(radius);
      } else {
        (shell.mesh as { scale: { setScalar(value: number): void } }).scale.setScalar(radius * (1 + shell.altitude));
      }
      return shell.mesh as never;
    })
    .customThreeObjectUpdate(() => {})
    .arcStartLat('startLat')
    .arcStartLng('startLng')
    .arcEndLat('endLat')
    .arcEndLng('endLng')
    .arcColor('color')
    .arcAltitude('altitude')
    .arcStroke('stroke')
    .arcCurveResolution(48)
    .arcCircularResolution(6)
    .arcDashLength('dashLength')
    .arcDashGap('dashGap')
    .arcDashInitialGap('dashInitialGap')
    .arcDashAnimateTime('dashAnimateTime')
    .arcsTransitionDuration(0)
    .ringLat('lat')
    .ringLng('lng')
    .ringColor('color')
    .ringAltitude(0.01)
    .ringMaxRadius('maxRadius')
    .ringPropagationSpeed('propagationSpeed')
    .ringRepeatPeriod('repeatPeriod')
    .onGlobeReady(() => options.onReady?.());

  if (options.offset) globe.globeOffset(options.offset);

  const radius = globe.getGlobeRadius();
  projection.setRadius(radius);
  const camera = globe.camera() as unknown as { near: number; fov: number; aspect: number; position: { length(): number }; updateProjectionMatrix(): void };
  const controls = globe.controls() as unknown as {
    autoRotate: boolean;
    autoRotateSpeed: number;
    enableZoom: boolean;
    minPolarAngle: number;
    maxPolarAngle: number;
    maxDistance: number;
  };
  controls.autoRotate = options.rotate;
  controls.autoRotateSpeed = BACKDROP_ROTATE_SPEED;
  // A page scrolls with the wheel; the globe only turns and pans.
  controls.enableZoom = false;
  const controlDefaults = {
    minPolarAngle: controls.minPolarAngle,
    maxPolarAngle: controls.maxPolarAngle,
    maxDistance: controls.maxDistance,
  };

  const syncCameraNear = () => {
    const altitude = camera.position.length() / radius - 1;
    const near = getCameraNear(altitude * radius);
    if (Math.abs(camera.near - near) <= near * 0.05) return;
    camera.near = near;
    camera.updateProjectionMatrix();
  };

  // Globe and flat map: the client's projection passes and drag feel.
  let flat = false;
  const uninstallDragFeel = installGlobeDragFeel(globe.controls() as never, {
    getAltitude: () => camera.position.length() / radius - 1,
    getFov: () => camera.fov,
    isFlat: () => flat,
  });
  const scene = globe.scene() as unknown as { children: unknown[] };
  const findGlobeRoot = () => scene.children.find(child =>
    !!child && typeof (child as { getGlobeRadius?: unknown }).getGlobeRadius === 'function') as
    { traverse(callback: (node: never) => void): void } | undefined;
  let root = findGlobeRoot();
  const sceneSync = createGlobeMapSceneSync(projection);
  const uninstallPasses = installGlobeMapPasses({
    composer: globe.postProcessingComposer() as never,
    scene: scene as never,
    camera,
    projection,
    beforeFrame: () => {
      root ??= findGlobeRoot();
      if (root) sceneSync.sync(root as never);
      syncCameraNear();
      const limits = getFlatMapViewLimits(camera.position.length() / radius - 1, camera.fov, camera.aspect);
      if (flat && projection.morph >= 1) {
        const maxLatitude = (limits.maxCenterLatitude * Math.PI) / 180;
        controls.minPolarAngle = Math.PI / 2 - maxLatitude;
        controls.maxPolarAngle = Math.PI / 2 + maxLatitude;
        controls.maxDistance = radius * (1 + limits.maxAltitude);
      }
      return needsSidePasses(projection.morph, limits.halfWidth);
    },
  });

  // Land caps arrive a few frames late; order them before the night shade.
  let orderFrame = 0;
  let orderRemaining = LAND_ORDER_PATCH_FRAMES;
  let orderSettle = 30;
  const patchOrder = () => {
    if (applyGlobeLayerOrder(globe.scene() as never)) orderSettle -= 1;
    if (--orderRemaining > 0 && orderSettle > 0) orderFrame = requestAnimationFrame(patchOrder);
  };
  patchOrder();

  // City lights on the night side read the globe's own texture once loaded.
  let textureFrame = 0;
  let textureRemaining = TEXTURE_WAIT_FRAMES;
  const attachTexture = () => {
    const texture = (globeMaterial as { map?: unknown }).map;
    if (texture) {
      terminatorLayer.setEarthTexture(texture);
      return;
    }
    if (--textureRemaining > 0) textureFrame = requestAnimationFrame(attachTexture);
  };
  attachTexture();

  let disposed = false;
  let relief: { dispose(): void } | null = null;
  new THREE.TextureLoader().load(url('relief-4k.jpg'), (texture: {
    format: number; colorSpace: string; anisotropy: number; needsUpdate: boolean; dispose(): void;
  }) => {
    if (disposed) {
      texture.dispose();
      return;
    }
    texture.format = THREE.RedFormat;
    texture.colorSpace = THREE.NoColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    relief = texture;
    terminatorLayer.setReliefTexture(texture);
  });

  // Day and night from the visitor's own clock.
  terminatorLayer.setDaylightVisible(true);
  const tickSun = () => {
    const now = new Date();
    terminatorLayer.setTime(now);
    const sun = getSubsolarPoint(now);
    hazeLayer.setSunDirection(latLngToGlobeDirection(sun.lat, sun.lng));
  };
  tickSun();
  const sunTimer = window.setInterval(tickSun, TERMINATOR_TICK_MS);

  // Lower the resolution while frames are late.
  const naturalRatio = Math.min(2, window.devicePixelRatio || 1);
  const governor = new PixelRatioGovernor(getPixelRatioLevels(naturalRatio));
  const renderer = globe.renderer() as unknown as { setPixelRatio(ratio: number): void };
  let active = true;
  let governorFrame = 0;
  let last = performance.now();
  const measure = (now: number) => {
    const ratio = governor.frame(now - last, now);
    last = now;
    if (ratio !== null) {
      renderer.setPixelRatio(ratio);
      gridLayer.setPixelScale(ratio / naturalRatio);
    }
    governorFrame = requestAnimationFrame(measure);
  };
  const startGovernor = () => {
    last = performance.now();
    governorFrame = requestAnimationFrame(measure);
  };
  startGovernor();

  let morphFrame = 0;

  return {
    globe,
    resize(width, height) {
      globe.width(width).height(height);
    },
    setOffset(offset) {
      globe.globeOffset(offset);
    },
    setFlights(arcs, rings) {
      globe.arcsData(arcs).ringsData(rings);
    },
    setView(view) {
      flat = view === 'flat';
      if (flat) {
        controls.autoRotate = false;
      } else {
        Object.assign(controls, controlDefaults);
        controls.autoRotate = options.rotate;
      }
      if (flat) {
        const pov = globe.pointOfView();
        const altitude = Math.min(pov.altitude, getFlatMapViewLimits(pov.altitude, camera.fov, camera.aspect).maxAltitude);
        const maxLatitude = getFlatMapViewLimits(altitude, camera.fov, camera.aspect).maxCenterLatitude;
        const lat = Math.max(-maxLatitude, Math.min(maxLatitude, pov.lat));
        globe.pointOfView({ lat, lng: pov.lng, altitude }, MORPH_MS);
      }
      cancelAnimationFrame(morphFrame);
      const start = projection.morph;
      const target = flat ? 1 : 0;
      const duration = MORPH_MS * Math.abs(target - start);
      const startedAt = performance.now();
      const step = (now: number) => {
        const t = duration > 0 ? Math.min(1, (now - startedAt) / duration) : 1;
        projection.setMorph(start + (target - start) * easeInOutCubic(t));
        if (t < 1) morphFrame = requestAnimationFrame(step);
      };
      morphFrame = requestAnimationFrame(step);
    },
    pointOfView(pov, ms = 0) {
      globe.pointOfView(pov, ms);
    },
    setActive(next) {
      if (next === active) return;
      active = next;
      if (active) {
        globe.resumeAnimation();
        startGovernor();
      } else {
        globe.pauseAnimation();
        cancelAnimationFrame(governorFrame);
      }
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(orderFrame);
      cancelAnimationFrame(textureFrame);
      cancelAnimationFrame(governorFrame);
      cancelAnimationFrame(morphFrame);
      window.clearInterval(sunTimer);
      uninstallPasses();
      uninstallDragFeel();
      terminatorLayer.setReliefTexture(null);
      relief?.dispose();
      gridLayer.dispose();
      terminatorLayer.dispose();
      hazeLayer.dispose();
      markerLayer.dispose();
      globeMaterial.dispose();
      landCapMaterial.dispose();
      globe._destructor();
    },
  };
}
