import type { ExportSettings, StudioProject, TimelineClip } from '../types/studio';
import {
  buildCanvasFilterString,
  generateSrt,
  generateVtt,
  getResolutionDimensions,
} from './timelineEngine';
import { renderPresetWithDsp } from './audioEngine';

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function drawClipFrame(
  ctx: CanvasRenderingContext2D,
  clip: TimelineClip,
  canvasWidth: number,
  canvasHeight: number,
  mediaCache: Map<string, HTMLImageElement | HTMLVideoElement>,
  localTimeSec: number
): void {
  const progress = Math.max(0, Math.min(1, localTimeSec / Math.max(0.01, clip.duration)));
  let alpha = clip.transform.opacity;
  if (clip.fadeIn > 0 && localTimeSec < clip.fadeIn) {
    alpha *= Math.max(0, localTimeSec / clip.fadeIn);
  }
  if (clip.fadeOut > 0 && localTimeSec > clip.duration - clip.fadeOut) {
    alpha *= Math.max(0, (clip.duration - localTimeSec) / clip.fadeOut);
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  if (clip.type === 'text' && clip.text) {
    const t = clip.text;
    let offsetY = 0;
    let textScale = 1;
    let visibleText = t.content;
    const easeOut = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

    if (t.animation === 'fade' && localTimeSec > 0 && localTimeSec < 0.7) {
      ctx.globalAlpha *= Math.max(0.15, easeOut(localTimeSec / 0.7));
    } else if (t.animation === 'slide-up' && localTimeSec < 0.65) {
      const e = easeOut(localTimeSec / 0.65);
      offsetY = (1 - e) * 34;
      ctx.globalAlpha *= Math.max(0.15, e);
    } else if (t.animation === 'zoom' && localTimeSec < 0.7) {
      const e = easeOut(localTimeSec / 0.7);
      textScale = 0.78 + 0.22 * e;
      ctx.globalAlpha *= Math.max(0.2, e);
    } else if (t.animation === 'typewriter') {
      const count = Math.max(1, Math.floor(progress * t.content.length * 1.4));
      visibleText = t.content.slice(0, count);
    }

    const scaleFactor = canvasWidth / 1280;
    const fontSize = Math.max(18, Math.round(t.fontSize * scaleFactor));
    ctx.font = `${t.fontWeight} ${fontSize}px "${t.fontFamily}", Outfit, system-ui, sans-serif`;
    ctx.textAlign = t.align;
    ctx.textBaseline = 'middle';

    const baseX =
      t.align === 'left' ? canvasWidth * 0.08 : t.align === 'right' ? canvasWidth * 0.92 : canvasWidth * 0.5;
    const baseY = (t.positionY / 100) * canvasHeight + offsetY;

    if (textScale !== 1) {
      ctx.translate(baseX, baseY);
      ctx.scale(textScale, textScale);
      ctx.translate(-baseX, -baseY);
    }

    const lines = visibleText.split('\n');
    const lineH = fontSize * t.lineHeight;
    const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), 40);

    if (t.backgroundOpacity > 0) {
      ctx.save();
      ctx.globalAlpha *= t.backgroundOpacity;
      ctx.fillStyle = t.backgroundColor;
      const boxH = lines.length * lineH + fontSize * 0.55;
      const boxW = maxLineW + fontSize * 0.9;
      const boxX =
        t.align === 'left' ? baseX - fontSize * 0.45 : t.align === 'right' ? baseX - boxW + fontSize * 0.45 : baseX - boxW / 2;
      const boxY = baseY - boxH / 2;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, Math.max(8, fontSize * 0.22));
      ctx.fill();
      ctx.restore();
    }

    if (t.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 14 * scaleFactor;
      ctx.shadowOffsetY = 4 * scaleFactor;
    }

    lines.forEach((line, idx) => {
      const ly = baseY + (idx - (lines.length - 1) / 2) * lineH;
      if (t.outlineWidth > 0) {
        ctx.strokeStyle = t.outlineColor;
        ctx.lineWidth = t.outlineWidth * scaleFactor * 2;
        ctx.strokeText(line, baseX, ly);
      }
      ctx.fillStyle = t.color;
      ctx.fillText(line, baseX, ly);
    });

    ctx.restore();
    return;
  }

  if ((clip.type === 'image' || clip.type === 'video') && clip.url) {
    const el = mediaCache.get(clip.url);
    const isReady =
      el instanceof HTMLVideoElement
        ? el.readyState >= 2 && el.videoWidth > 0
        : el instanceof HTMLImageElement
          ? el.complete && el.naturalWidth > 0
          : false;
    if (el && isReady) {
      ctx.filter = buildCanvasFilterString(clip.color, clip.effectPreset);

      // Apply transform & transitions
      let tx = (clip.transform.x / 100) * canvasWidth;
      let ty = (clip.transform.y / 100) * canvasHeight;
      let scale = clip.transform.scale;

      if (clip.transitionIn === 'zoom' && localTimeSec < 0.7) {
        scale *= 1.15 - 0.15 * (localTimeSec / 0.7);
      }
      if (clip.transitionIn === 'slide-left' && localTimeSec < 0.6) {
        tx += (1 - localTimeSec / 0.6) * canvasWidth * 0.25;
      }
      if (clip.transitionIn === 'slide-right' && localTimeSec < 0.6) {
        tx -= (1 - localTimeSec / 0.6) * canvasWidth * 0.25;
      }
      if (clip.effectPreset === 'camera-shake') {
        tx += Math.sin(localTimeSec * 36) * 5;
        ty += Math.cos(localTimeSec * 29) * 4;
      }

      // Masking
      if (clip.transform.maskShape === 'circle') {
        ctx.beginPath();
        const r = Math.min(canvasWidth, canvasHeight) * 0.42;
        ctx.arc(canvasWidth / 2, canvasHeight / 2, r, 0, Math.PI * 2);
        ctx.clip();
      } else if (clip.transform.maskShape === 'rounded') {
        ctx.beginPath();
        ctx.roundRect(canvasWidth * 0.06, canvasHeight * 0.06, canvasWidth * 0.88, canvasHeight * 0.88, 36);
        ctx.clip();
      } else if (clip.transform.maskShape === 'cinema') {
        const bar = canvasHeight * 0.11;
        ctx.beginPath();
        ctx.rect(0, bar, canvasWidth, canvasHeight - bar * 2);
        ctx.clip();
      }

      ctx.translate(canvasWidth / 2 + tx, canvasHeight / 2 + ty);
      ctx.rotate((clip.transform.rotation * Math.PI) / 180);
      ctx.scale(clip.transform.flipH ? -scale : scale, clip.transform.flipV ? -scale : scale);

      const srcW = el instanceof HTMLVideoElement ? el.videoWidth || 1280 : el.naturalWidth || 1280;
      const srcH = el instanceof HTMLVideoElement ? el.videoHeight || 720 : el.naturalHeight || 720;

      const cropX = (clip.transform.cropLeft / 100) * srcW;
      const cropY = (clip.transform.cropTop / 100) * srcH;
      const cropW = Math.max(10, srcW * (1 - (clip.transform.cropLeft + clip.transform.cropRight) / 100));
      const cropH = Math.max(10, srcH * (1 - (clip.transform.cropTop + clip.transform.cropBottom) / 100));

      const coverScale = Math.max(canvasWidth / cropW, canvasHeight / cropH);
      const drawW = cropW * coverScale;
      const drawH = cropH * coverScale;

      if (el instanceof HTMLVideoElement) {
        const targetTime = clip.freezeFrame
          ? clip.sourceOffset
          : Math.max(0, Math.min(el.duration || 10, clip.sourceOffset + localTimeSec * clip.speed));
        if (Math.abs(el.currentTime - targetTime) > 0.25 && !el.seeking) {
          el.currentTime = targetTime;
        }
      }

      ctx.drawImage(el, cropX, cropY, cropW, cropH, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.filter = 'none';

      // Vignette overlay
      if (clip.color.vignette > 0) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const grad = ctx.createRadialGradient(
          canvasWidth / 2,
          canvasHeight / 2,
          Math.min(canvasWidth, canvasHeight) * 0.3,
          canvasWidth / 2,
          canvasHeight / 2,
          Math.max(canvasWidth, canvasHeight) * 0.72
        );
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, clip.color.vignette / 110)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      }

      // Film grain / Light leak / RGB Split accents
      if (clip.color.grain > 0 || clip.effectPreset === 'film' || clip.effectPreset === 'vhs') {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const intensity = Math.max(clip.color.grain / 100, clip.effectPreset === 'vhs' ? 0.25 : 0.12);
        ctx.fillStyle = `rgba(255,255,255,${intensity * 0.08})`;
        for (let i = 0; i < 40; i += 1) {
          const rx = ((Math.sin(i * 91.7 + localTimeSec * 40) + 1) / 2) * canvasWidth;
          const ry = ((Math.cos(i * 47.3 + localTimeSec * 33) + 1) / 2) * canvasHeight;
          ctx.fillRect(rx, ry, 2, 2);
        }
      }

      if (clip.effectPreset === 'light-leaks') {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const leak = ctx.createRadialGradient(
          canvasWidth * 0.15,
          canvasHeight * 0.2,
          10,
          canvasWidth * 0.15,
          canvasHeight * 0.2,
          canvasWidth * 0.5
        );
        leak.addColorStop(0, 'rgba(220, 38, 38, 0.32)');
        leak.addColorStop(0.5, 'rgba(251, 146, 60, 0.16)');
        leak.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = leak;
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      }
    }
  }

  ctx.restore();
}

export function drawSubtitleCue(
  ctx: CanvasRenderingContext2D,
  text: string,
  canvasWidth: number,
  canvasHeight: number
) {
  if (!text.trim()) return;
  const scaleFactor = canvasWidth / 1280;
  const fontSize = Math.max(16, Math.round(28 * scaleFactor));
  ctx.save();
  ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const metrics = ctx.measureText(text);
  const padX = fontSize * 0.7;
  const boxW = Math.min(canvasWidth * 0.9, metrics.width + padX * 2);
  const boxH = fontSize * 1.75;
  const y = canvasHeight * 0.87;
  ctx.fillStyle = 'rgba(0,0,0,0.74)';
  ctx.beginPath();
  ctx.roundRect(canvasWidth / 2 - boxW / 2, y - boxH / 2, boxW, boxH, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, canvasWidth / 2, y, canvasWidth * 0.86);
  ctx.restore();
}

export async function exportProjectMedia(
  project: StudioProject,
  settings: ExportSettings,
  onProgress: (pct: number, stage: string) => void
): Promise<{ blob: Blob; filename: string; mimeType: string }> {
  const safeBase = settings.filename.replace(/[^a-zA-Z0-9_-]/g, '_') || 'video_studio_export';

  // Subtitle-only exports
  if (settings.format === 'srt') {
    onProgress(100, 'Generated SRT subtitle file.');
    const blob = new Blob([generateSrt(project.subtitles)], { type: 'text/plain;charset=utf-8' });
    return { blob, filename: `${safeBase}.srt`, mimeType: 'text/plain' };
  }
  if (settings.format === 'vtt') {
    onProgress(100, 'Generated WebVTT subtitle file.');
    const blob = new Blob([generateVtt(project.subtitles)], { type: 'text/vtt;charset=utf-8' });
    return { blob, filename: `${safeBase}.vtt`, mimeType: 'text/vtt' };
  }

  // Audio-only WAV export (real OfflineAudioContext synthesis + Noise Reduction & Audio Ducking DSP)
  if (settings.format === 'wav' || settings.format === 'mp3' || settings.audioOnly) {
    onProgress(35, 'Rendering audio mix with noise reduction & ducking...');
    const musicClip = project.clips.find((c) => c.type === 'audio' && c.audioPresetId);
    const preset = musicClip?.audioPresetId || 'cinematic-pulse';
    const voiceWindows = project.clips
      .filter((c) => c.trackId === 'track-vo' || c.name.toLowerCase().includes('voice'))
      .map((c) => ({ startSec: c.startTime, endSec: c.startTime + c.duration }));
    const duckWindows =
      voiceWindows.length > 0
        ? voiceWindows
        : project.subtitles.map((s) => ({ startSec: s.startSec, endSec: s.endSec }));

    const blob = await renderPresetWithDsp(
      preset,
      Math.min(30, Math.max(2, project.duration)),
      musicClip?.audio.noiseReduction || 0,
      Boolean(musicClip?.audio.ducking),
      { amountDb: -12, threshold: 0.12, attackMs: 35, releaseMs: 220 },
      duckWindows
    );
    onProgress(100, 'Audio file ready.');
    return { blob, filename: `${safeBase}.wav`, mimeType: 'audio/wav' };
  }

  // Real video rendering via HTML5 Canvas + MediaRecorder
  const dims = getResolutionDimensions(settings.resolution, settings.aspectRatio);
  const canvas = document.createElement('canvas');
  // Cap live canvas capture resolution slightly for smooth real-time encoding in browser
  const scaleDown = dims.width > 1280 ? 1280 / dims.width : 1;
  canvas.width = Math.round(dims.width * scaleDown);
  canvas.height = Math.round(dims.height * scaleDown);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not available in this browser.');

  // Preload media elements
  onProgress(10, 'Loading media assets...');
  const mediaCache = new Map<string, HTMLImageElement | HTMLVideoElement>();
  const uniqueUrls = Array.from(new Set(project.clips.map((c) => c.url).filter((u): u is string => Boolean(u))));

  for (const url of uniqueUrls) {
    const clip = project.clips.find((c) => c.url === url);
    if (clip?.type === 'video') {
      const vid = document.createElement('video');
      vid.crossOrigin = 'anonymous';
      vid.muted = true;
      vid.src = url;
      await new Promise<void>((resolve) => {
        vid.onloadeddata = () => resolve();
        vid.onerror = () => resolve();
        setTimeout(resolve, 2500);
      });
      mediaCache.set(url, vid);
    } else {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = url;
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
        setTimeout(resolve, 2500);
      });
      mediaCache.set(url, img);
    }
  }

  const preferredMime =
    settings.codec === 'vp8' && MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';

  const stream = canvas.captureStream(settings.fps);
  const recorder = new MediaRecorder(stream, {
    mimeType: preferredMime,
    videoBitsPerSecond: Math.max(800_000, settings.videoBitrateMbps * 1_000_000),
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const renderDuration = Math.min(20, Math.max(2, project.duration));
  const frameIntervalMs = Math.max(25, Math.round(1000 / Math.min(30, settings.fps)));

  onProgress(20, `Encoding ${canvas.width}x${canvas.height} WebM stream...`);

  const done = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
    recorder.onerror = () => reject(new Error('MediaRecorder encoding failed.'));
  });

  recorder.start();
  const startedAt = performance.now();

  while (true) {
    const elapsedSec = (performance.now() - startedAt) / 1000;
    if (elapsedSec >= renderDuration) break;

    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const active = project.clips
      .filter((c) => elapsedSec >= c.startTime && elapsedSec <= c.startTime + c.duration)
      .sort((a, b) => {
        const order: Record<string, number> = { image: 1, video: 2, text: 4 };
        return (order[a.type] || 2) - (order[b.type] || 2);
      });

    for (const clip of active) {
      drawClipFrame(ctx, clip, canvas.width, canvas.height, mediaCache, elapsedSec - clip.startTime);
    }

    if (settings.includeSubtitles) {
      const cue = project.subtitles.find((s) => elapsedSec >= s.startSec && elapsedSec <= s.endSec);
      if (cue) drawSubtitleCue(ctx, cue.text, canvas.width, canvas.height);
    }

    const pct = 20 + Math.min(76, Math.round((elapsedSec / renderDuration) * 76));
    onProgress(pct, `Rendering ${elapsedSec.toFixed(1)}s / ${renderDuration.toFixed(1)}s`);
    await new Promise((r) => setTimeout(r, frameIntervalMs));
  }

  recorder.stop();
  const blob = await done;
  onProgress(100, 'Export complete.');
  const ext = settings.format === 'mp4' ? 'webm' : settings.format === 'gif' ? 'webm' : 'webm';
  return { blob, filename: `${safeBase}.${ext}`, mimeType: 'video/webm' };
}
