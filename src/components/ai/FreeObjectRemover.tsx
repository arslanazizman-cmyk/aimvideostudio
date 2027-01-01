import { useEffect, useRef, useState } from 'react';
import { Download, Eraser, RotateCcw, Upload } from 'lucide-react';
import type { MediaAsset } from '../../types/studio';
import { countMaskedPixels, inpaintMaskedPixels } from '../../lib/objectInpaint';
import { downloadBlob } from '../../lib/studioExport';

interface FreeObjectRemoverProps {
  onAddMediaAsset: (asset: MediaAsset) => void;
  onStatus: (msg: string) => void;
}

export function FreeObjectRemover({ onAddMediaAsset, onStatus }: FreeObjectRemoverProps) {
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseImageDataRef = useRef<ImageData | null>(null);
  const maskRef = useRef<Uint8Array | null>(null);

  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [imgName, setImgName] = useState('cleaned_frame.png');
  const [dims, setDims] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [brushSize, setBrushSize] = useState(26);
  const [painting, setPainting] = useState(false);
  const [maskedCount, setMaskedCount] = useState(0);
  const [cleanedReady, setCleanedReady] = useState(false);
  const [processing, setProcessing] = useState(false);

  const redrawOverlay = () => {
    const canvas = displayCanvasRef.current;
    const base = baseImageDataRef.current;
    const mask = maskRef.current;
    if (!canvas || !base || !mask) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const frame = new ImageData(new Uint8ClampedArray(base.data), base.width, base.height);
    for (let i = 0; i < mask.length; i += 1) {
      if (mask[i] > 0) {
        const p = i * 4;
        frame.data[p] = Math.round(frame.data[p] * 0.45 + 220 * 0.55);
        frame.data[p + 1] = Math.round(frame.data[p + 1] * 0.45 + 38 * 0.55);
        frame.data[p + 2] = Math.round(frame.data[p + 2] * 0.45 + 38 * 0.55);
      }
    }
    ctx.putImageData(frame, 0, 0);
  };

  useEffect(() => {
    if (!imgSrc || !displayCanvasRef.current) return;
    const canvas = displayCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      const maxW = 720;
      const scale = img.width > maxW ? maxW / img.width : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(img, 0, 0, w, h);
      baseImageDataRef.current = ctx.getImageData(0, 0, w, h);
      maskRef.current = new Uint8Array(w * h);
      setDims({ w, h });
      setMaskedCount(0);
      setCleanedReady(false);
    };
    img.src = imgSrc;
  }, [imgSrc]);

  const paintAtEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = displayCanvasRef.current;
    const mask = maskRef.current;
    const base = baseImageDataRef.current;
    if (!canvas || !mask || !base) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const cx = Math.round((e.clientX - rect.left) * scaleX);
    const cy = Math.round((e.clientY - rect.top) * scaleY);
    const r = Math.max(4, Math.round(brushSize * scaleX * 0.65));
    const r2 = r * r;

    for (let dy = -r; dy <= r; dy += 1) {
      const y = cy + dy;
      if (y < 0 || y >= base.height) continue;
      for (let dx = -r; dx <= r; dx += 1) {
        if (dx * dx + dy * dy > r2) continue;
        const x = cx + dx;
        if (x < 0 || x >= base.width) continue;
        mask[y * base.width + x] = 1;
      }
    }

    redrawOverlay();
  };

  const handleApplyRemoval = () => {
    const base = baseImageDataRef.current;
    const mask = maskRef.current;
    if (!base || !mask) return;
    if (countMaskedPixels(mask) === 0) return;

    setProcessing(true);
    setTimeout(() => {
      const cleanedPixels = inpaintMaskedPixels(base.data, mask, base.width, base.height, 18);
      const nextBase = new ImageData(new Uint8ClampedArray(cleanedPixels), base.width, base.height);
      baseImageDataRef.current = nextBase;
      maskRef.current = new Uint8Array(base.width * base.height);
      setMaskedCount(0);
      setCleanedReady(true);
      setProcessing(false);
      redrawOverlay();
      onStatus('Object removed cleanly using free in-browser inpainting.');
    }, 20);
  };

  const handleClearMask = () => {
    if (!baseImageDataRef.current) return;
    maskRef.current = new Uint8Array(baseImageDataRef.current.width * baseImageDataRef.current.height);
    setMaskedCount(0);
    redrawOverlay();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex-1 min-w-[240px]">
          <h2 className="font-display text-xl font-bold text-neutral-950 dark:text-white">
            AI Object Remover
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            Free of cost — upload a photo or video frame, brush over any unwanted object, and remove it directly in your browser using boundary-diffusion inpainting.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold whitespace-nowrap shrink-0">
          Free · Local Processing
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold cursor-pointer studio-btn-press">
          <Upload className="w-3.5 h-3.5" /> Upload Image
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setImgName(f.name.replace(/\.[^.]+$/, '') + '_cleaned.png');
                setImgSrc(URL.createObjectURL(f));
              }
            }}
          />
        </label>

        {imgSrc && (
          <>
            <label className="flex items-center gap-2 text-neutral-700 dark:text-neutral-300">
              <span>Brush</span>
              <input
                type="range"
                min={8}
                max={64}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-28 studio-slider"
              />
              <span className="font-mono text-[11px] tabular-nums w-8">{brushSize}px</span>
            </label>
            <button
              type="button"
              onClick={handleClearMask}
              disabled={maskedCount === 0}
              className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 disabled:opacity-40 inline-flex items-center gap-1 hover:border-red-500"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear Mask
            </button>
            <button
              type="button"
              onClick={handleApplyRemoval}
              disabled={maskedCount === 0 || processing}
              className="px-4 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 font-semibold disabled:opacity-40 inline-flex items-center gap-1.5 studio-btn-press"
            >
              <Eraser className="w-3.5 h-3.5" />
              {processing ? 'Removing…' : 'Erase Selected Object'}
            </button>
          </>
        )}
      </div>

      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900/70 min-h-[260px] flex items-center justify-center p-3 overflow-hidden">
        {imgSrc ? (
          <canvas
            ref={displayCanvasRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setPainting(true);
              paintAtEvent(e);
            }}
            onPointerMove={(e) => {
              if (!painting) return;
              paintAtEvent(e);
            }}
            onPointerUp={() => {
              setPainting(false);
              if (maskRef.current) setMaskedCount(countMaskedPixels(maskRef.current));
            }}
            onPointerLeave={() => {
              if (painting) {
                setPainting(false);
                if (maskRef.current) setMaskedCount(countMaskedPixels(maskRef.current));
              }
            }}
            className="max-w-full max-h-[420px] rounded-lg cursor-crosshair touch-none shadow-sm border border-neutral-300/60 dark:border-neutral-700"
          />
        ) : (
          <span className="text-xs text-neutral-500 text-center max-w-sm leading-relaxed">
            Upload a PNG, JPG, or WebP frame, then paint directly over any object, logo, or blemish you want to erase.
          </span>
        )}
      </div>

      {imgSrc && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-neutral-500">
            {dims.w > 0 ? `${dims.w} × ${dims.h}px` : ''}
            {maskedCount > 0 ? ` · ${maskedCount.toLocaleString()} px masked` : ''}
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                displayCanvasRef.current?.toBlob((blob) => {
                  if (blob) downloadBlob(blob, imgName);
                }, 'image/png');
              }}
              className="px-4 py-2 rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-red-600 transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Download Clean PNG
            </button>
            <button
              type="button"
              onClick={() => {
                displayCanvasRef.current?.toBlob((blob) => {
                  if (!blob) return;
                  const url = URL.createObjectURL(blob);
                  onAddMediaAsset({
                    id: `clean-${Date.now()}`,
                    name: imgName,
                    type: 'image',
                    folder: 'Uploads',
                    mimeType: 'image/png',
                    format: 'PNG',
                    duration: 5,
                    sizeBytes: blob.size,
                    url,
                    thumbnailUrl: url,
                    isSample: false,
                    createdAt: new Date().toISOString(),
                  });
                  onStatus(`Saved "${imgName}" to your Media Library.`);
                }, 'image/png');
              }}
              className={`px-4 py-2 rounded-lg border text-xs font-semibold ${
                cleanedReady
                  ? 'border-red-600 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-600/10'
                  : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
              }`}
            >
              Save to Media Library
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
