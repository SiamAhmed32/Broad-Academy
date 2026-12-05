"use client";

import { useState } from "react";
import { Minus, Plus, RotateCcw, ZoomIn } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cloudinaryDisplayImage } from "@/lib/media/images";

const ZOOM_STEPS = [1, 1.25, 1.5, 2, 2.5, 3] as const;

type QuestionImageViewerProps = {
  src: string;
  alt?: string;
};

export default function QuestionImageViewer({
  src,
  alt = "Question illustration",
}: QuestionImageViewerProps) {
  const [open, setOpen] = useState(false);
  const [zoomIndex, setZoomIndex] = useState(0);
  const [imageSize, setImageSize] = useState<{ src: string; ratio: number }>();

  const scale = ZOOM_STEPS[zoomIndex];
  const ratio = imageSize?.src === src ? imageSize.ratio : 1;
  const viewerWidth = `min(calc(100vw - 1.5rem), 64rem, max(22rem, ${ratio * 62}dvh))`;

  function changeOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) setZoomIndex(0);
  }

  function zoomIn() {
    setZoomIndex((i) => Math.min(i + 1, ZOOM_STEPS.length - 1));
  }

  function zoomOut() {
    setZoomIndex((i) => Math.max(i - 1, 0));
  }

  const displaySrc = cloudinaryDisplayImage(src, 1600);

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger
        type="button"
        className="group relative block max-w-full cursor-zoom-in overflow-hidden rounded-xl border border-navy/10 transition-colors hover:border-accent/40 focus-visible:ring-2 focus-visible:ring-accent"
        aria-label="Enlarge question image"
      >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={displaySrc}
            alt={alt}
            className="block h-auto max-h-48 w-auto max-w-full object-contain sm:max-h-56"
            onLoad={({ currentTarget }) => {
              if (currentTarget.naturalHeight) {
                setImageSize({ src, ratio: currentTarget.naturalWidth / currentTarget.naturalHeight });
              }
            }}
          />
          <span aria-hidden="true" className="absolute bottom-2 right-2 rounded-md bg-white/95 p-1.5 text-navy shadow-sm">
            <ZoomIn className="h-4 w-4" />
          </span>
      </DialogTrigger>

        <DialogContent
          aria-describedby={undefined}
          className="flex max-h-[88dvh] max-w-none flex-col gap-0 overflow-hidden p-0 data-[state=open]:animate-[fade-in_0.18s_ease-out] data-[state=closed]:animate-[fade-out_0.12s_ease-in] motion-reduce:data-[state=open]:animate-none motion-reduce:data-[state=closed]:animate-none"
          style={{ width: viewerWidth }}
        >
          <DialogHeader className="shrink-0 flex-row flex-wrap items-center justify-between gap-2 border-b border-navy/8 px-4 py-3 pr-14">
            <DialogTitle className="text-base sm:text-lg">Question image</DialogTitle>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-9 w-9"
                onClick={zoomOut}
                disabled={zoomIndex === 0}
                aria-label="Zoom out"
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="min-w-[3.5rem] text-center text-xs font-semibold text-navy">
                {Math.round(scale * 100)}%
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-9 w-9"
                onClick={zoomIn}
                disabled={zoomIndex === ZOOM_STEPS.length - 1}
                aria-label="Zoom in"
              >
                <Plus className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                onClick={() => setZoomIndex(0)}
                disabled={zoomIndex === 0}
                aria-label="Reset zoom"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>

          <div
            className="min-h-0 overflow-auto overscroll-contain bg-slate-50"
            style={{ height: `min(62dvh, calc(${viewerWidth} / ${ratio}))` }}
          >
            <div
              className="transition-[width,height] duration-200 ease-out motion-reduce:transition-none"
              style={{ width: `${scale * 100}%`, height: `${scale * 100}%` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={displaySrc}
                alt={alt}
                className="block h-full w-full select-none object-contain"
                draggable={false}
              />
            </div>
          </div>

        </DialogContent>
    </Dialog>
  );
}
