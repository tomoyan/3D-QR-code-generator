import * as THREE from 'three';
import { BufferGeometryUtils } from 'three/examples/jsm/Addons.js';
import { PropSlot } from '../qr/layout';
import { QRBoardData } from '../qr/matrix';
import { ThemeId, ThemePreset } from '../themes/presets';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Builds composite multi-part geometries for each theme's primary & secondary tilt-only props
 * and finder-pattern landmark accents.
 */
function buildPrimaryPropGeometry(themeId: ThemeId): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  if (themeId === 'sunlit-courtyard') {
    // Cypress tree: trunk + 3 tapered conical foliage tiers
    const trunk = new THREE.CylinderGeometry(0.06, 0.08, 0.28, 7);
    trunk.translate(0, 0.14, 0);
    const tier1 = new THREE.ConeGeometry(0.24, 0.55, 8);
    tier1.translate(0, 0.45, 0);
    const tier2 = new THREE.ConeGeometry(0.19, 0.48, 8);
    tier2.translate(0, 0.72, 0);
    const tier3 = new THREE.ConeGeometry(0.12, 0.36, 8);
    tier3.translate(0, 0.96, 0);
    parts.push(trunk, tier1, tier2, tier3);
  } else if (themeId === 'neon-night') {
    // Rooftop AC unit + twin cooling fan housings + antenna mast
    const body = new THREE.BoxGeometry(0.52, 0.28, 0.38);
    body.translate(0, 0.14, 0);
    const fan1 = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10);
    fan1.translate(-0.13, 0.3, 0);
    const fan2 = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10);
    fan2.translate(0.13, 0.3, 0);
    const mast = new THREE.CylinderGeometry(0.02, 0.025, 0.65, 6);
    mast.translate(0.18, 0.45, 0.12);
    parts.push(body, fan1, fan2, mast);
  } else if (themeId === 'pixel-voxel') {
    // Floating voxel coin with inner rim + top/bottom caps
    const core = new THREE.BoxGeometry(0.42, 0.42, 0.12);
    core.translate(0, 0.65, 0);
    const topBar = new THREE.BoxGeometry(0.28, 0.1, 0.14);
    topBar.translate(0, 0.91, 0);
    const botBar = new THREE.BoxGeometry(0.28, 0.1, 0.14);
    botBar.translate(0, 0.39, 0);
    parts.push(core, topBar, botBar);
  } else if (themeId === 'anime-town') {
    // Utility power pole with twin crossbars and insulators
    const pole = new THREE.CylinderGeometry(0.045, 0.06, 1.05, 7);
    pole.translate(0, 0.525, 0);
    const bar1 = new THREE.BoxGeometry(0.54, 0.045, 0.045);
    bar1.translate(0, 0.92, 0);
    const bar2 = new THREE.BoxGeometry(0.42, 0.045, 0.045);
    bar2.translate(0, 0.76, 0);
    parts.push(pole, bar1, bar2);
  } else if (themeId === 'brutalist-slab') {
    // Twin industrial ventilation stacks with cowl hoods
    const base = new THREE.BoxGeometry(0.54, 0.16, 0.34);
    base.translate(0, 0.08, 0);
    const pipe1 = new THREE.CylinderGeometry(0.1, 0.1, 0.48, 10);
    pipe1.translate(-0.13, 0.38, 0);
    const pipe2 = new THREE.CylinderGeometry(0.1, 0.1, 0.36, 10);
    pipe2.translate(0.13, 0.32, 0);
    const hood = new THREE.ConeGeometry(0.14, 0.12, 10);
    hood.translate(-0.13, 0.68, 0);
    parts.push(base, pipe1, pipe2, hood);
  } else if (themeId === 'botanical-terrarium') {
    // Cluster of angled fern fronds
    const stem1 = new THREE.BoxGeometry(0.12, 0.52, 0.06);
    stem1.rotateZ(0.35);
    stem1.translate(-0.1, 0.24, 0);
    const stem2 = new THREE.BoxGeometry(0.12, 0.48, 0.06);
    stem2.rotateZ(-0.38);
    stem2.translate(0.12, 0.22, 0);
    const stem3 = new THREE.BoxGeometry(0.06, 0.55, 0.12);
    stem3.rotateX(0.32);
    stem3.translate(0, 0.25, -0.1);
    parts.push(stem1, stem2, stem3);
  } else if (themeId === 'paper-diorama') {
    // Origami cutout bird perched on a paper stand
    const stand = new THREE.BoxGeometry(0.04, 0.45, 0.14);
    stand.translate(0, 0.225, 0);
    const wingL = new THREE.BoxGeometry(0.34, 0.03, 0.22);
    wingL.rotateZ(0.42);
    wingL.translate(-0.14, 0.52, 0);
    const wingR = new THREE.BoxGeometry(0.34, 0.03, 0.22);
    wingR.rotateZ(-0.42);
    wingR.translate(0.14, 0.52, 0);
    parts.push(stand, wingL, wingR);
  } else {
    // Circuit Board: Cylindrical electrolytic capacitor with twin leads + top notch
    const capBody = new THREE.CylinderGeometry(0.22, 0.22, 0.52, 14);
    capBody.translate(0, 0.32, 0);
    const capTop = new THREE.CylinderGeometry(0.16, 0.16, 0.04, 14);
    capTop.translate(0, 0.59, 0);
    const lead1 = new THREE.CylinderGeometry(0.03, 0.03, 0.12, 6);
    lead1.translate(-0.08, 0.06, 0);
    const lead2 = new THREE.CylinderGeometry(0.03, 0.03, 0.12, 6);
    lead2.translate(0.08, 0.06, 0);
    parts.push(capBody, capTop, lead1, lead2);
  }

  return BufferGeometryUtils.mergeGeometries(parts, false);
}

function buildSecondaryPropGeometry(themeId: ThemeId): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  if (themeId === 'sunlit-courtyard') {
    // Tiny stepped stone bridge
    const span = new THREE.BoxGeometry(0.76, 0.12, 0.34);
    span.translate(0, 0.18, 0);
    const pierL = new THREE.BoxGeometry(0.16, 0.18, 0.34);
    pierL.translate(-0.3, 0.09, 0);
    const pierR = new THREE.BoxGeometry(0.16, 0.18, 0.34);
    pierR.translate(0.3, 0.09, 0);
    parts.push(span, pierL, pierR);
  } else if (themeId === 'neon-night') {
    // Hovering neon light trail / transit pod
    const bar1 = new THREE.BoxGeometry(0.78, 0.07, 0.12);
    bar1.translate(0, 0.42, 0);
    const bar2 = new THREE.BoxGeometry(0.48, 0.06, 0.08);
    bar2.translate(0.1, 0.58, 0.12);
    const pylon = new THREE.BoxGeometry(0.08, 0.42, 0.08);
    pylon.translate(0, 0.21, 0);
    parts.push(bar1, bar2, pylon);
  } else if (themeId === 'pixel-voxel') {
    // Tiny 3-block voxel cloud floating overhead
    const c1 = new THREE.BoxGeometry(0.62, 0.22, 0.36);
    c1.translate(0, 0.85, 0);
    const c2 = new THREE.BoxGeometry(0.36, 0.2, 0.28);
    c2.translate(-0.08, 1.02, 0);
    const c3 = new THREE.BoxGeometry(0.28, 0.16, 0.26);
    c3.translate(0.14, 0.98, 0.04);
    parts.push(c1, c2, c3);
  } else if (themeId === 'anime-town') {
    // Drifting sakura petals cluster
    const p1 = new THREE.BoxGeometry(0.22, 0.03, 0.14);
    p1.rotateZ(0.4);
    p1.translate(-0.12, 0.65, 0.08);
    const p2 = new THREE.BoxGeometry(0.18, 0.03, 0.12);
    p2.rotateX(-0.35);
    p2.translate(0.14, 0.88, -0.08);
    const p3 = new THREE.BoxGeometry(0.16, 0.03, 0.11);
    p3.rotateZ(-0.5);
    p3.translate(0.02, 0.45, 0.12);
    parts.push(p1, p2, p3);
  } else if (themeId === 'brutalist-slab') {
    // Elevated concrete walkway truss
    const deck = new THREE.BoxGeometry(0.84, 0.14, 0.28);
    deck.translate(0, 0.28, 0);
    const leg1 = new THREE.BoxGeometry(0.12, 0.28, 0.26);
    leg1.translate(-0.32, 0.14, 0);
    const leg2 = new THREE.BoxGeometry(0.12, 0.28, 0.26);
    leg2.translate(0.32, 0.14, 0);
    parts.push(deck, leg1, leg2);
  } else if (themeId === 'botanical-terrarium') {
    // Toadstool mushroom + small companion mushroom
    const stalk1 = new THREE.CylinderGeometry(0.06, 0.08, 0.28, 8);
    stalk1.translate(-0.08, 0.14, 0);
    const cap1 = new THREE.ConeGeometry(0.22, 0.18, 10);
    cap1.translate(-0.08, 0.34, 0);
    const stalk2 = new THREE.CylinderGeometry(0.04, 0.05, 0.18, 7);
    stalk2.translate(0.14, 0.09, 0.08);
    const cap2 = new THREE.ConeGeometry(0.14, 0.12, 9);
    cap2.translate(0.14, 0.22, 0.08);
    parts.push(stalk1, cap1, stalk2, cap2);
  } else if (themeId === 'paper-diorama') {
    // Folded paper index tab & popup arch
    const tab1 = new THREE.BoxGeometry(0.48, 0.36, 0.05);
    tab1.translate(0, 0.18, -0.08);
    const tab2 = new THREE.BoxGeometry(0.38, 0.26, 0.05);
    tab2.translate(0.06, 0.13, 0.1);
    const fold = new THREE.BoxGeometry(0.48, 0.05, 0.22);
    fold.translate(0, 0.35, 0.01);
    parts.push(tab1, tab2, fold);
  } else {
    // Circuit Board: Surface-mount LED dome with gold contact pads
    const base = new THREE.BoxGeometry(0.38, 0.1, 0.38);
    base.translate(0, 0.05, 0);
    const dome = new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
    dome.translate(0, 0.1, 0);
    const pad1 = new THREE.BoxGeometry(0.46, 0.05, 0.16);
    pad1.translate(0, 0.025, 0);
    parts.push(base, dome, pad1);
  }

  return BufferGeometryUtils.mergeGeometries(parts, false);
}

/**
 * Builds the 3 Finder-Pattern Landmark crowns/under-structures that appear on tilt.
 * Note: Positioned below y = 0 or emerging only when tilt > 0.04 so phi = 0 remains 100% pure 2D QR.
 */
function buildFinderLandmarkGeometry(themeId: ThemeId): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  if (themeId === 'neon-night') {
    // Broadcast tower with spire rings rising from the 3x3 finder core on tilt
    const spire = new THREE.CylinderGeometry(0.08, 0.28, 2.6, 10);
    spire.translate(0, 1.3, 0);
    const ring1 = new THREE.TorusGeometry(0.75, 0.07, 8, 20);
    ring1.rotateX(Math.PI * 0.5);
    ring1.translate(0, 0.9, 0);
    const ring2 = new THREE.TorusGeometry(0.48, 0.06, 8, 18);
    ring2.rotateX(Math.PI * 0.5);
    ring2.translate(0, 1.65, 0);
    parts.push(spire, ring1, ring2);
  } else if (themeId === 'anime-town') {
    // Shrine torii gate / clocktower frame over the finder core
    const pillarL = new THREE.CylinderGeometry(0.14, 0.16, 1.75, 8);
    pillarL.translate(-0.85, 0.875, 0);
    const pillarR = new THREE.CylinderGeometry(0.14, 0.16, 1.75, 8);
    pillarR.translate(0.85, 0.875, 0);
    const kasagi = new THREE.BoxGeometry(2.35, 0.2, 0.34);
    kasagi.translate(0, 1.75, 0);
    const nuki = new THREE.BoxGeometry(1.95, 0.13, 0.22);
    nuki.translate(0, 1.32, 0);
    parts.push(pillarL, pillarR, kasagi, nuki);
  } else if (themeId === 'pixel-voxel') {
    // Stacked dungeon keep battlements
    const keep = new THREE.BoxGeometry(1.6, 1.1, 1.6);
    keep.translate(0, 0.55, 0);
    const merlon1 = new THREE.BoxGeometry(0.42, 0.35, 0.42);
    merlon1.translate(-0.6, 1.25, -0.6);
    const merlon2 = new THREE.BoxGeometry(0.42, 0.35, 0.42);
    merlon2.translate(0.6, 1.25, -0.6);
    const merlon3 = new THREE.BoxGeometry(0.42, 0.35, 0.42);
    merlon3.translate(-0.6, 1.25, 0.6);
    const merlon4 = new THREE.BoxGeometry(0.42, 0.35, 0.42);
    merlon4.translate(0.6, 1.25, 0.6);
    parts.push(keep, merlon1, merlon2, merlon3, merlon4);
  } else if (themeId === 'sunlit-courtyard') {
    // Stepped ziggurat pyramid tiers
    const t1 = new THREE.BoxGeometry(2.1, 0.45, 2.1);
    t1.translate(0, 0.225, 0);
    const t2 = new THREE.BoxGeometry(1.4, 0.45, 1.4);
    t2.translate(0, 0.675, 0);
    const t3 = new THREE.BoxGeometry(0.75, 0.45, 0.75);
    t3.translate(0, 1.125, 0);
    parts.push(t1, t2, t3);
  } else if (themeId === 'brutalist-slab') {
    // Bunker cantilever canopy with recessed light well
    const wallL = new THREE.BoxGeometry(0.35, 1.1, 2.0);
    wallL.translate(-0.85, 0.55, 0);
    const wallR = new THREE.BoxGeometry(0.35, 1.1, 2.0);
    wallR.translate(0.85, 0.55, 0);
    const roofSlab = new THREE.BoxGeometry(2.1, 0.26, 1.4);
    roofSlab.translate(0, 1.15, 0);
    parts.push(wallL, wallR, roofSlab);
  } else if (themeId === 'botanical-terrarium') {
    // Stone planter rimmed pool with central obelisk stone
    const rimN = new THREE.BoxGeometry(2.2, 0.35, 0.28);
    rimN.translate(0, 0.175, -0.96);
    const rimS = new THREE.BoxGeometry(2.2, 0.35, 0.28);
    rimS.translate(0, 0.175, 0.96);
    const obelisk = new THREE.ConeGeometry(0.45, 1.35, 6);
    obelisk.translate(0, 0.675, 0);
    parts.push(rimN, rimS, obelisk);
  } else if (themeId === 'paper-diorama') {
    // Folded pop-up theatrical frame arches
    const frame1 = new THREE.BoxGeometry(2.1, 1.25, 0.08);
    frame1.translate(0, 0.625, -0.65);
    const frame2 = new THREE.BoxGeometry(1.6, 0.95, 0.08);
    frame2.translate(0, 0.475, 0.65);
    const bridge = new THREE.BoxGeometry(0.35, 0.08, 1.35);
    bridge.translate(0, 1.1, 0);
    parts.push(frame1, frame2, bridge);
  } else {
    // Circuit Board: IC package body with lateral pin rows
    const icBody = new THREE.BoxGeometry(2.1, 0.42, 2.1);
    icBody.translate(0, 0.21, 0);
    for (let p = -1; p <= 1; p++) {
      const pinL = new THREE.BoxGeometry(0.35, 0.14, 0.18);
      pinL.translate(-1.2, 0.07, p * 0.65);
      const pinR = new THREE.BoxGeometry(0.35, 0.14, 0.18);
      pinR.translate(1.2, 0.07, p * 0.65);
      parts.push(pinL, pinR);
    }
  }

  return BufferGeometryUtils.mergeGeometries(parts, false);
}

export class TiltPropsManager {
  public readonly group = new THREE.Group();

  private primaryMesh: THREE.InstancedMesh | null = null;
  private secondaryMesh: THREE.InstancedMesh | null = null;
  private landmarkMesh: THREE.InstancedMesh | null = null;

  private readonly primaryMat: THREE.MeshLambertMaterial;
  private readonly secondaryMat: THREE.MeshLambertMaterial;
  private readonly landmarkMat: THREE.MeshLambertMaterial;

  private primarySlots: PropSlot[] = [];
  private secondarySlots: PropSlot[] = [];
  private finderCenters: Array<{ corner: 'tl' | 'tr' | 'bl'; x: number; y: number }> = [];

  constructor(initialTheme: ThemePreset) {
    this.primaryMat = new THREE.MeshLambertMaterial({
      color: initialTheme.accentPrimary,
    });
    this.secondaryMat = new THREE.MeshLambertMaterial({
      color: initialTheme.accentSecondary,
    });
    this.landmarkMat = new THREE.MeshLambertMaterial({
      color: initialTheme.accentPrimary,
    });
    this.group.visible = false;
  }

  public rebuild(board: QRBoardData, theme: ThemePreset, slots: PropSlot[]): void {
    this.clearMeshes();

    this.primaryMat.color.set(theme.accentPrimary);
    this.secondaryMat.color.set(theme.accentSecondary);
    this.landmarkMat.color.set(theme.accentPrimary).lerp(_color.set(theme.wallDarkPrimary), 0.35);

    this.primarySlots = slots.filter((s) => s.kind === 'primary');
    this.secondarySlots = slots.filter((s) => s.kind === 'secondary');
    this.finderCenters = board.finderCenters;

    const primaryGeo = buildPrimaryPropGeometry(theme.id);
    const secondaryGeo = buildSecondaryPropGeometry(theme.id);
    const landmarkGeo = buildFinderLandmarkGeometry(theme.id);

    if (this.primarySlots.length > 0) {
      this.primaryMesh = new THREE.InstancedMesh(
        primaryGeo,
        this.primaryMat,
        this.primarySlots.length,
      );
      this.primaryMesh.frustumCulled = false;
      this.group.add(this.primaryMesh);
    } else {
      primaryGeo.dispose();
    }

    if (this.secondarySlots.length > 0) {
      this.secondaryMesh = new THREE.InstancedMesh(
        secondaryGeo,
        this.secondaryMat,
        this.secondarySlots.length,
      );
      this.secondaryMesh.frustumCulled = false;
      this.group.add(this.secondaryMesh);
    } else {
      secondaryGeo.dispose();
    }

    if (this.finderCenters.length > 0) {
      this.landmarkMesh = new THREE.InstancedMesh(
        landmarkGeo,
        this.landmarkMat,
        this.finderCenters.length,
      );
      this.landmarkMesh.frustumCulled = false;
      this.group.add(this.landmarkMesh);
    } else {
      landmarkGeo.dispose();
    }
  }

  /**
   * Scales all props and finder landmarks by tilt factor.
   * At tilt === 0 (or phi near 0), group.visible is strictly false and scale is 0.
   */
  public updateTilt(tilt: number, elapsedTime: number): void {
    if (tilt <= 0.03) {
      this.group.visible = false;
      return;
    }

    this.group.visible = true;
    const rawT = THREE.MathUtils.clamp((tilt - 0.03) / 0.97, 0, 1);
    // Smooth cubic ease-out reveal
    const easedTilt = 1 - Math.pow(1 - rawT, 3);

    if (this.primaryMesh) {
      for (let i = 0; i < this.primarySlots.length; i++) {
        const s = this.primarySlots[i];
        const sVal = easedTilt * s.scaleVariation;
        _dummy.position.set(s.x, 0, s.y);
        _dummy.rotation.set(0, s.rotation, 0);
        _dummy.scale.set(sVal, sVal, sVal);
        _dummy.updateMatrix();
        this.primaryMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.primaryMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.secondaryMesh) {
      for (let i = 0; i < this.secondarySlots.length; i++) {
        const s = this.secondarySlots[i];
        const bob = Math.sin(elapsedTime * 2.2 + s.phase) * 0.05 * easedTilt;
        const sVal = easedTilt * s.scaleVariation;
        _dummy.position.set(s.x, bob, s.y);
        _dummy.rotation.set(0, s.rotation, 0);
        _dummy.scale.set(sVal, sVal, sVal);
        _dummy.updateMatrix();
        this.secondaryMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.secondaryMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.landmarkMesh) {
      for (let i = 0; i < this.finderCenters.length; i++) {
        const fc = this.finderCenters[i];
        _dummy.position.set(fc.x, 0, fc.y);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(easedTilt, easedTilt, easedTilt);
        _dummy.updateMatrix();
        this.landmarkMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.landmarkMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private clearMeshes(): void {
    if (this.primaryMesh) {
      this.group.remove(this.primaryMesh);
      this.primaryMesh.geometry.dispose();
      this.primaryMesh.dispose();
      this.primaryMesh = null;
    }
    if (this.secondaryMesh) {
      this.group.remove(this.secondaryMesh);
      this.secondaryMesh.geometry.dispose();
      this.secondaryMesh.dispose();
      this.secondaryMesh = null;
    }
    if (this.landmarkMesh) {
      this.group.remove(this.landmarkMesh);
      this.landmarkMesh.geometry.dispose();
      this.landmarkMesh.dispose();
      this.landmarkMesh = null;
    }
  }

  public dispose(): void {
    this.clearMeshes();
    this.primaryMat.dispose();
    this.secondaryMat.dispose();
    this.landmarkMat.dispose();
  }
}
