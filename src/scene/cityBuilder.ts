import * as THREE from 'three';
import { CityLayout, generateCityLayout } from '../qr/layout';
import { QRBoardData } from '../qr/matrix';
import { ThemePreset } from '../themes/presets';
import { createRoofMaterial, createWallMaterial, WallMaterialBundle } from './materials';
import { TiltPropsManager } from './props';

const _dummy = new THREE.Object3D();
const _roofDarkCol = new THREE.Color();
const _roofLightCol = new THREE.Color();
const _wallCol = new THREE.Color();

export class CityBuilder {
  public readonly group = new THREE.Group();

  private roofMesh: THREE.InstancedMesh | null = null;
  private wallMesh: THREE.InstancedMesh | null = null;

  private readonly roofGeometry: THREE.PlaneGeometry;
  private readonly baseWallGeometry: THREE.BoxGeometry;
  private readonly roofMaterial: THREE.MeshBasicMaterial;
  private readonly wallBundle: WallMaterialBundle;
  private readonly propsManager: TiltPropsManager;

  private board: QRBoardData | null = null;
  private currentTheme: ThemePreset;
  private currentHeights = new Float32Array(0);
  private targetHeights = new Float32Array(0);
  private heightAttr: THREE.InstancedBufferAttribute | null = null;
  private heightsSettled = false;

  constructor(initialTheme: ThemePreset) {
    this.currentTheme = initialTheme;

    // Flat horizontal roof quad lying on the y = 0 XZ plane
    this.roofGeometry = new THREE.PlaneGeometry(1, 1);
    this.roofGeometry.rotateX(-Math.PI * 0.5);

    // Unit box geometry for downward-extruded walls
    this.baseWallGeometry = new THREE.BoxGeometry(1, 1, 1);

    this.roofMaterial = createRoofMaterial();
    this.wallBundle = createWallMaterial(initialTheme);
    this.propsManager = new TiltPropsManager(initialTheme);

    this.group.add(this.propsManager.group);
  }

  /**
   * Rebuilds or transitions the QR board for a new URL, theme, or dice variant.
   */
  public setCityState(
    board: QRBoardData,
    theme: ThemePreset,
    variant: number,
    animateHeights = true,
    resetFromFlat = false,
  ): void {
    this.currentTheme = theme;
    const layout: CityLayout = generateCityLayout(board, theme, variant);
    const cellCount = board.cells.length;
    const sizeChanged = !this.board || this.board.cells.length !== cellCount;

    this.board = board;
    this.wallBundle.updateTheme(theme);

    if (sizeChanged || !this.roofMesh || !this.wallMesh) {
      this.rebuildInstancedMeshes(cellCount);
      this.currentHeights = new Float32Array(cellCount);
      this.targetHeights = new Float32Array(cellCount);
      for (let i = 0; i < cellCount; i++) {
        this.currentHeights[i] = animateHeights ? 0.05 : layout.heights[i];
        this.targetHeights[i] = layout.heights[i];
      }
    } else {
      for (let i = 0; i < cellCount; i++) {
        if (!animateHeights) {
          this.currentHeights[i] = layout.heights[i];
        } else if (resetFromFlat) {
          this.currentHeights[i] = 0.05;
        }
        this.targetHeights[i] = layout.heights[i];
      }
    }

    this.applyColorsAndStaticAttributes(board, theme, layout);
    this.propsManager.rebuild(board, theme, layout.props);
    this.heightsSettled = !animateHeights;
    this.updateColumnMatrices(0, !animateHeights);
  }

  private rebuildInstancedMeshes(cellCount: number): void {
    if (this.roofMesh) {
      this.group.remove(this.roofMesh);
      this.roofMesh.dispose();
      this.roofMesh = null;
    }
    if (this.wallMesh) {
      this.group.remove(this.wallMesh);
      this.wallMesh.geometry.dispose();
      this.wallMesh.dispose();
      this.wallMesh = null;
    }

    this.roofMesh = new THREE.InstancedMesh(this.roofGeometry, this.roofMaterial, cellCount);
    this.roofMesh.frustumCulled = false;
    this.roofMesh.renderOrder = 2;

    const wallGeo = this.baseWallGeometry.clone();
    this.heightAttr = new THREE.InstancedBufferAttribute(new Float32Array(cellCount), 1);
    const seedAttr = new THREE.InstancedBufferAttribute(new Float32Array(cellCount), 1);
    const isDarkAttr = new THREE.InstancedBufferAttribute(new Float32Array(cellCount), 1);

    wallGeo.setAttribute('aCellHeight', this.heightAttr);
    wallGeo.setAttribute('aStyleSeed', seedAttr);
    wallGeo.setAttribute('aIsDark', isDarkAttr);

    this.wallMesh = new THREE.InstancedMesh(wallGeo, this.wallBundle.material, cellCount);
    this.wallMesh.frustumCulled = false;
    this.wallMesh.renderOrder = 1;

    this.group.add(this.roofMesh);
    this.group.add(this.wallMesh);
  }

  private applyColorsAndStaticAttributes(
    board: QRBoardData,
    theme: ThemePreset,
    layout: CityLayout,
  ): void {
    if (!this.roofMesh || !this.wallMesh) return;

    _roofDarkCol.set(theme.roofDark);
    _roofLightCol.set(theme.roofLight);

    const wallGeo = this.wallMesh.geometry;
    const seedAttr = wallGeo.getAttribute('aStyleSeed') as THREE.InstancedBufferAttribute;
    const isDarkAttr = wallGeo.getAttribute('aIsDark') as THREE.InstancedBufferAttribute;

    const cells = board.cells;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];

      // Core Invariant: Roof is flat, unlit, locked at (c.x, 0, c.y), colored ONLY by roofDark / roofLight
      _dummy.position.set(c.x, 0, c.y);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.roofMesh.setMatrixAt(i, _dummy.matrix);
      this.roofMesh.setColorAt(i, c.isDark ? _roofDarkCol : _roofLightCol);

      // Wall color & per-instance shader attributes
      _wallCol.setRGB(
        layout.wallColors[i * 3],
        layout.wallColors[i * 3 + 1],
        layout.wallColors[i * 3 + 2],
      );
      this.wallMesh.setColorAt(i, _wallCol);

      seedAttr.setX(i, layout.styleSeeds[i]);
      isDarkAttr.setX(i, c.isDark ? 1.0 : 0.0);
    }

    this.roofMesh.instanceMatrix.needsUpdate = true;
    if (this.roofMesh.instanceColor) this.roofMesh.instanceColor.needsUpdate = true;
    if (this.wallMesh.instanceColor) this.wallMesh.instanceColor.needsUpdate = true;
    seedAttr.needsUpdate = true;
    isDarkAttr.needsUpdate = true;
  }

  /**
   * Advances height lerping (~350ms settle) and updates tilt-gated shaders & props.
   * Returns true if height animations are still active.
   */
  public update(dt: number, tilt: number, elapsedTime: number): boolean {
    this.wallBundle.updateTilt(tilt, elapsedTime);
    this.propsManager.updateTilt(tilt, elapsedTime);

    if (!this.heightsSettled) {
      this.updateColumnMatrices(dt, false);
    }

    return !this.heightsSettled;
  }

  private updateColumnMatrices(dt: number, forceAll: boolean): void {
    if (!this.board || !this.wallMesh || !this.heightAttr) return;

    const cells = this.board.cells;
    const h = this.currentHeights;
    const targetH = this.targetHeights;
    const lerpFactor = forceAll ? 1 : Math.min(1, dt * 12);

    let maxDelta = 0;

    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const delta = targetH[i] - h[i];
      const absDelta = Math.abs(delta);

      if (absDelta > maxDelta) {
        maxDelta = absDelta;
      }

      if (absDelta > 0.0005 || forceAll) {
        h[i] += delta * lerpFactor;
      } else {
        h[i] = targetH[i];
      }

      const colHeight = Math.max(0.05, h[i]);

      // Column: hangs downward below the y = 0 roof plane
      // 0.98 width keeps side faces from z-fighting with neighboring roofs while leaving zero visible gap from overhead
      _dummy.position.set(c.x, -colHeight * 0.5 - 0.002, c.y);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(0.98, colHeight, 0.98);
      _dummy.updateMatrix();
      this.wallMesh.setMatrixAt(i, _dummy.matrix);
      this.heightAttr.setX(i, colHeight);
    }

    this.wallMesh.instanceMatrix.needsUpdate = true;
    this.heightAttr.needsUpdate = true;

    // Stop updating instance matrices once deltas drop below 0.001
    if (!forceAll && maxDelta < 0.001) {
      this.heightsSettled = true;
    }
  }

  public dispose(): void {
    if (this.roofMesh) this.roofMesh.dispose();
    if (this.wallMesh) {
      this.wallMesh.geometry.dispose();
      this.wallMesh.dispose();
    }
    this.roofGeometry.dispose();
    this.baseWallGeometry.dispose();
    this.roofMaterial.dispose();
    this.wallBundle.material.dispose();
    this.propsManager.dispose();
  }
}
