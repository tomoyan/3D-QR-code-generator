import * as THREE from 'three';
import { ThemePreset } from '../themes/presets';

export interface WallMaterialBundle {
  material: THREE.ShaderMaterial;
  updateTheme: (theme: ThemePreset) => void;
  updateTilt: (tilt: number, time: number) => void;
}

/**
 * Unlit flat roof material.
 * Core invariant: toneMapped = false and MeshBasicMaterial so lighting/glare
 * NEVER alters roofDark or roofLight hex values.
 */
export function createRoofMaterial(): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
  });
  // Slight polygon offset keeps roofs cleanly In front of downward wall tops
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -1;
  mat.polygonOffsetUnits = -1;
  return mat;
}

/**
 * Procedural shader material for downward-extruded building walls.
 * Encodes all 8 theme aesthetics (lit windows, cel-shading + outlines, terracotta arches,
 * concrete slits, soil strata, cardstock layers, copper traces, voxel bevels) and
 * fades wall contrast with `uTilt = clamp(phi / 0.22, 0, 1)`.
 */
export function createWallMaterial(initialTheme: ThemePreset): WallMaterialBundle {
  const uniforms = {
    uTilt: { value: 0 },
    uTime: { value: 0 },
    uPatternId: { value: initialTheme.shaderPattern },
    uRoofDark: { value: new THREE.Color(initialTheme.roofDark) },
    uRoofLight: { value: new THREE.Color(initialTheme.roofLight) },
    uAccent1: { value: new THREE.Color(initialTheme.accentPrimary) },
    uAccent2: { value: new THREE.Color(initialTheme.accentSecondary) },
    uOutlineColor: { value: new THREE.Color(initialTheme.outlineColor) },
    uOutlineStrength: { value: initialTheme.outlineStrength },
  };

  const vertexShader = /* glsl */ `
    attribute float aCellHeight;
    attribute float aStyleSeed;
    attribute float aIsDark;

    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying float vHeight;
    varying float vSeed;
    varying float vIsDark;
    varying vec3 vLocalPos;

    void main() {
      vUv = uv;
      vLocalPos = position;
      vHeight = max(0.05, aCellHeight);
      vSeed = aStyleSeed;
      vIsDark = aIsDark;

      #ifdef USE_INSTANCING_COLOR
        vColor = instanceColor;
      #else
        vColor = vec3(0.5);
      #endif

      mat4 instMat = instanceMatrix;
      vNormal = normalize(mat3(instMat) * normal);

      vec4 worldPosition = modelMatrix * instMat * vec4(position, 1.0);
      gl_Position = projectionMatrix * viewMatrix * worldPosition;
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform float uTilt;
    uniform float uTime;
    uniform float uPatternId;
    uniform vec3 uRoofDark;
    uniform vec3 uRoofLight;
    uniform vec3 uAccent1;
    uniform vec3 uAccent2;
    uniform vec3 uOutlineColor;
    uniform float uOutlineStrength;

    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying float vHeight;
    varying float vSeed;
    varying float vIsDark;
    varying vec3 vLocalPos;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      // Normalized vertical coordinate from top (1.0 near y=0 roof) to bottom (0.0 at -height)
      float yNorm = clamp(vLocalPos.y + 0.5, 0.0, 1.0);
      // World-space vertical coordinate in module units from top (0.0) downward to vHeight
      float yDepth = (1.0 - yNorm) * vHeight;

      // Directional sun + sky lighting across the 4 vertical wall faces
      vec3 sunDir = normalize(vec3(0.55, 0.65, 0.52));
      float ndotl = dot(normalize(vNormal), sunDir);
      float faceLight = clamp(0.68 + 0.32 * ndotl, 0.35, 1.12);

      // Fake vertical ambient occlusion gradient (lighter near y=0, darker deeper down)
      float verticalGrad = mix(0.46, 1.02, pow(yNorm, 0.65));

      vec3 col = vColor * faceLight * verticalGrad;

      // Edge distances in UV space (for outlines, trims, and bevels)
      float edgeX = min(vUv.x, 1.0 - vUv.x);
      float edgeY = min(vUv.y, 1.0 - vUv.y);

      int pat = int(uPatternId + 0.5);

      if (pat == 0) {
        // 0: Sunlit Courtyard — terracotta & limestone masonry + recessed arches + warm bounce
        float storyY = fract(yDepth * 1.15);
        float archX = abs(vUv.x - 0.5) * 2.0;
        float archRadius = sqrt(archX * archX + max(0.0, storyY - 0.35) * max(0.0, storyY - 0.35) * 2.2);
        if (vIsDark > 0.5 && vHeight > 1.2 && archRadius < 0.48 && storyY > 0.15 && storyY < 0.78) {
          col *= 0.52;
        }
        // Horizontal limestone course lines
        float course = smoothstep(0.04, 0.0, abs(fract(yDepth * 2.0) - 0.5));
        col = mix(col, uRoofLight * 0.85, course * 0.16);
        // Warm bounce light near courtyard floor
        col += uAccent1 * (1.0 - yNorm) * 0.14;
      } else if (pat == 1) {
        // 1: Neon Night — dark glass walls, lit window rows, cyan/magenta edge trim
        col = vColor * mix(0.45, 0.95, yNorm) * (0.75 + 0.25 * ndotl);
        if (vIsDark > 0.5) {
          vec2 winGrid = vec2(vUv.x * 3.0, yDepth * 2.6);
          vec2 winId = floor(winGrid);
          vec2 winUv = fract(winGrid);
          float winMask = step(0.22, winUv.x) * step(winUv.x, 0.78) *
                          step(0.25, winUv.y) * step(winUv.y, 0.75);
          float rnd = hash21(winId + floor(vSeed * 37.0));
          if (winMask > 0.5 && rnd > 0.38 && yNorm < 0.93 && yNorm > 0.08) {
            vec3 neonCol = mix(uAccent1, uAccent2, step(0.68, rnd));
            col = mix(col, neonCol, 0.88);
          }
          // Cyan/magenta vertical corner trim and roof collar glow
          float cornerTrim = smoothstep(0.07, 0.01, edgeX);
          float topCollar = smoothstep(0.06, 0.0, abs(yDepth - 0.18));
          vec3 trimCol = mix(uAccent1, uAccent2, step(0.5, vSeed));
          col = mix(col, trimCol, max(cornerTrim * 0.55, topCollar * 0.75) * uTilt);
        }
      } else if (pat == 2) {
        // 2: Pixel Voxel — stepped 1-unit terraces, crisp voxel bevels, quantized flat shading
        float flatFace = ndotl > 0.2 ? 1.06 : (ndotl > -0.2 ? 0.84 : 0.62);
        col = vColor * flatFace * mix(0.6, 1.0, floor(yNorm * 5.0) / 5.0);
        float voxelY = fract(yDepth * 2.0);
        float voxelX = fract(vUv.x * 2.0);
        float bevel = step(0.88, voxelY) + step(voxelX, 0.08);
        col = mix(col, col * 1.25, clamp(bevel, 0.0, 1.0) * 0.35);
      } else if (pat == 3) {
        // 3: Anime Town — cel-shaded 2-band walls, warm plaster + teal trim, dark ink outlines
        float celBand = ndotl > 0.05 ? 1.04 : 0.68;
        col = vColor * celBand * mix(0.72, 1.0, yNorm);
        if (vIsDark > 0.5) {
          // Teal horizontal roof trim & warm window shutters
          float trimBand = smoothstep(0.05, 0.0, abs(yDepth - 0.24));
          col = mix(col, uAccent1, trimBand * 0.85);
          vec2 wUv = fract(vec2(vUv.x * 2.0, yDepth * 1.4));
          float wBox = step(0.28, wUv.x) * step(wUv.x, 0.72) * step(0.25, wUv.y) * step(wUv.y, 0.72);
          if (wBox > 0.5 && yDepth > 0.45) {
            col = mix(col, uRoofDark, 0.65);
          }
        }
      } else if (pat == 4) {
        // 4: Brutalist Slab — board-formed concrete, deep slit windows, stark shadow contrast
        float starkFace = ndotl > 0.1 ? 1.08 : (ndotl > -0.15 ? 0.72 : 0.44);
        float boardRibs = 0.94 + 0.06 * sin(yDepth * 18.0);
        col = vColor * starkFace * boardRibs * verticalGrad;
        if (vIsDark > 0.5) {
          float slitX = abs(fract(vUv.x * 2.0) - 0.5);
          float slitY = fract(yDepth * 1.25);
          if (slitX < 0.09 && slitY > 0.2 && slitY < 0.82 && yNorm < 0.92) {
            col *= 0.22;
          }
        }
      } else if (pat == 5) {
        // 5: Botanical Terrarium — layered soil strata, mossy stone sides, glass-edge highlights
        float strata = sin(yDepth * 4.5 + vSeed * 4.0) * 0.5 + 0.5;
        vec3 soilCol = mix(vColor, uAccent2 * 0.55, strata * 0.35);
        // Mossy top band near y=0
        float moss = smoothstep(0.45, 0.95, yNorm);
        col = mix(soilCol, uAccent1 * 0.75, moss * 0.45) * faceLight * verticalGrad;
        // Glass-edge highlight on corners
        float glassEdge = smoothstep(0.06, 0.0, edgeX);
        col += vec3(0.22, 0.3, 0.24) * glassEdge * uTilt;
      } else if (pat == 6) {
        // 6: Paper Diorama — layered cardstock edges, soft warm AO, zero specular
        float cardLayers = fract(yDepth * 3.5);
        float layerShadow = smoothstep(0.0, 0.22, cardLayers);
        float softDiffuse = 0.78 + 0.22 * ndotl;
        col = vColor * softDiffuse * mix(0.62, 1.0, yNorm) * (0.82 + 0.18 * layerShadow);
      } else if (pat == 7) {
        // 7: Circuit Board — copper side traces, matte solder-mask walls, gold edge pads
        col = vColor * faceLight * verticalGrad;
        float traceX = abs(fract(vUv.x * 3.0 + floor(yDepth * 2.0) * 0.25) - 0.5);
        float traceMask = smoothstep(0.06, 0.02, traceX);
        float goldPad = step(0.86, yNorm) * step(0.25, fract(vUv.x * 4.0)) * step(fract(vUv.x * 4.0), 0.75);
        col = mix(col, uAccent2, traceMask * 0.55 * uTilt);
        col = mix(col, uAccent1, goldPad * 0.85 * uTilt);
      }

      // Tilt-faded ink outlines along vertical & horizontal module boundaries
      float outlineWidth = (0.035 + 0.045 * uOutlineStrength) * uTilt;
      float edgeMask = 1.0 - smoothstep(0.0, max(0.001, outlineWidth), min(edgeX, edgeY * vHeight));
      col = mix(col, uOutlineColor, edgeMask * uOutlineStrength * uTilt);

      // Gate wall contrast by uTilt so at tilt === 0 side walls degenerate cleanly into roof color
      vec3 flatRoofCol = vIsDark > 0.5 ? uRoofDark : uRoofLight;
      vec3 finalCol = mix(flatRoofCol, col, uTilt);

      gl_FragColor = vec4(finalCol, 1.0);
    }
  `;

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    toneMapped: false,
  });

  return {
    material,
    updateTheme(theme: ThemePreset) {
      uniforms.uPatternId.value = theme.shaderPattern;
      uniforms.uRoofDark.value.set(theme.roofDark);
      uniforms.uRoofLight.value.set(theme.roofLight);
      uniforms.uAccent1.value.set(theme.accentPrimary);
      uniforms.uAccent2.value.set(theme.accentSecondary);
      uniforms.uOutlineColor.value.set(theme.outlineColor);
      uniforms.uOutlineStrength.value = theme.outlineStrength;
    },
    updateTilt(tilt: number, time: number) {
      uniforms.uTilt.value = tilt;
      uniforms.uTime.value = time;
    },
  };
}
