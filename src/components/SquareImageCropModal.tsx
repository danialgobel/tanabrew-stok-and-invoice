import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Crop, Loader2, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

interface SquareImageCropModalProps {
  file: File | null;
  isUploading: boolean;
  onCancel: () => void;
  onConfirm: (croppedFile: File) => void;
}

const VIEWPORT_SIZE = 280;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

export default function SquareImageCropModal({
  file,
  isUploading,
  onCancel,
  onConfirm,
}: SquareImageCropModalProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [cropping, setCropping] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    if (!file) {
      setImageUrl(null);
      setNaturalSize(null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      return;
    }

    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setZoom(1);
    setOffset({ x: 0, y: 0 });

    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setNaturalSize({
        w: img.naturalWidth || VIEWPORT_SIZE,
        h: img.naturalHeight || VIEWPORT_SIZE,
      });
    };
    img.src = url;

    return () => {
      URL.revokeObjectURL(url);
      imgRef.current = null;
    };
  }, [file]);

  const baseScale = naturalSize
    ? Math.max(VIEWPORT_SIZE / naturalSize.w, VIEWPORT_SIZE / naturalSize.h)
    : 1;
  const activeScale = baseScale * zoom;

  const clampOffset = useCallback(
    (x: number, y: number, targetZoom: number) => {
      if (!naturalSize) return { x: 0, y: 0 };
      const scale = baseScale * targetZoom;
      const maxX = Math.max(0, (naturalSize.w * scale - VIEWPORT_SIZE) / 2);
      const maxY = Math.max(0, (naturalSize.h * scale - VIEWPORT_SIZE) / 2);
      return {
        x: Math.min(maxX, Math.max(-maxX, x)),
        y: Math.min(maxY, Math.max(-maxY, y)),
      };
    },
    [baseScale, naturalSize]
  );

  const handleZoomChange = (nextZoom: number) => {
    const clampedZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(nextZoom.toFixed(2))));
    setZoom(clampedZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, clampedZoom));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isUploading || cropping) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state || !state.active || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    setOffset(clampOffset(state.origX + dx, state.origY + dy, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (state && state.pointerId === e.pointerId) {
      dragStateRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleConfirmCrop = async () => {
    const img = imgRef.current;
    if (!img || !naturalSize || !file) return;

    setCropping(true);
    try {
      const renderedW = naturalSize.w * activeScale;
      const renderedH = naturalSize.h * activeScale;

      const rawSx = (renderedW / 2 - offset.x - VIEWPORT_SIZE / 2) / activeScale;
      const rawSy = (renderedH / 2 - offset.y - VIEWPORT_SIZE / 2) / activeScale;
      const sSize = VIEWPORT_SIZE / activeScale;

      const sx = Math.max(0, Math.min(naturalSize.w - sSize, rawSx));
      const sy = Math.max(0, Math.min(naturalSize.h - sSize, rawSy));

      const outSize = Math.min(1600, Math.max(800, Math.round(sSize)));
      const canvas = document.createElement("canvas");
      canvas.width = outSize;
      canvas.height = outSize;

      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas tidak didukung di perangkat ini.");

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, outSize, outSize);

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(
          (b) => {
            if (b) {
              resolve(b);
            } else {
              canvas.toBlob(resolve, "image/jpeg", 0.92);
            }
          },
          "image/webp",
          0.92
        );
      });

      if (!blob) throw new Error("Gagal memotong gambar.");

      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      const baseName = file.name.replace(/\.[^.]+$/, "") || "produk";
      const croppedFile = new File([blob], `${baseName}-1x1.${ext}`, {
        type: blob.type,
        lastModified: Date.now(),
      });

      onConfirm(croppedFile);
    } finally {
      setCropping(false);
    }
  };

  const isAlreadySquare =
    naturalSize != null &&
    Math.abs(naturalSize.w - naturalSize.h) <= Math.max(2, naturalSize.w * 0.01);

  const busy = cropping || isUploading;

  useEffect(() => {
    if (!file || !imageUrl || busy) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [file, imageUrl, busy, onCancel]);

  if (!file || !imageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 animate-in fade-in duration-150"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sesuaikan Foto 1:1"
        className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden="true">
              <Crop size={15} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground leading-tight">
                Sesuaikan Foto 1:1
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Geser atau zoom untuk memilih area kotak produk
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="inline-flex h-10 w-10 -mr-1.5 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted disabled:opacity-50"
            aria-label="Tutup"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 flex flex-col items-center gap-4">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={(e) => {
              e.preventDefault();
              handleZoomChange(zoom + (e.deltaY < 0 ? 0.12 : -0.12));
            }}
            style={{ width: VIEWPORT_SIZE, height: VIEWPORT_SIZE }}
            className="relative overflow-hidden rounded-xl border-2 border-primary bg-muted touch-none select-none cursor-grab active:cursor-grabbing"
          >
            {naturalSize && (
              <img
                src={imageUrl}
                alt="Area crop 1:1"
                draggable={false}
                style={{
                  width: naturalSize.w,
                  height: naturalSize.h,
                  maxWidth: "none",
                  left: "50%",
                  top: "50%",
                  transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${activeScale})`,
                  transformOrigin: "center center",
                }}
                className="pointer-events-none absolute"
              />
            )}

            {/* Rule of thirds guide */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              <div className="border-r border-b border-white/25" />
              <div className="border-r border-b border-white/25" />
              <div className="border-b border-white/25" />
              <div className="border-r border-b border-white/25" />
              <div className="border-r border-b border-white/25" />
              <div className="border-b border-white/25" />
              <div className="border-r border-white/25" />
              <div className="border-r border-white/25" />
              <div />
            </div>

            <span className="pointer-events-none absolute bottom-2 right-2 rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">
              1:1 Persegi
            </span>
          </div>

          <div className="w-full space-y-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={busy || zoom <= MIN_ZOOM}
                onClick={() => handleZoomChange(zoom - 0.15)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted disabled:opacity-40"
                aria-label="Perkecil"
              >
                <ZoomOut size={15} aria-hidden="true" />
              </button>
              <input
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.05}
                value={zoom}
                disabled={busy}
                onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
                className="w-full accent-primary cursor-pointer"
                aria-label="Zoom gambar"
              />
              <button
                type="button"
                disabled={busy || zoom >= MAX_ZOOM}
                onClick={() => handleZoomChange(zoom + 0.15)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted disabled:opacity-40"
                aria-label="Perbesar"
              >
                <ZoomIn size={15} aria-hidden="true" />
              </button>
            </div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Zoom: {zoom.toFixed(1)}x</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline disabled:opacity-50"
              >
                <RotateCcw size={11} /> Reset Posisi
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border bg-muted/30 px-4 py-3">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-lg border border-border px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
          >
            Batal
          </button>
          {isAlreadySquare && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onConfirm(file)}
              className="rounded-lg border border-primary/40 bg-primary/10 px-3.5 py-2 text-xs font-semibold text-primary hover:bg-primary/15 disabled:opacity-50"
            >
              Upload Langsung
            </button>
          )}
          <button
            type="button"
            disabled={busy || !naturalSize}
            onClick={handleConfirmCrop}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {busy ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                {isUploading ? "Mengupload..." : "Memotong..."}
              </>
            ) : (
              <>
                <Check size={13} />
                Potong 1:1 & Upload
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
