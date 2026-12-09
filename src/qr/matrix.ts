import QRCode from 'qrcode';

export type CellRole =
  | 'finder-core'
  | 'finder-ring'
  | 'finder-sep'
  | 'alignment'
  | 'timing'
  | 'data'
  | 'quiet';

export type FinderCorner = 'tl' | 'tr' | 'bl' | null;

export interface QRCell {
  index: number;
  gridX: number;
  gridY: number;
  qrX: number;
  qrY: number;
  /** World X position centered at 0 */
  x: number;
  /** World Z position centered at 0 */
  y: number;
  isDark: boolean;
  role: CellRole;
  finderCorner: FinderCorner;
  /** 0..6 local coords inside a 7x7 finder pattern, or -1 */
  finderLocalX: number;
  finderLocalY: number;
  darkNeighbors: number;
  runLength: number;
  distToFinder: number;
}

export interface QRBoardData {
  url: string;
  qrSize: number;
  quietZone: number;
  totalSize: number;
  cells: QRCell[];
  finderCenters: Array<{ corner: 'tl' | 'tr' | 'bl'; x: number; y: number }>;
}

const QUIET_ZONE = 4;

/**
 * Standard QR alignment pattern center coordinates by version (1..10+).
 */
const ALIGNMENT_TABLE: Record<number, number[]> = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
};

function getAlignmentCenters(qrSize: number): Array<[number, number]> {
  const version = Math.round((qrSize - 17) / 4);
  const coords = ALIGNMENT_TABLE[version] || [];
  const centers: Array<[number, number]> = [];
  for (const r of coords) {
    for (const c of coords) {
      // Skip alignment patterns that overlap the three 7x7 finder corners
      const overlapsTL = r < 8 && c < 8;
      const overlapsTR = r < 8 && c >= qrSize - 8;
      const overlapsBL = r >= qrSize - 8 && c < 8;
      if (!overlapsTL && !overlapsTR && !overlapsBL) {
        centers.push([c, r]);
      }
    }
  }
  return centers;
}

export function generateQRMatrix(rawInput: string): QRBoardData {
  const text = rawInput.trim().length > 0 ? rawInput.trim() : 'https://example.com';

  const qr = QRCode.create(text, {
    errorCorrectionLevel: 'M',
  });

  const qrSize = qr.modules.size;
  const totalSize = qrSize + QUIET_ZONE * 2;
  const half = (totalSize - 1) / 2;
  const alignmentCenters = getAlignmentCenters(qrSize);

  const isDarkAt = (qx: number, qy: number): boolean => {
    if (qx < 0 || qy < 0 || qx >= qrSize || qy >= qrSize) return false;
    return Boolean(qr.modules.get(qy, qx));
  };

  const cells: QRCell[] = [];
  let index = 0;

  for (let gy = 0; gy < totalSize; gy++) {
    for (let gx = 0; gx < totalSize; gx++) {
      const qx = gx - QUIET_ZONE;
      const qy = gy - QUIET_ZONE;
      const inside = qx >= 0 && qy >= 0 && qx < qrSize && qy < qrSize;
      const isDark = inside ? isDarkAt(qx, qy) : false;

      let role: CellRole = 'quiet';
      let finderCorner: FinderCorner = null;
      let finderLocalX = -1;
      let finderLocalY = -1;

      if (inside) {
        // Check 7x7 finder corners
        const inTL = qx < 7 && qy < 7;
        const inTR = qx >= qrSize - 7 && qy < 7;
        const inBL = qx < 7 && qy >= qrSize - 7;

        // Check 1-cell separator around finder corners
        const inTLsep = !inTL && qx < 8 && qy < 8;
        const inTRsep = !inTR && qx >= qrSize - 8 && qy < 8;
        const inBLsep = !inBL && qx < 8 && qy >= qrSize - 8;

        if (inTL || inTR || inBL) {
          if (inTL) {
            finderCorner = 'tl';
            finderLocalX = qx;
            finderLocalY = qy;
          } else if (inTR) {
            finderCorner = 'tr';
            finderLocalX = qx - (qrSize - 7);
            finderLocalY = qy;
          } else {
            finderCorner = 'bl';
            finderLocalX = qx;
            finderLocalY = qy - (qrSize - 7);
          }

          const isCore =
            finderLocalX >= 2 &&
            finderLocalX <= 4 &&
            finderLocalY >= 2 &&
            finderLocalY <= 4;
          const isOuterRing =
            finderLocalX === 0 ||
            finderLocalX === 6 ||
            finderLocalY === 0 ||
            finderLocalY === 6;

          role = isCore ? 'finder-core' : isOuterRing ? 'finder-ring' : 'finder-sep';
        } else if (inTLsep || inTRsep || inBLsep) {
          role = 'finder-sep';
        } else {
          // Check alignment patterns (5x5 around each alignment center)
          let isAlignment = false;
          for (const [ax, ay] of alignmentCenters) {
            if (Math.abs(qx - ax) <= 2 && Math.abs(qy - ay) <= 2) {
              isAlignment = true;
              break;
            }
          }

          if (isAlignment) {
            role = 'alignment';
          } else if (qx === 6 || qy === 6) {
            role = 'timing';
          } else {
            role = 'data';
          }
        }
      }

      // Compute orthogonal dark neighbors
      let darkNeighbors = 0;
      if (inside) {
        if (isDarkAt(qx - 1, qy)) darkNeighbors++;
        if (isDarkAt(qx + 1, qy)) darkNeighbors++;
        if (isDarkAt(qx, qy - 1)) darkNeighbors++;
        if (isDarkAt(qx, qy + 1)) darkNeighbors++;
      }

      // Compute contiguous dark run length (max of horizontal & vertical run)
      let runLength = 0;
      if (isDark) {
        let hRun = 1;
        for (let dx = 1; dx < 8 && isDarkAt(qx + dx, qy); dx++) hRun++;
        for (let dx = 1; dx < 8 && isDarkAt(qx - dx, qy); dx++) hRun++;

        let vRun = 1;
        for (let dy = 1; dy < 8 && isDarkAt(qx, qy + dy); dy++) vRun++;
        for (let dy = 1; dy < 8 && isDarkAt(qx, qy - dy); dy++) vRun++;

        runLength = Math.max(hRun, vRun);
      }

      // Chebyshev distance to nearest finder center
      const dTL = Math.max(Math.abs(qx - 3), Math.abs(qy - 3));
      const dTR = Math.max(Math.abs(qx - (qrSize - 4)), Math.abs(qy - 3));
      const dBL = Math.max(Math.abs(qx - 3), Math.abs(qy - (qrSize - 4)));
      const distToFinder = Math.min(dTL, dTR, dBL);

      cells.push({
        index,
        gridX: gx,
        gridY: gy,
        qrX: qx,
        qrY: qy,
        x: gx - half,
        y: gy - half,
        isDark,
        role,
        finderCorner,
        finderLocalX,
        finderLocalY,
        darkNeighbors,
        runLength,
        distToFinder,
      });

      index++;
    }
  }

  const finderCenters: Array<{ corner: 'tl' | 'tr' | 'bl'; x: number; y: number }> = [
    { corner: 'tl', x: QUIET_ZONE + 3 - half, y: QUIET_ZONE + 3 - half },
    { corner: 'tr', x: QUIET_ZONE + (qrSize - 4) - half, y: QUIET_ZONE + 3 - half },
    { corner: 'bl', x: QUIET_ZONE + 3 - half, y: QUIET_ZONE + (qrSize - 4) - half },
  ];

  return {
    url: text,
    qrSize,
    quietZone: QUIET_ZONE,
    totalSize,
    cells,
    finderCenters,
  };
}
