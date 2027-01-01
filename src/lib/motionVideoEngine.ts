export type MotionEffectType =
  | 'particles'
  | 'rain'
  | 'bokeh'
  | 'starfield'
  | 'grid'
  | 'waves'
  | 'aurora'
  | 'sunburst'
  | 'minimal';

export type MotionCameraType =
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'drift';

export type MotionTextAnim = 'fade' | 'slide-up' | 'zoom' | 'typewriter';

export interface MotionScene {
  id: string;
  durationSec: number;
  headline: string;
  subtitle: string;
  kicker?: string;
  narration?: string;
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  accentColor: string;
  textColor: string;
  effect: MotionEffectType;
  camera: MotionCameraType;
  textAnimation: MotionTextAnim;
}

export interface MotionVideoPlan {
  title: string;
  style: string;
  aspectRatio: '16:9' | '9:16';
  totalDurationSec: number;
  scenes: MotionScene[];
  voiceoverScript?: string;
}

export interface ActiveSceneLookup {
  sceneIndex: number;
  scene: MotionScene;
  nextScene: MotionScene | null;
  localTimeSec: number;
  localProgress: number;
  crossfadeAlpha: number;
}

const VALID_EFFECTS: MotionEffectType[] = [
  'particles',
  'rain',
  'bokeh',
  'starfield',
  'grid',
  'waves',
  'aurora',
  'sunburst',
  'minimal',
];

const VALID_CAMERAS: MotionCameraType[] = [
  'zoom-in',
  'zoom-out',
  'pan-left',
  'pan-right',
  'drift',
];

const VALID_TEXT_ANIMS: MotionTextAnim[] = ['fade', 'slide-up', 'zoom', 'typewriter'];

function safeHex(input: unknown, fallback: string): string {
  if (typeof input === 'string' && /^#[0-9a-fA-F]{6}$/.test(input.trim())) {
    return input.trim();
  }
  return fallback;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function seededRandom(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function computeCameraTransform(
  camera: MotionCameraType,
  progress: number
): { scale: number; translateX: number; translateY: number } {
  const t = clamp(progress, 0, 1);
  // Smooth ease-in-out
  const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  switch (camera) {
    case 'zoom-in':
      return { scale: 1 + eased * 0.14, translateX: 0, translateY: -eased * 0.015 };
    case 'zoom-out':
      return { scale: 1.14 - eased * 0.14, translateX: 0, translateY: (1 - eased) * 0.015 };
    case 'pan-left':
      return { scale: 1.08, translateX: (0.5 - eased) * 0.06, translateY: 0 };
    case 'pan-right':
      return { scale: 1.08, translateX: (eased - 0.5) * 0.06, translateY: 0 };
    case 'drift':
    default:
      return {
        scale: 1.04 + Math.sin(eased * Math.PI) * 0.05,
        translateX: Math.sin(eased * Math.PI * 1.5) * 0.02,
        translateY: Math.cos(eased * Math.PI) * 0.018,
      };
  }
}

export function normalizeMotionVideoPlan(
  raw: any,
  fallbackPrompt: string,
  totalDurationSec: number,
  aspectRatio: '16:9' | '9:16'
): MotionVideoPlan {
  const safeTotal = clamp(Math.round(Number(totalDurationSec) || 8), 4, 30);
  const rawScenes: any[] = Array.isArray(raw?.scenes) && raw.scenes.length > 0 ? raw.scenes : [];

  const defaultPalettes = [
    { start: '#0f172a', mid: '#1e1b4b', end: '#31102f', accent: '#ef4444' },
    { start: '#09090b', mid: '#1f1629', end: '#0f293a', accent: '#f43f5e' },
    { start: '#18181b', mid: '#3b0764', end: '#1e293b', accent: '#fb7185' },
  ];

  const scenesSource = rawScenes.slice(0, 6);
  const initialDurations = scenesSource.map((s) => Math.max(1.5, Number(s?.durationSec) || 3));
  const rawSum = initialDurations.reduce((a, b) => a + b, 0) || 1;

  const scenes: MotionScene[] =
    scenesSource.length > 0
      ? scenesSource.map((s, idx) => {
          const pal = defaultPalettes[idx % defaultPalettes.length];
          const effect = VALID_EFFECTS.includes(s?.effect) ? (s.effect as MotionEffectType) : 'particles';
          const camera = VALID_CAMERAS.includes(s?.camera) ? (s.camera as MotionCameraType) : 'zoom-in';
          const textAnimation = VALID_TEXT_ANIMS.includes(s?.textAnimation)
            ? (s.textAnimation as MotionTextAnim)
            : 'slide-up';

          return {
            id: `scene-${idx + 1}`,
            durationSec: Math.round(((initialDurations[idx] / rawSum) * safeTotal) * 100) / 100,
            headline: typeof s?.headline === 'string' && s.headline.trim()
              ? s.headline.trim().slice(0, 64)
              : fallbackPrompt.slice(0, 48),
            subtitle: typeof s?.subtitle === 'string' ? s.subtitle.trim().slice(0, 120) : '',
            kicker: typeof s?.kicker === 'string' ? s.kicker.trim().slice(0, 28) : undefined,
            narration: typeof s?.narration === 'string' ? s.narration.trim().slice(0, 220) : undefined,
            bgStart: safeHex(s?.bgStart, pal.start),
            bgMid: safeHex(s?.bgMid, pal.mid),
            bgEnd: safeHex(s?.bgEnd, pal.end),
            accentColor: safeHex(s?.accentColor, pal.accent),
            textColor: safeHex(s?.textColor, '#ffffff'),
            effect,
            camera,
            textAnimation,
          };
        })
      : [
          {
            id: 'scene-1',
            durationSec: safeTotal,
            headline: fallbackPrompt.trim().slice(0, 52) || 'Untitled Motion Video',
            subtitle: 'Created with AIM VIDEO STUDIO',
            bgStart: defaultPalettes[0].start,
            bgMid: defaultPalettes[0].mid,
            bgEnd: defaultPalettes[0].end,
            accentColor: defaultPalettes[0].accent,
            textColor: '#ffffff',
            effect: 'aurora',
            camera: 'zoom-in',
            textAnimation: 'slide-up',
          },
        ];

  // Fix rounding drift on last scene so total matches exactly
  const sumExceptLast = scenes.slice(0, -1).reduce((acc, s) => acc + s.durationSec, 0);
  scenes[scenes.length - 1].durationSec = Math.max(1, Math.round((safeTotal - sumExceptLast) * 100) / 100);

  const combinedNarration =
    typeof raw?.voiceoverScript === 'string' && raw.voiceoverScript.trim()
      ? raw.voiceoverScript.trim()
      : scenes
          .map((s) => s.narration || '')
          .filter(Boolean)
          .join(' ');

  return {
    title: typeof raw?.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 80) : fallbackPrompt.slice(0, 52),
    style: typeof raw?.style === 'string' && raw.style.trim() ? raw.style.trim() : 'Cinematic',
    aspectRatio,
    totalDurationSec: safeTotal,
    scenes,
    voiceoverScript: combinedNarration || undefined,
  };
}

export function findActiveScene(plan: MotionVideoPlan, timeSec: number): ActiveSceneLookup {
  const clamped = clamp(timeSec, 0, Math.max(0.001, plan.totalDurationSec));
  let cursor = 0;

  for (let i = 0; i < plan.scenes.length; i += 1) {
    const scene = plan.scenes[i];
    const end = cursor + scene.durationSec;
    const isLast = i === plan.scenes.length - 1;
    if (clamped < end || isLast) {
      const localTimeSec = clamp(clamped - cursor, 0, scene.durationSec);
      const localProgress = clamp(localTimeSec / Math.max(0.001, scene.durationSec), 0, 1);
      const transitionDur = Math.min(0.45, scene.durationSec * 0.25);
      const timeRemaining = scene.durationSec - localTimeSec;
      const nextScene = !isLast ? plan.scenes[i + 1] : null;
      const crossfadeAlpha =
        nextScene && timeRemaining < transitionDur ? clamp(1 - timeRemaining / transitionDur, 0, 1) : 0;

      return {
        sceneIndex: i,
        scene,
        nextScene,
        localTimeSec,
        localProgress,
        crossfadeAlpha,
      };
    }
    cursor = end;
  }

  return {
    sceneIndex: 0,
    scene: plan.scenes[0],
    nextScene: null,
    localTimeSec: 0,
    localProgress: 0,
    crossfadeAlpha: 0,
  };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 239;
  const g = parseInt(clean.slice(2, 4), 16) || 68;
  const b = parseInt(clean.slice(4, 6), 16) || 68;
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, 3);
}

function drawAtmosphericEffect(
  ctx: CanvasRenderingContext2D,
  scene: MotionScene,
  width: number,
  height: number,
  timeSec: number,
  seed: number
) {
  const rand = seededRandom(seed);
  ctx.save();

  switch (scene.effect) {
    case 'aurora': {
      for (let i = 0; i < 3; i += 1) {
        const yBase = height * (0.28 + i * 0.22);
        const amp = height * 0.08;
        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += Math.max(24, Math.floor(width / 24))) {
          const wave =
            Math.sin(x * 0.004 + timeSec * (0.8 + i * 0.25) + i * 2) * amp +
            Math.cos(x * 0.0025 - timeSec * 0.5) * (amp * 0.5);
          ctx.lineTo(x, yBase + wave);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, yBase - amp, 0, height);
        grad.addColorStop(0, hexToRgba(i === 1 ? scene.accentColor : scene.bgEnd, 0.22 - i * 0.04));
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fill();
      }
      break;
    }
    case 'rain': {
      ctx.strokeStyle = hexToRgba('#ffffff', 0.22);
      ctx.lineWidth = Math.max(1.2, width * 0.0014);
      const count = 90;
      for (let i = 0; i < count; i += 1) {
        const x0 = rand() * width;
        const speed = 380 + rand() * 320;
        const len = 18 + rand() * 28;
        const y = ((rand() * height + timeSec * speed) % (height + len)) - len;
        const x = (x0 + (y * 0.08)) % width;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - len * 0.14, y + len);
        ctx.stroke();
      }
      break;
    }
    case 'bokeh': {
      const count = 18;
      for (let i = 0; i < count; i += 1) {
        const cx = ((rand() * width + Math.sin(timeSec * 0.35 + i) * 35) + width) % width;
        const cy = ((rand() * height + Math.cos(timeSec * 0.28 + i * 1.4) * 28) + height) % height;
        const r = Math.min(width, height) * (0.04 + rand() * 0.09);
        const alpha = 0.07 + Math.sin(timeSec * 0.9 + i) * 0.03;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        const color = i % 2 === 0 ? scene.accentColor : '#ffffff';
        grad.addColorStop(0, hexToRgba(color, alpha * 1.5));
        grad.addColorStop(1, hexToRgba(color, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'starfield': {
      const count = 110;
      for (let i = 0; i < count; i += 1) {
        const angle = rand() * Math.PI * 2;
        const baseDist = rand();
        const dist = ((baseDist + timeSec * 0.08) % 1) * Math.max(width, height) * 0.65;
        const x = width / 2 + Math.cos(angle) * dist;
        const y = height / 2 + Math.sin(angle) * dist;
        const size = 1 + (dist / (width * 0.65)) * 2.5;
        const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(timeSec * 2 + i));
        ctx.fillStyle = hexToRgba(i % 5 === 0 ? scene.accentColor : '#ffffff', twinkle * 0.85);
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'grid': {
      const horizonY = height * 0.56;
      ctx.strokeStyle = hexToRgba(scene.accentColor, 0.28);
      ctx.lineWidth = Math.max(1, width * 0.0012);
      // Perspective vertical lines
      for (let i = -8; i <= 8; i += 1) {
        ctx.beginPath();
        ctx.moveTo(width / 2 + i * width * 0.03, horizonY);
        ctx.lineTo(width / 2 + i * width * 0.16, height);
        ctx.stroke();
      }
      // Scrolling horizontal lines
      for (let i = 0; i < 10; i += 1) {
        const p = ((i / 10) + (timeSec * 0.28) % 0.1) % 1;
        const y = horizonY + Math.pow(p, 1.9) * (height - horizonY);
        ctx.globalAlpha = 0.15 + p * 0.45;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'waves': {
      for (let layer = 0; layer < 4; layer += 1) {
        const yBase = height * (0.62 + layer * 0.09);
        const amp = height * (0.03 + layer * 0.008);
        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += Math.max(16, Math.floor(width / 40))) {
          const y = yBase + Math.sin(x * 0.008 + timeSec * (1.2 + layer * 0.3) + layer) * amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = hexToRgba(layer % 2 === 0 ? scene.accentColor : '#ffffff', 0.12 - layer * 0.015);
        ctx.fill();
      }
      break;
    }
    case 'sunburst': {
      const cx = width / 2;
      const cy = height * 0.42;
      const maxR = Math.hypot(width, height) * 0.7;
      const rays = 14;
      ctx.translate(cx, cy);
      ctx.rotate(timeSec * 0.08);
      for (let i = 0; i < rays; i += 1) {
        const a0 = (i / rays) * Math.PI * 2;
        const a1 = a0 + (Math.PI / rays) * 0.55;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, maxR, a0, a1);
        ctx.closePath();
        ctx.fillStyle = hexToRgba(scene.accentColor, 0.08);
        ctx.fill();
      }
      break;
    }
    case 'particles': {
      const count = 48;
      for (let i = 0; i < count; i += 1) {
        const x = ((rand() * width + Math.sin(timeSec * 0.5 + i) * 24) + width) % width;
        const y = ((rand() * height - timeSec * (18 + rand() * 32)) % height + height) % height;
        const r = 1.5 + rand() * 3.8;
        const alpha = 0.25 + 0.45 * Math.abs(Math.sin(timeSec * 1.4 + i));
        ctx.fillStyle = hexToRgba(i % 3 === 0 ? scene.accentColor : '#ffffff', alpha);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'minimal':
    default:
      break;
  }

  ctx.restore();
}

function drawSingleScene(
  ctx: CanvasRenderingContext2D,
  scene: MotionScene,
  width: number,
  height: number,
  localTimeSec: number,
  localProgress: number,
  sceneIndex: number,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);

  const cam = computeCameraTransform(scene.camera, localProgress);
  ctx.save();
  ctx.translate(width / 2 + cam.translateX * width, height / 2 + cam.translateY * height);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-width / 2, -height / 2);

  // Rich diagonal gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, scene.bgStart);
  bg.addColorStop(0.52, scene.bgMid);
  bg.addColorStop(1, scene.bgEnd);
  ctx.fillStyle = bg;
  ctx.fillRect(-width * 0.1, -height * 0.1, width * 1.2, height * 1.2);

  // Ambient glowing spotlight behind subject
  const glowX = width * (0.5 + Math.sin(localTimeSec * 0.4 + sceneIndex) * 0.18);
  const glowY = height * (0.44 + Math.cos(localTimeSec * 0.35 + sceneIndex) * 0.1);
  const glowR = Math.max(width, height) * 0.48;
  const glow = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, glowR);
  glow.addColorStop(0, hexToRgba(scene.accentColor, 0.28));
  glow.addColorStop(0.6, hexToRgba(scene.accentColor, 0.06));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  drawAtmosphericEffect(ctx, scene, width, height, localTimeSec, (sceneIndex + 1) * 9973);
  ctx.restore();

  // Subtle vignette for cinema contrast
  const vig = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.28,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // Kinetic Typography (keep frame 0 readable for crisp thumbnails)
  const enterT = clamp(localTimeSec / 0.55, 0, 1);
  const easedEnter = 1 - Math.pow(1 - enterT, 3);
  let textAlpha = alpha;
  let offsetY = 0;
  let textScale = 1;
  let headlineText = scene.headline;

  if (scene.textAnimation === 'fade') {
    textAlpha *= 0.72 + easedEnter * 0.28;
  } else if (scene.textAnimation === 'slide-up') {
    textAlpha *= 0.72 + easedEnter * 0.28;
    offsetY = (1 - easedEnter) * height * 0.035;
  } else if (scene.textAnimation === 'zoom') {
    textAlpha *= 0.72 + easedEnter * 0.28;
    textScale = 0.92 + easedEnter * 0.08;
  } else if (scene.textAnimation === 'typewriter') {
    const chars = Math.max(1, Math.round(scene.headline.length * clamp(localTimeSec / Math.min(1.4, scene.durationSec * 0.5), 0, 1)));
    headlineText = scene.headline.slice(0, chars);
  }

  ctx.save();
  ctx.globalAlpha = clamp(textAlpha, 0, 1);
  ctx.translate(width / 2, height / 2 + offsetY);
  ctx.scale(textScale, textScale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const isVertical = height > width;
  const maxTextWidth = width * (isVertical ? 0.82 : 0.76);
  const headlineSize = Math.round(Math.min(width, height) * (isVertical ? 0.088 : 0.095));
  const subtitleSize = Math.round(headlineSize * 0.36);

  // Accent bar / kicker
  if (scene.kicker) {
    const kickerSize = Math.round(subtitleSize * 0.78);
    ctx.font = `700 ${kickerSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = scene.accentColor;
    ctx.fillText(scene.kicker.toUpperCase(), 0, -headlineSize * 1.18);
  } else {
    ctx.fillStyle = scene.accentColor;
    const barW = Math.round(width * 0.06);
    ctx.fillRect(-barW / 2, -headlineSize * 1.05, barW, Math.max(3, Math.round(height * 0.0055)));
  }

  // Main Headline
  ctx.font = `800 ${headlineSize}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillStyle = scene.textColor;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;

  const lines = wrapLines(ctx, headlineText, maxTextWidth);
  const lineH = headlineSize * 1.14;
  const blockStartY = -((lines.length - 1) * lineH) / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, 0, blockStartY + idx * lineH);
  });

  // Subtitle
  if (scene.subtitle) {
    ctx.shadowBlur = 10;
    ctx.font = `500 ${subtitleSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = hexToRgba(scene.textColor, 0.88);
    const subLines = wrapLines(ctx, scene.subtitle, maxTextWidth * 0.92).slice(0, 2);
    const subStartY = blockStartY + lines.length * lineH + subtitleSize * 0.55;
    subLines.forEach((sLine, idx) => {
      ctx.fillText(sLine, 0, subStartY + idx * (subtitleSize * 1.32));
    });
  }

  ctx.restore();
  ctx.restore();
}

export function renderMotionFrame(
  ctx: CanvasRenderingContext2D,
  plan: MotionVideoPlan,
  width: number,
  height: number,
  timeSec: number
): void {
  ctx.clearRect(0, 0, width, height);
  const lookup = findActiveScene(plan, timeSec);

  drawSingleScene(
    ctx,
    lookup.scene,
    width,
    height,
    lookup.localTimeSec,
    lookup.localProgress,
    lookup.sceneIndex,
    1
  );

  if (lookup.nextScene && lookup.crossfadeAlpha > 0) {
    drawSingleScene(
      ctx,
      lookup.nextScene,
      width,
      height,
      lookup.crossfadeAlpha * 0.45,
      lookup.crossfadeAlpha * 0.1,
      lookup.sceneIndex + 1,
      lookup.crossfadeAlpha
    );
  }

  // Thin crisp timeline progress bar at very bottom
  const progress = clamp(timeSec / Math.max(0.001, plan.totalDurationSec), 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(0, height - 4, width, 4);
  ctx.fillStyle = lookup.scene.accentColor || '#ef4444';
  ctx.fillRect(0, height - 4, width * progress, 4);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function recordMotionVideoWebm(
  plan: MotionVideoPlan,
  options: {
    fps?: number;
    voiceoverBase64?: string;
    onProgress?: (percent: number, label: string) => void;
  } = {}
): Promise<{ blob: Blob; url: string; durationSec: number; mimeType: string; width: number; height: number }> {
  const width = plan.aspectRatio === '9:16' ? 720 : 1280;
  const height = plan.aspectRatio === '9:16' ? 1280 : 720;
  const fps = options.fps ?? 30;
  const durationSec = Math.max(2, plan.totalDurationSec);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas renderer in this browser.');
  }

  // Render initial frame so stream starts crisp
  renderMotionFrame(ctx, plan, width, height, 0);

  const canvasStream = canvas.captureStream(fps);
  let audioCtx: AudioContext | null = null;
  let audioSource: AudioBufferSourceNode | null = null;
  const tracks = [...canvasStream.getVideoTracks()];

  if (options.voiceoverBase64) {
    try {
      const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext;
      audioCtx = new AudioContextCtor();
      const decoded = await audioCtx.decodeAudioData(base64ToArrayBuffer(options.voiceoverBase64));
      const dest = audioCtx.createMediaStreamDestination();
      audioSource = audioCtx.createBufferSource();
      audioSource.buffer = decoded;
      audioSource.connect(dest);
      tracks.push(...dest.stream.getAudioTracks());
    } catch {
      // Proceed silently with video-only if audio decode fails
      audioCtx?.close().catch(() => {});
      audioCtx = null;
    }
  }

  const combined = new MediaStream(tracks);
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm',
  ];
  const mimeType = candidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || 'video/webm';

  const recorder = new MediaRecorder(combined, {
    mimeType,
    videoBitsPerSecond: 3_200_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise((resolve, reject) => {
    let finished = false;
    recorder.onerror = () => {
      if (finished) return;
      finished = true;
      audioCtx?.close().catch(() => {});
      reject(new Error('Browser video recording failed.'));
    };

    recorder.onstop = () => {
      if (finished) return;
      finished = true;
      audioCtx?.close().catch(() => {});
      const blob = new Blob(chunks, { type: mimeType.split(';')[0] || 'video/webm' });
      const url = URL.createObjectURL(blob);
      options.onProgress?.(100, 'Video ready!');
      resolve({ blob, url, durationSec, mimeType: blob.type, width, height });
    };

    recorder.start(200);
    if (audioSource && audioCtx) {
      audioCtx.resume().catch(() => {});
      audioSource.start(0);
    }

    const startTime = performance.now();
    const tick = () => {
      const elapsedSec = (performance.now() - startTime) / 1000;
      const clampedTime = Math.min(durationSec, elapsedSec);
      renderMotionFrame(ctx, plan, width, height, clampedTime);

      const lookup = findActiveScene(plan, clampedTime);
      const pct = Math.min(99, Math.round((clampedTime / durationSec) * 100));
      options.onProgress?.(
        pct,
        `Rendering scene ${lookup.sceneIndex + 1} of ${plan.scenes.length}… (${pct}%)`
      );

      if (elapsedSec < durationSec) {
        requestAnimationFrame(tick);
      } else {
        setTimeout(() => {
          try {
            audioSource?.stop();
          } catch {
            // ignore already stopped
          }
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        }, 120);
      }
    };

    requestAnimationFrame(tick);
  });
}
