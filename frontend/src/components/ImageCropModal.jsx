import { useEffect, useRef, useState } from "react";

const OUTPUT_WIDTH = 1200;
const OUTPUT_HEIGHT = 675; // Exact 16:9 ratio matching EventCard & EventModal

export default function ImageCropModal({ imageSrc, onCancel, onCrop }) {
  const containerRef = useRef(null);
  const imageRef = useRef(null);
  const dragStateRef = useRef(null);

  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [frameSize, setFrameSize] = useState({ width: 320, height: 180 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    const updateFrame = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setFrameSize({ width: rect.width, height: rect.height });
      }
    };
    updateFrame();
    window.addEventListener("resize", updateFrame);
    return () => window.removeEventListener("resize", updateFrame);
  }, []);

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [imageSrc]);

  if (!imageSrc) return null;

  const baseScale =
    naturalSize.width > 0 && naturalSize.height > 0
      ? Math.max(frameSize.width / naturalSize.width, frameSize.height / naturalSize.height)
      : 1;
  const totalScale = baseScale * zoom;
  const renderedWidth = naturalSize.width * totalScale;
  const renderedHeight = naturalSize.height * totalScale;

  function clampOffset(nextX, nextY, nextScale = totalScale) {
    if (!naturalSize.width || !naturalSize.height) return { x: 0, y: 0 };
    const rW = naturalSize.width * nextScale;
    const rH = naturalSize.height * nextScale;
    const maxX = Math.max(0, (rW - frameSize.width) / 2);
    const maxY = Math.max(0, (rH - frameSize.height) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, nextX)),
      y: Math.min(maxY, Math.max(-maxY, nextY)),
    };
  }

  function handlePointerDown(event) {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragStateRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  }

  function handlePointerMove(event) {
    if (!dragStateRef.current) return;
    const dx = event.clientX - dragStateRef.current.startX;
    const dy = event.clientY - dragStateRef.current.startY;
    setOffset(clampOffset(dragStateRef.current.originX + dx, dragStateRef.current.originY + dy));
  }

  function handlePointerUp() {
    dragStateRef.current = null;
  }

  function handleZoomChange(value) {
    const nextZoom = Number(value);
    const nextScale = baseScale * nextZoom;
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, nextScale));
  }

  function handleApplyCrop() {
    const img = imageRef.current;
    if (!img || !naturalSize.width || !naturalSize.height) return;
    setProcessing(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = OUTPUT_WIDTH;
      canvas.height = OUTPUT_HEIGHT;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = "#0a0a0b";
      ctx.fillRect(0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);

      // Visible top-left corner inside the frame mapped back to natural image coords
      const leftInFrame = frameSize.width / 2 + offset.x - renderedWidth / 2;
      const topInFrame = frameSize.height / 2 + offset.y - renderedHeight / 2;
      const sx = Math.max(0, -leftInFrame / totalScale);
      const sy = Math.max(0, -topInFrame / totalScale);
      const sw = Math.min(naturalSize.width - sx, frameSize.width / totalScale);
      const sh = Math.min(naturalSize.height - sy, frameSize.height / totalScale);

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);
      const croppedDataUrl = canvas.toDataURL("image/jpeg", 0.84);
      onCrop(croppedDataUrl);
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Crop event image"
    >
      <div className="w-full max-w-[400px] rounded-2xl border border-[#4a3d28] bg-card p-4 shadow-[0_24px_70px_#000d] space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="caps block text-[9px] text-gold">16:9 Ratio</span>
            <h3 className="font-serif text-[20px] text-ink leading-tight">Crop event image</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel crop"
            className="w-8 h-8 rounded-full border border-line bg-[#1a1a1f] text-mute flex items-center justify-center text-[18px]"
          >
            ×
          </button>
        </div>

        <p className="text-[11px] text-mute">
          Image ko drag karke adjust karein aur zoom se frame set karein.
        </p>

        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative w-full aspect-[16/9] overflow-hidden rounded-xl border border-gold/50 bg-[#09090b] touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <img
            ref={imageRef}
            src={imageSrc}
            alt="Crop preview"
            draggable={false}
            onLoad={(e) => {
              const rect = containerRef.current?.getBoundingClientRect();
              if (rect?.width && rect?.height) {
                setFrameSize({ width: rect.width, height: rect.height });
              }
              setNaturalSize({
                width: e.currentTarget.naturalWidth,
                height: e.currentTarget.naturalHeight,
              });
            }}
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: renderedWidth || "100%",
              height: renderedHeight || "auto",
              maxWidth: "none",
              maxHeight: "none",
              transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
              pointerEvents: "none",
            }}
          />
          <div className="pointer-events-none absolute inset-0 border border-white/15 rounded-xl" />
          <div className="pointer-events-none absolute inset-y-0 left-1/3 border-l border-white/10" />
          <div className="pointer-events-none absolute inset-y-0 left-2/3 border-l border-white/10" />
          <div className="pointer-events-none absolute inset-x-0 top-1/3 border-t border-white/10" />
          <div className="pointer-events-none absolute inset-x-0 top-2/3 border-t border-white/10" />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10.5px] font-bold">
            <span className="text-mute uppercase tracking-[0.08em]">Zoom</span>
            <span className="text-gold">{zoom.toFixed(1)}×</span>
          </div>
          <input
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={zoom}
            onChange={(e) => handleZoomChange(e.target.value)}
            className="w-full accent-[#d9b77a]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={processing}
            className="rounded-xl border border-line bg-[#18181d] py-2.5 text-[11px] font-extrabold text-mute"
          >
            CANCEL
          </button>
          <button
            type="button"
            onClick={handleApplyCrop}
            disabled={processing || !naturalSize.width}
            className="rounded-xl bg-gradient-to-b from-[#e6c88e] to-[#c59d59] py-2.5 text-[11px] font-extrabold text-[#120f08] disabled:opacity-50"
          >
            {processing ? "CROPPING…" : "APPLY CROP"}
          </button>
        </div>
      </div>
    </div>
  );
}
