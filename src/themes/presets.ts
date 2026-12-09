export type ThemeId =
  | 'sunlit-courtyard'
  | 'neon-night'
  | 'pixel-voxel'
  | 'anime-town'
  | 'brutalist-slab'
  | 'botanical-terrarium'
  | 'paper-diorama'
  | 'circuit-board';

export type ShaderPatternId =
  | 0 // Sunlit Courtyard (terracotta arches & warm bounce)
  | 1 // Neon Night (lit window bands & cyan/magenta edge trim)
  | 2 // Pixel Voxel (stepped voxel bricks & crisp bevels)
  | 3 // Anime Town (cel-shaded 2-band & dark ink outlines)
  | 4 // Brutalist Slab (board-formed concrete & deep slit windows)
  | 5 // Botanical Terrarium (soil strata, mossy sides & glass-edge highlights)
  | 6 // Paper Diorama (layered cardstock bands & warm AO)
  | 7; // Circuit Board (copper traces, solder mask & gold pads)

export interface ThemePreset {
  id: ThemeId;
  name: string;
  shaderPattern: ShaderPatternId;
  /** Unlit dark roof color (strictly enforced at y = 0) */
  roofDark: string;
  /** Unlit light roof color (strictly enforced at y = 0) */
  roofLight: string;
  /** Background canvas color around the board (matches roofLight at tilt=0) */
  canvasBg: string;
  /** Tilted atmosphere background tint */
  tiltBg: string;
  /** Primary wall colors for dark blocks */
  wallDarkPrimary: string;
  wallDarkSecondary: string;
  /** Wall color for light courtyard/plaza blocks */
  wallLight: string;
  /** Emissive or trim accent colors */
  accentPrimary: string;
  accentSecondary: string;
  /** Dark ink outline intensity (0..1) when tilted */
  outlineStrength: number;
  outlineColor: string;
  /** Base height range for dark data blocks */
  darkHeightRange: [number, number];
  /** Base height range for light courtyard blocks */
  lightHeightRange: [number, number];
  /** Height of quiet-zone border blocks */
  quietHeight: number;
  /** Whether heights snap to integer steps (e.g. Pixel Voxel) */
  quantizeStep: number;
  /** Prop density (0..1) */
  propDensity: number;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'sunlit-courtyard',
    name: 'Sunlit Courtyard',
    shaderPattern: 0,
    roofDark: '#231d19',
    roofLight: '#faf5eb',
    canvasBg: '#faf5eb',
    tiltBg: '#f2eadb',
    wallDarkPrimary: '#c86d51',
    wallDarkSecondary: '#d98a6c',
    wallLight: '#e6dcc8',
    accentPrimary: '#e09f67',
    accentSecondary: '#3b5249',
    outlineStrength: 0.15,
    outlineColor: '#231d19',
    darkHeightRange: [1.4, 4.4],
    lightHeightRange: [0.35, 0.85],
    quietHeight: 0.45,
    quantizeStep: 0,
    propDensity: 0.28,
  },
  {
    id: 'neon-night',
    name: 'Neon Night',
    shaderPattern: 1,
    roofDark: '#0b0e17',
    roofLight: '#e8f4ff',
    canvasBg: '#e8f4ff',
    tiltBg: '#d5e6f7',
    wallDarkPrimary: '#13192b',
    wallDarkSecondary: '#1c2540',
    wallLight: '#b8cde0',
    accentPrimary: '#00f0ff',
    accentSecondary: '#ff2a85',
    outlineStrength: 0.35,
    outlineColor: '#00f0ff',
    darkHeightRange: [1.8, 6.2],
    lightHeightRange: [0.3, 0.7],
    quietHeight: 0.35,
    quantizeStep: 0,
    propDensity: 0.32,
  },
  {
    id: 'pixel-voxel',
    name: 'Pixel Voxel',
    shaderPattern: 2,
    roofDark: '#141414',
    roofLight: '#f6f6f6',
    canvasBg: '#f6f6f6',
    tiltBg: '#ebebeb',
    wallDarkPrimary: '#363942',
    wallDarkSecondary: '#4c515e',
    wallLight: '#d4d7de',
    accentPrimary: '#f5b82e',
    accentSecondary: '#58b86c',
    outlineStrength: 0.4,
    outlineColor: '#141414',
    darkHeightRange: [1.0, 5.0],
    lightHeightRange: [0.5, 1.0],
    quietHeight: 0.5,
    quantizeStep: 1.0,
    propDensity: 0.26,
  },
  {
    id: 'anime-town',
    name: 'Anime Town',
    shaderPattern: 3,
    roofDark: '#1d2233',
    roofLight: '#fffaf0',
    canvasBg: '#fffaf0',
    tiltBg: '#f4ece0',
    wallDarkPrimary: '#f0d9b5',
    wallDarkSecondary: '#d97f6c',
    wallLight: '#e8dec8',
    accentPrimary: '#2a8c82',
    accentSecondary: '#f29cb8',
    outlineStrength: 0.85,
    outlineColor: '#1d2233',
    darkHeightRange: [1.5, 4.6],
    lightHeightRange: [0.4, 0.9],
    quietHeight: 0.45,
    quantizeStep: 0,
    propDensity: 0.34,
  },
  {
    id: 'brutalist-slab',
    name: 'Brutalist Slab',
    shaderPattern: 4,
    roofDark: '#181818',
    roofLight: '#efefef',
    canvasBg: '#efefef',
    tiltBg: '#e2e2e2',
    wallDarkPrimary: '#525252',
    wallDarkSecondary: '#6e6e6e',
    wallLight: '#cccccc',
    accentPrimary: '#999999',
    accentSecondary: '#383838',
    outlineStrength: 0.3,
    outlineColor: '#111111',
    darkHeightRange: [2.0, 6.5],
    lightHeightRange: [0.3, 0.7],
    quietHeight: 0.4,
    quantizeStep: 0.5,
    propDensity: 0.24,
  },
  {
    id: 'botanical-terrarium',
    name: 'Botanical Terrarium',
    shaderPattern: 5,
    roofDark: '#15241b',
    roofLight: '#f5f7f0',
    canvasBg: '#f5f7f0',
    tiltBg: '#e7ede0',
    wallDarkPrimary: '#3e5c47',
    wallDarkSecondary: '#634b35',
    wallLight: '#d4dccb',
    accentPrimary: '#78a865',
    accentSecondary: '#d46a4e',
    outlineStrength: 0.25,
    outlineColor: '#15241b',
    darkHeightRange: [1.3, 4.2],
    lightHeightRange: [0.4, 1.1],
    quietHeight: 0.55,
    quantizeStep: 0,
    propDensity: 0.38,
  },
  {
    id: 'paper-diorama',
    name: 'Paper Diorama',
    shaderPattern: 6,
    roofDark: '#1e1b18',
    roofLight: '#fbf8f1',
    canvasBg: '#fbf8f1',
    tiltBg: '#f2ece1',
    wallDarkPrimary: '#d8cbb8',
    wallDarkSecondary: '#c4b299',
    wallLight: '#ebe3d5',
    accentPrimary: '#b55d4c',
    accentSecondary: '#6c8074',
    outlineStrength: 0.45,
    outlineColor: '#3d352e',
    darkHeightRange: [1.2, 4.5],
    lightHeightRange: [0.35, 0.9],
    quietHeight: 0.4,
    quantizeStep: 0.25,
    propDensity: 0.25,
  },
  {
    id: 'circuit-board',
    name: 'Circuit Board',
    shaderPattern: 7,
    roofDark: '#0e1f18',
    roofLight: '#f2f6ee',
    canvasBg: '#f2f6ee',
    tiltBg: '#e2ebdc',
    wallDarkPrimary: '#174230',
    wallDarkSecondary: '#1f543d',
    wallLight: '#cad6c3',
    accentPrimary: '#d49b35',
    accentSecondary: '#c86432',
    outlineStrength: 0.35,
    outlineColor: '#d49b35',
    darkHeightRange: [0.9, 3.6],
    lightHeightRange: [0.3, 0.65],
    quietHeight: 0.35,
    quantizeStep: 0.25,
    propDensity: 0.35,
  },
];

export function getThemeById(id: ThemeId): ThemePreset {
  return THEME_PRESETS.find((t) => t.id === id) || THEME_PRESETS[0];
}

export function getNextTheme(currentId: ThemeId): ThemePreset {
  const idx = THEME_PRESETS.findIndex((t) => t.id === currentId);
  return THEME_PRESETS[(idx + 1) % THEME_PRESETS.length];
}
