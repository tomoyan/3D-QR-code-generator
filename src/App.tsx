/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Check, Dices, Pause, Play, RotateCcw } from 'lucide-react';
import { generateQRMatrix } from './qr/matrix';
import { THEME_PRESETS, ThemeId, ThemePreset, getThemeById } from './themes/presets';
import { CameraRig } from './scene/cameraRig';
import { CityBuilder } from './scene/cityBuilder';

const DEFAULT_URL = 'https://news.ycombinator.com';

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

export default function App() {
  const [draftUrl, setDraftUrl] = useState<string>(DEFAULT_URL);
  const [committedUrl, setCommittedUrl] = useState<string>(DEFAULT_URL);
  const [generateCount, setGenerateCount] = useState<number>(0);
  const [notification, setNotification] = useState<string | null>(null);
  const [themeId, setThemeId] = useState<ThemeId>('sunlit-courtyard');
  const [variant, setVariant] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isTilted, setIsTilted] = useState<boolean>(false);
  const [isAutoOrbiting, setIsAutoOrbiting] = useState<boolean>(true);
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const notifyTimeoutRef = useRef<number | null>(null);
  const lastGenerateCountRef = useRef<number>(0);

  // Refs for bridging React state into the single persistent WebGL instance
  const sceneContextRef = useRef<{
    cityBuilder: CityBuilder;
    cameraRig: CameraRig;
    scene: THREE.Scene;
    bgColor: THREE.Color;
    roofLightColor: THREE.Color;
    tiltBgColor: THREE.Color;
    requestRender: () => void;
  } | null>(null);

  const activeTheme: ThemePreset = getThemeById(themeId);

  // Initialize WebGL scene once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const initialTheme = getThemeById('sunlit-courtyard');
    const initialBoard = generateQRMatrix(DEFAULT_URL);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    const rect = container.getBoundingClientRect();
    const initialW = Math.max(280, rect.width);
    const initialH = Math.max(280, rect.height);
    renderer.setSize(initialW, initialH);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(initialTheme.canvasBg);
    const roofLightColor = new THREE.Color(initialTheme.roofLight);
    const tiltBgColor = new THREE.Color(initialTheme.tiltBg);
    scene.background = bgColor;

    // Studio environment map and warm/cool lighting for tilt props & finder landmarks
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xb8b0a4, 0.95);
    hemiLight.position.set(0, 40, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6e8, 1.35);
    keyLight.position.set(18, 32, 20);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.55);
    rimLight.position.set(-20, 18, -18);
    scene.add(rimLight);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();
    const startTime = lastTime;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        const elapsed = (now - startTime) / 1000;

        const cameraMoving = cameraRig.update(dt);
        const tilt = cameraRig.getTiltFactor();
        const cityAnimating = cityBuilder.update(dt, tilt, elapsed);

        // Blend background smoothly from exact roofLight at tilt=0 to tiltBg as tilted
        bgColor.copy(roofLightColor).lerp(tiltBgColor, tilt * 0.45);
        scene.background = bgColor;

        setIsDragging(cameraRig.isDragging);
        setIsTilted(cameraRig.currentPhi > 0.015);
        setIsAutoOrbiting(cameraRig.isAutoOrbiting);

        renderer.render(scene, cameraRig.camera);

        const hasMoreFrames =
          cameraMoving ||
          cityAnimating ||
          (tilt > 0.04 && cameraRig.isDragging);

        const done = () => {
          renderBusy = false;
          if (renderDirty || hasMoreFrames) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    }

    const cameraRig = new CameraRig(initialW / initialH, () => {
      lastTime = performance.now();
      requestRender();
    });
    cameraRig.setBoardSize(initialBoard.totalSize);

    const cityBuilder = new CityBuilder(initialTheme);
    cityBuilder.setCityState(initialBoard, initialTheme, 0, true, true);
    scene.add(cityBuilder.group);

    if (!isSoftwareGl) {
      renderer.compile(scene, cameraRig.camera);
    }

    const unbindPointer = cameraRig.bindEvents(renderer.domElement);

    const handleResize = () => {
      if (!container) return;
      const r = container.getBoundingClientRect();
      const w = Math.max(240, r.width);
      const h = Math.max(240, r.height);
      renderer.setSize(w, h);
      cameraRig.setAspect(w / h);
      requestRender();
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement === inputRef.current) return;
      if (e.key === 'r' || e.key === 'R' || e.key === 'Escape') {
        cameraRig.snapToScanView();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    sceneContextRef.current = {
      cityBuilder,
      cameraRig,
      scene,
      bgColor,
      roofLightColor,
      tiltBgColor,
      requestRender,
    };

    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (notifyTimeoutRef.current) clearTimeout(notifyTimeoutRef.current);
      window.removeEventListener('keydown', handleKeyDown);
      resizeObserver.disconnect();
      unbindPointer();
      cityBuilder.dispose();
      renderer.dispose();
      sceneContextRef.current = null;
    };
  }, []);

  // Update QR board and layout whenever committed URL, theme, dice variant, or Generate click occurs
  useEffect(() => {
    const ctx = sceneContextRef.current;
    if (!ctx) return;

    const isExplicitGenerate = generateCount !== lastGenerateCountRef.current;
    lastGenerateCountRef.current = generateCount;

    const theme = getThemeById(themeId);
    const board = generateQRMatrix(committedUrl);

    ctx.roofLightColor.set(theme.roofLight);
    ctx.tiltBgColor.set(theme.tiltBg);
    ctx.cameraRig.setBoardSize(board.totalSize);
    ctx.cityBuilder.setCityState(board, theme, variant, true, isExplicitGenerate);
    // Reset to flat 0° default state first when Generate is clicked, then slowly animate angles
    ctx.cameraRig.startAutoShowcase(isExplicitGenerate);
    ctx.requestRender();
  }, [committedUrl, themeId, variant, generateCount]);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftUrl.trim() || DEFAULT_URL;
    setDraftUrl(cleaned);
    setCommittedUrl(cleaned);
    setGenerateCount((c) => c + 1);
    inputRef.current?.blur();

    setNotification(`QR code generated for ${cleaned}`);
    if (notifyTimeoutRef.current) {
      window.clearTimeout(notifyTimeoutRef.current);
    }
    notifyTimeoutRef.current = window.setTimeout(() => {
      setNotification(null);
    }, 2800);
  };

  const handleCycleOrToggleTheme = () => {
    setPickerOpen((prev) => !prev);
  };

  const handleSelectTheme = (id: ThemeId) => {
    setThemeId(id);
    setPickerOpen(false);
  };

  const handleRollVariant = () => {
    setVariant((v) => v + 1);
  };

  const handleSnapScanView = () => {
    sceneContextRef.current?.cameraRig.snapToScanView();
  };

  const handleToggleAutoOrbit = () => {
    sceneContextRef.current?.cameraRig.toggleAutoShowcase();
  };

  return (
    <main
      className="relative flex flex-col items-center justify-center w-screen h-screen overflow-hidden transition-colors duration-300"
      style={{ backgroundColor: activeTheme.roofLight, color: activeTheme.roofDark }}
    >
      {/* Plain deadpan URL input + Generate button above the square canvas */}
      <form
        onSubmit={handleGenerate}
        className="z-10 w-full max-w-[520px] px-5 pt-6 pb-2 flex items-center gap-2"
      >
        <input
          ref={inputRef}
          type="text"
          value={draftUrl}
          onFocus={() => setDraftUrl('')}
          onChange={(e) => setDraftUrl(e.target.value)}
          placeholder="https://..."
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          aria-label="QR Code URL or text"
          className="flex-1 min-w-0 px-3.5 py-2 text-sm rounded-md border outline-none transition-colors"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.55)',
            borderColor: 'rgba(0, 0, 0, 0.14)',
            color: activeTheme.roofDark,
          }}
        />
        <button
          type="submit"
          className="px-4 py-2 text-sm font-medium rounded-md border flex items-center gap-1.5 transition-opacity hover:opacity-90 active:scale-[0.99] cursor-pointer whitespace-nowrap shrink-0"
          style={{
            backgroundColor: activeTheme.roofDark,
            borderColor: activeTheme.roofDark,
            color: activeTheme.roofLight,
          }}
        >
          {notification ? (
            <>
              <Check className="w-4 h-4" />
              <span>Generated</span>
            </>
          ) : (
            <span>Generate</span>
          )}
        </button>
      </form>

      {/* Notification status line confirming QR generation */}
      <div className="z-10 h-6 flex items-center justify-center px-4">
        {notification && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-1.5 text-xs font-mono px-2.5 py-0.5 rounded border transition-opacity"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.65)',
              borderColor: 'rgba(0, 0, 0, 0.12)',
              color: activeTheme.roofDark,
            }}
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[380px]">{notification}</span>
          </div>
        )}
      </div>

      {/* Square 3D QR Canvas with grab/grabbing cursor */}
      <div className="relative flex-1 w-full flex items-center justify-center p-4 min-h-0">
        <div
          ref={canvasMountRef}
          title="Drag to tilt"
          className={`aspect-square w-full max-w-[min(74vh,74vw,620px)] max-h-[min(74vh,74vw,620px)] rounded-sm overflow-hidden touch-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        />
      </div>

      {/* Quiet bottom-right corner controls: R reset when tilted, play/pause motion, swatch dot, and dice button */}
      <div className="fixed bottom-5 right-5 z-20 flex items-center gap-2">
        {isTilted && (
          <button
            type="button"
            onClick={handleSnapScanView}
            title="Snap back to 0° scan view (R)"
            className="h-8 px-2.5 rounded-md border text-xs font-mono flex items-center gap-1.5 transition-opacity hover:opacity-100 opacity-75 cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: activeTheme.roofLight,
              borderColor: 'rgba(0,0,0,0.15)',
              color: activeTheme.roofDark,
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>R</span>
          </button>
        )}

        {/* Quiet toggle for slow multi-angle showcase movement */}
        <button
          type="button"
          onClick={handleToggleAutoOrbit}
          title={isAutoOrbiting ? 'Pause showcase motion' : 'Play showcase motion'}
          aria-label={isAutoOrbiting ? 'Pause showcase motion' : 'Play showcase motion'}
          className="w-8 h-8 rounded-md border flex items-center justify-center transition-opacity opacity-80 hover:opacity-100 cursor-pointer shrink-0"
          style={{
            backgroundColor: activeTheme.roofLight,
            borderColor: 'rgba(0,0,0,0.15)',
            color: activeTheme.roofDark,
          }}
        >
          {isAutoOrbiting ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>

        {/* Quiet theme swatch picker popover */}
        {pickerOpen && (
          <div
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border shadow-sm"
            style={{
              backgroundColor: activeTheme.roofLight,
              borderColor: 'rgba(0,0,0,0.15)',
            }}
          >
            {THEME_PRESETS.map((preset) => {
              const isSelected = preset.id === themeId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectTheme(preset.id)}
                  title={preset.name}
                  aria-label={preset.name}
                  className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                    isSelected ? 'scale-115 ring-2 ring-offset-1' : 'opacity-80 hover:opacity-100 hover:scale-105'
                  }`}
                  style={{
                    background: `linear-gradient(135deg, ${preset.roofDark} 45%, ${preset.wallDarkPrimary} 45%, ${preset.accentPrimary} 100%)`,
                    borderColor: 'rgba(0,0,0,0.25)',
                  }}
                />
              );
            })}
          </div>
        )}

        {/* Tiny swatch dot button */}
        <button
          type="button"
          onClick={handleCycleOrToggleTheme}
          title={`Theme: ${activeTheme.name}`}
          aria-label={`Change theme (${activeTheme.name})`}
          className="w-8 h-8 rounded-md border flex items-center justify-center transition-opacity opacity-80 hover:opacity-100 cursor-pointer shrink-0"
          style={{
            backgroundColor: activeTheme.roofLight,
            borderColor: 'rgba(0,0,0,0.15)',
          }}
        >
          <span
            className="w-4 h-4 rounded-full border"
            style={{
              background: `linear-gradient(135deg, ${activeTheme.roofDark} 50%, ${activeTheme.wallDarkPrimary} 50%)`,
              borderColor: 'rgba(0,0,0,0.2)',
            }}
          />
        </button>

        {/* Tiny dice button */}
        <button
          type="button"
          onClick={handleRollVariant}
          title="Re-roll city layout"
          aria-label="Re-roll city layout"
          className="w-8 h-8 rounded-md border flex items-center justify-center transition-opacity opacity-80 hover:opacity-100 cursor-pointer shrink-0"
          style={{
            backgroundColor: activeTheme.roofLight,
            borderColor: 'rgba(0,0,0,0.15)',
            color: activeTheme.roofDark,
          }}
        >
          <Dices className="w-4 h-4" />
        </button>
      </div>
    </main>
  );
}
