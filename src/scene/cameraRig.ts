import * as THREE from 'three';

const DEG2RAD = Math.PI / 180;
const MIN_FOV = 10;
const MAX_FOV = 38;
const TILT_FOV_SPAN = 35 * DEG2RAD;
const SNAP_THRESHOLD_RAD = 4 * DEG2RAD; // Snap back when phi < 4° on pointer release
const MAX_PHI_RAD = 60 * DEG2RAD;

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  public currentPhi = 0;
  public currentTheta = 0;
  public targetPhi = 0;
  public targetTheta = 0;
  public isDragging = false;
  public isAutoOrbiting = true;

  private autoOrbitElapsed = 0;
  private boardSpan = 33;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartPhi = 0;
  private dragStartTheta = 0;
  private verticalFlipSign = 1;

  private readonly _target = new THREE.Vector3();
  private readonly _forward = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _up = new THREE.Vector3();

  private onInteractionCallback?: () => void;

  constructor(aspect = 1, onInteraction?: () => void) {
    this.camera = new THREE.PerspectiveCamera(MIN_FOV, aspect, 1, 1200);
    this.onInteractionCallback = onInteraction;
    this.applyCameraTransform();
  }

  public setBoardSize(totalModules: number): void {
    this.boardSpan = totalModules;
    this.applyCameraTransform();
  }

  public setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.applyCameraTransform();
  }

  /**
   * Normalized tilt factor gated on phi: clamp(phi / 0.22, 0, 1)
   */
  public getTiltFactor(): number {
    return THREE.MathUtils.clamp(this.currentPhi / 0.22, 0, 1);
  }

  /**
   * Starts or restarts the slow multi-angle showcase movement when a QR code is generated.
   */
  public startAutoShowcase(resetToFlatFirst = false): void {
    this.isAutoOrbiting = true;
    if (resetToFlatFirst) {
      this.autoOrbitElapsed = 0;
      this.currentPhi = 0;
      this.currentTheta = 0;
      this.targetPhi = 0;
      this.targetTheta = 0;
      this.applyCameraTransform();
    }
    this.onInteractionCallback?.();
  }

  /**
   * Toggles slow auto-orbit showcase animation on/off.
   */
  public toggleAutoShowcase(): boolean {
    this.isAutoOrbiting = !this.isAutoOrbiting;
    if (this.isAutoOrbiting && this.currentPhi < 0.08) {
      this.autoOrbitElapsed = 0.4;
    }
    this.onInteractionCallback?.();
    return this.isAutoOrbiting;
  }

  /**
   * Snap smoothly back to 0° overhead scan view (triggered by 'R' key or reset button).
   */
  public snapToScanView(): void {
    this.isAutoOrbiting = false;
    this.targetPhi = 0;
    this.targetTheta = 0;
    this.onInteractionCallback?.();
  }

  /**
   * Attach pointer & wheel listeners to the interactive canvas element.
   */
  public bindEvents(domElement: HTMLElement): () => void {
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      this.isDragging = true;
      this.isAutoOrbiting = false;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.dragStartPhi = this.currentPhi;
      this.dragStartTheta = this.currentTheta;
      this.targetPhi = this.currentPhi;
      this.targetTheta = this.currentTheta;
      this.verticalFlipSign = 0; // Determined on first vertical movement when starting flat
      domElement.setPointerCapture(e.pointerId);
      this.onInteractionCallback?.();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;

      const rect = domElement.getBoundingClientRect();
      const normX = dx / Math.max(240, rect.width);
      const normY = dy / Math.max(240, rect.height);

      if (this.dragStartPhi < 0.04) {
        // When starting from flat 0° top-down, any drag gesture tilts the city open smoothly
        if (this.verticalFlipSign === 0 && Math.abs(dy) > 3) {
          this.verticalFlipSign = dy >= 0 ? 1 : -1;
        }
        const radialPull = Math.hypot(normX * 0.65, normY * (this.verticalFlipSign || 1));
        this.targetPhi = THREE.MathUtils.clamp(
          this.dragStartPhi + radialPull * 1.45,
          0,
          MAX_PHI_RAD,
        );
        this.targetTheta = this.dragStartTheta - normX * 2.2;
      } else {
        this.targetPhi = THREE.MathUtils.clamp(
          this.dragStartPhi + normY * 1.55,
          0,
          MAX_PHI_RAD,
        );
        this.targetTheta = this.dragStartTheta - normX * 2.8;
      }

      this.onInteractionCallback?.();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      if (domElement.hasPointerCapture(e.pointerId)) {
        domElement.releasePointerCapture(e.pointerId);
      }

      // Snap back to pure 2D scan view when phi < 4° on pointer release
      if (this.targetPhi < SNAP_THRESHOLD_RAD) {
        this.targetPhi = 0;
        this.targetTheta = 0;
      }
      this.onInteractionCallback?.();
    };

    domElement.addEventListener('pointerdown', onPointerDown);
    domElement.addEventListener('pointermove', onPointerMove);
    domElement.addEventListener('pointerup', onPointerUp);
    domElement.addEventListener('pointercancel', onPointerUp);

    return () => {
      domElement.removeEventListener('pointerdown', onPointerDown);
      domElement.removeEventListener('pointermove', onPointerMove);
      domElement.removeEventListener('pointerup', onPointerUp);
      domElement.removeEventListener('pointercancel', onPointerUp);
    };
  }

  /**
   * Advance spring/exponential damping each frame. Returns true if still moving.
   */
  public update(dt: number): boolean {
    if (this.isAutoOrbiting && !this.isDragging) {
      this.autoOrbitElapsed += dt;
      // Smoothly ramp in from 0° over the first ~1.2s, then gently wave between 18° and 38°
      // while slowly rotating 360° around the QR city to showcase different angles
      const introEnvelope = THREE.MathUtils.smoothstep(this.autoOrbitElapsed, 0.25, 2.4);
      const wave =
        0.5 +
        0.35 * Math.sin(this.autoOrbitElapsed * 0.45 - 0.6) +
        0.15 * Math.cos(this.autoOrbitElapsed * 0.23);
      const desiredPhiDeg = 16 + wave * 24; // 16° to 40°
      this.targetPhi = desiredPhiDeg * DEG2RAD * introEnvelope;
      this.targetTheta += dt * 0.32 * introEnvelope;
    }

    const lambda = this.targetPhi === 0 && !this.isDragging ? 14 : this.isAutoOrbiting ? 4.5 : 12;
    const prevPhi = this.currentPhi;
    const prevTheta = this.currentTheta;

    this.currentPhi = THREE.MathUtils.damp(this.currentPhi, this.targetPhi, lambda, dt);
    this.currentTheta = THREE.MathUtils.damp(this.currentTheta, this.targetTheta, lambda, dt);

    if (!this.isAutoOrbiting) {
      if (Math.abs(this.currentPhi - this.targetPhi) < 0.0002) {
        this.currentPhi = this.targetPhi;
      }
      if (Math.abs(this.currentTheta - this.targetTheta) < 0.0002) {
        this.currentTheta = this.targetTheta;
      }
    }

    this.applyCameraTransform();

    return (
      this.isAutoOrbiting ||
      this.isDragging ||
      Math.abs(this.currentPhi - this.targetPhi) > 0.0002 ||
      Math.abs(this.currentTheta - this.targetTheta) > 0.0002 ||
      Math.abs(this.currentPhi - prevPhi) > 0.0001 ||
      Math.abs(this.currentTheta - prevTheta) > 0.0001
    );
  }

  private applyCameraTransform(): void {
    const phi = this.currentPhi;
    const theta = this.currentTheta;

    // Ease FOV from 10° at phi=0° toward 38° as phi moves from 0° to 35°
    const fovProgress = THREE.MathUtils.clamp(phi / TILT_FOV_SPAN, 0, 1);
    const easedFov = fovProgress * fovProgress * (3 - 2 * fovProgress);
    const fovDeg = THREE.MathUtils.lerp(MIN_FOV, MAX_FOV, easedFov);

    // Adjust for non-square aspect ratios so the square board always fits
    const limitingAspect = Math.min(1, this.camera.aspect);
    const visibleSpan = (this.boardSpan * 1.12) / limitingAspect;

    // Dolly-zoom distance so the board keeps constant screen size across FOV changes
    const halfFovRad = (fovDeg * 0.5) * DEG2RAD;
    const distance = (visibleSpan * 0.5) / Math.tan(halfFovRad);

    this.camera.fov = fovDeg;
    this.camera.near = Math.max(1, distance - this.boardSpan * 2.2);
    this.camera.far = distance + this.boardSpan * 2.5;
    this.camera.updateProjectionMatrix();

    // Gently shift target downward into the hanging blocks as tilt increases
    const tilt = this.getTiltFactor();
    this._target.set(0, -tilt * 1.15, 0);

    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);

    // Gimbal-lock-free spherical basis around target
    this._forward.set(-sinPhi * sinTheta, -cosPhi, -sinPhi * cosTheta).normalize();
    this._right.set(cosTheta, 0, -sinTheta).normalize();
    this._up.crossVectors(this._right, this._forward).normalize();

    this.camera.position.set(
      this._target.x - this._forward.x * distance,
      this._target.y - this._forward.y * distance,
      this._target.z - this._forward.z * distance,
    );
    this.camera.up.copy(this._up);
    this.camera.lookAt(this._target);
  }
}
