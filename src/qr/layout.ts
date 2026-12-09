import { QRBoardData, QRCell } from './matrix';
import { ThemePreset } from '../themes/presets';

export type PropKind =
  | 'primary'   // cypress tree, floating coin, rooftop AC, power pole, vent stack, fern, cutout bird, capacitor
  | 'secondary' // tiny bridge, tiny cloud, light trail, drifting petal, walkway, mushroom, paper tab, tiny LED
  | 'landmark'; // special finder corner accent

export interface PropSlot {
  cellIndex: number;
  x: number;
  y: number;
  kind: PropKind;
  rotation: number;
  scaleVariation: number;
  phase: number;
}

export interface CityLayout {
  heights: Float32Array;
  wallColors: Float32Array;
  styleSeeds: Float32Array;
  props: PropSlot[];
}

/**
 * Deterministic 32-bit FNV-1a string hash.
 */
export function hashString(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Deterministic PRNG in [0, 1) from integer seed & cell coordinates.
 */
export function cellRandom(baseSeed: number, gx: number, gy: number, salt = 0): number {
  let n = baseSeed ^ Math.imul(gx + 17, 374761393) ^ Math.imul(gy + 31, 668265263) ^ Math.imul(salt + 7, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function hexToRgbNormalized(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [
    ((num >> 16) & 255) / 255,
    ((num >> 8) & 255) / 255,
    (num & 255) / 255,
  ];
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function generateCityLayout(
  board: QRBoardData,
  theme: ThemePreset,
  variant: number,
): CityLayout {
  const seed = hashString(`${board.url}::${theme.id}::${variant}`);
  const count = board.cells.length;

  const heights = new Float32Array(count);
  const wallColors = new Float32Array(count * 3);
  const styleSeeds = new Float32Array(count);
  const props: PropSlot[] = [];

  const cDark1 = hexToRgbNormalized(theme.wallDarkPrimary);
  const cDark2 = hexToRgbNormalized(theme.wallDarkSecondary);
  const cLight = hexToRgbNormalized(theme.wallLight);
  const cAccent = hexToRgbNormalized(theme.accentPrimary);

  const [minDarkH, maxDarkH] = theme.darkHeightRange;
  const [minLightH, maxLightH] = theme.lightHeightRange;

  for (let i = 0; i < count; i++) {
    const cell: QRCell = board.cells[i];
    const r0 = cellRandom(seed, cell.gridX, cell.gridY, 1);
    const r1 = cellRandom(seed, cell.gridX, cell.gridY, 2);
    const r2 = cellRandom(seed, cell.gridX, cell.gridY, 3);

    styleSeeds[i] = r0;

    let h = theme.quietHeight;
    let rgb: [number, number, number] = cLight;

    if (cell.role === 'quiet') {
      // Quiet zone perimeter frame with subtle stepped edge
      const edgeDist = Math.min(
        cell.gridX,
        cell.gridY,
        board.totalSize - 1 - cell.gridX,
        board.totalSize - 1 - cell.gridY,
      );
      h = theme.quietHeight + edgeDist * 0.06;
      rgb = mixRgb(cLight, cDark1, 0.08);
    } else if (cell.role === 'finder-core') {
      // Center 3x3 of finder landmark: monumental keep / broadcast spire / ziggurat core
      const isExactCenter = cell.finderLocalX === 3 && cell.finderLocalY === 3;
      h = maxDarkH * (isExactCenter ? 1.38 : 1.15);
      rgb = isExactCenter ? mixRgb(cDark1, cAccent, 0.35) : cDark1;
    } else if (cell.role === 'finder-ring') {
      // Outer 7x7 ring of finder landmark: fortified bastion wall
      const isCornerPost =
        (cell.finderLocalX === 0 || cell.finderLocalX === 6) &&
        (cell.finderLocalY === 0 || cell.finderLocalY === 6);
      h = maxDarkH * (isCornerPost ? 0.92 : 0.76);
      rgb = mixRgb(cDark1, cDark2, isCornerPost ? 0.2 : 0.65);
    } else if (cell.role === 'finder-sep') {
      // Moat / courtyard around finder keep
      h = minLightH * 0.85;
      rgb = cLight;
    } else if (cell.role === 'alignment') {
      if (cell.isDark) {
        h = minDarkH + (maxDarkH - minDarkH) * 0.78;
        rgb = mixRgb(cDark1, cAccent, 0.22);
      } else {
        h = minLightH;
        rgb = cLight;
      }
    } else if (cell.role === 'timing') {
      // Rhythmic viaduct / avenue along row 6 and col 6
      if (cell.isDark) {
        h = minDarkH + (maxDarkH - minDarkH) * 0.42;
        rgb = mixRgb(cDark1, cDark2, 0.5);
      } else {
        h = minLightH * 1.1;
        rgb = cLight;
      }
    } else {
      // Data cells: driven by cell role, dark neighbors, runLength, and distance to finder corners
      if (cell.isDark) {
        const finderBoost = Math.max(0, 1 - cell.distToFinder / (board.qrSize * 0.65)) * 0.25;
        const neighborFactor = cell.darkNeighbors / 4;
        const terraceStep = Math.min(1, cell.runLength / 6) * 0.28;
        const t = Math.min(1, r0 * 0.55 + neighborFactor * 0.25 + terraceStep + finderBoost);
        h = minDarkH + (maxDarkH - minDarkH) * t;
        rgb = mixRgb(cDark1, cDark2, r1);
      } else {
        // Low plazas in open light areas
        const enclosure = cell.darkNeighbors / 4;
        h = minLightH + (maxLightH - minLightH) * (0.25 + enclosure * 0.5 + r0 * 0.25);
        rgb = mixRgb(cLight, cDark2, 0.06 * r1);
      }
    }

    // Optional quantization for stepped voxel/cardstock/slab themes
    if (theme.quantizeStep > 0) {
      h = Math.max(
        theme.quantizeStep * 0.5,
        Math.round(h / theme.quantizeStep) * theme.quantizeStep,
      );
    }

    heights[i] = h;
    wallColors[i * 3] = rgb[0];
    wallColors[i * 3 + 1] = rgb[1];
    wallColors[i * 3 + 2] = rgb[2];

    // Assign deterministic tilt-only props inside the QR bounds (never in quiet zone)
    if (cell.role === 'data' || cell.role === 'timing') {
      if (cell.isDark && r2 < theme.propDensity * 0.45) {
        props.push({
          cellIndex: i,
          x: cell.x,
          y: cell.y,
          kind: r1 > 0.45 ? 'primary' : 'secondary',
          rotation: Math.floor(r0 * 4) * (Math.PI * 0.5),
          scaleVariation: 0.85 + r1 * 0.3,
          phase: r0 * Math.PI * 2,
        });
      } else if (!cell.isDark && cell.darkNeighbors >= 2 && r2 < theme.propDensity * 0.32) {
        props.push({
          cellIndex: i,
          x: cell.x,
          y: cell.y,
          kind: r1 > 0.5 ? 'secondary' : 'primary',
          rotation: Math.floor(r0 * 4) * (Math.PI * 0.5),
          scaleVariation: 0.85 + r0 * 0.3,
          phase: r1 * Math.PI * 2,
        });
      }
    }
  }

  return {
    heights,
    wallColors,
    styleSeeds,
    props,
  };
}
