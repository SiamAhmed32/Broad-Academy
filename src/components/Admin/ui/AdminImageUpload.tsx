"use client";

import { ImagePlus, Loader2, RefreshCw, Trash2, UploadCloud } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { useAdminToast } from "./AdminToast";

type UploadPurpose =
  | "course-thumbnail"
  | "instructor-avatar"
  | "instructor-cover"
  | "testimonial-avatar"
  | "campaign-image"
  | "exam-banner"
  | "exam-question-image"
  | "quiz-question-image";

type AdminImageUploadProps = {
  label: string;
  value: string;
  onChange: (url: string) => void;
  purpose: UploadPurpose;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  aspect?: "video" | "square" | "cover";
  onUploadingChange?: (uploading: boolean) => void;
  fieldError?: string;
};

type SignedUploadPayload = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
};

const aspectClasses = {
  video: "aspect-video w-full max-w-[520px]",
  square: "aspect-square w-full max-w-[240px]",
  cover: "aspect-[3/1] w-full max-w-[640px]",
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const SKIP_COMPRESS_BYTES = 180 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function maxDimensionForPurpose(purpose: UploadPurpose) {
  return purpose === "instructor-avatar" || purpose === "testimonial-avatar" ? 800 : 1600;
}

async function optimizeImageForUpload(file: File, purpose: UploadPurpose): Promise<File> {
  if (typeof window === "undefined") return file;
  const maxDim = maxDimensionForPurpose(purpose);

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }

  try {
    const { width, height } = bitmap;
    const needsResize = width > maxDim || height > maxDim;
    if (!needsResize && file.size <= SKIP_COMPRESS_BYTES) {
      return file;
    }

    const scale = needsResize ? Math.min(maxDim / width, maxDim / height) : 1;
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.86),
    );
    if (!blob) return file;
    if (!needsResize && blob.size >= file.size) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${baseName}.webp`, { type: "image/webp" });
  } finally {
    bitmap.close();
  }
}

function uploadDirectToCloudinary(
  file: File,
  signed: SignedUploadPayload,
  onProgress: (percent: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);
    form.append("api_key", signed.apiKey);
    form.append("timestamp", String(signed.timestamp));
    form.append("folder", signed.folder);
    form.append("signature", signed.signature);

    const xhr = new XMLHttpRequest();
    xhr.open(
      "POST",
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloudName)}/image/upload`,
    );

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText) as {
          secure_url?: string;
          error?: { message?: string };
        };
        if (
          xhr.status >= 200 &&
          xhr.status < 300 &&
          parsed.secure_url &&
          parsed.secure_url.startsWith(`https://res.cloudinary.com/${signed.cloudName}/`)
        ) {
          onProgress(100);
          resolve(parsed.secure_url);
          return;
        }
        reject(new Error(parsed.error?.message || "Direct upload failed."));
      } catch {
        reject(new Error("Direct upload failed."));
      }
    };

    xhr.onerror = () => reject(new Error("Network error during direct upload."));
    xhr.send(form);
  });
}

export function AdminImageUpload({
  label,
  value,
  onChange,
  purpose,
  hint = "JPG, PNG, or WebP. Maximum 5 MB.",
  required = false,
  disabled = false,
  aspect = "video",
  onUploadingChange,
  fieldError,
}: AdminImageUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [error, setError] = useState("");
  const { showToast } = useAdminToast();
  const previewUrl = localPreviewUrl || value;

  useEffect(() => {
    return () => {
      if (localPreviewUrl.startsWith("blob:")) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  async function uploadFile(file: File) {
    setError("");

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      return;
    }

    if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
      setError("Image must be 5 MB or smaller.");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(objectUrl);
    setUploading(true);
    setUploadPercent(0);
    onUploadingChange?.(true);

    try {
      const optimizedFile = await optimizeImageForUpload(file, purpose);

      // Fast path: compress client-side & upload straight to Cloudinary with a short-lived signature.
      const sigRes = await fetch(
        `/api/admin/uploads/signature?purpose=${encodeURIComponent(purpose)}`,
        { credentials: "same-origin", cache: "no-store" },
      ).catch(() => null);

      const sigPayload = (await sigRes?.json().catch(() => null)) as {
        success?: boolean;
        data?: SignedUploadPayload;
      } | null;

      if (sigRes?.ok && sigPayload?.success && sigPayload.data) {
        try {
          const directUrl = await uploadDirectToCloudinary(
            optimizedFile,
            sigPayload.data,
            setUploadPercent,
          );
          onChange(directUrl);
          setLocalPreviewUrl("");
          return;
        } catch {
          // Fall back to server proxy upload below if direct Cloudinary upload fails.
        }
      }

      const body = new FormData();
      body.append("file", optimizedFile);
      body.append("purpose", purpose);

      const response = await fetch("/api/admin/uploads", {
        method: "POST",
        body,
        credentials: "same-origin",
      });
      const payload = (await response.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        data?: { url?: string };
      } | null;

      if (!response.ok || !payload?.success || !payload.data?.url) {
        throw new Error(payload?.message || "Image upload failed.");
      }

      onChange(payload.data.url);
      setLocalPreviewUrl("");
    } catch (uploadError) {
      setLocalPreviewUrl("");
      showToast(
        uploadError instanceof Error
          ? uploadError.message
          : "Image upload failed. Please try again.",
        true,
      );
    } finally {
      URL.revokeObjectURL(objectUrl);
      setUploading(false);
      setUploadPercent(null);
      onUploadingChange?.(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function handleRemove() {
    if (uploading) return;
    onChange("");
    setLocalPreviewUrl("");
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={inputId} className="text-sm font-medium text-navy">
          {label}
          {required ? <span className="ml-1 text-red-500">*</span> : null}
        </label>
        {previewUrl && !uploading ? (
          <span className="text-xs font-medium text-emerald-700">Upload ready</span>
        ) : null}
      </div>

      <div
        className={cn(
          "group relative overflow-hidden rounded-2xl border border-dashed bg-slate-50 transition",
          error || fieldError ? "border-red-300" : "border-slate-300 hover:border-accent/60",
          aspectClasses[aspect],
        )}
      >
        {previewUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={`${label} preview`}
              className={cn(
                "h-full w-full",
                purpose === "exam-question-image" || purpose === "quiz-question-image"
                  ? "object-contain"
                  : "object-cover",
              )}
            />
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-navy/0 opacity-0 transition group-hover:bg-navy/55 group-hover:opacity-100 group-focus-within:bg-navy/55 group-focus-within:opacity-100">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={disabled || uploading}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-3 text-sm font-semibold text-navy shadow-sm disabled:opacity-60"
              >
                <RefreshCw className="h-4 w-4" />
                Replace
              </button>
              <button
                type="button"
                onClick={handleRemove}
                disabled={disabled || uploading}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-red-600 px-3 text-sm font-semibold text-white shadow-sm disabled:opacity-60"
              >
                <Trash2 className="h-4 w-4" />
                Remove
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={disabled || uploading}
            className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-accent">
              <ImagePlus className="h-6 w-6" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-navy">Choose an image</span>
              <span className="mt-1 block text-xs text-slate-500">
                A preview appears here before you save
              </span>
            </span>
          </button>
        )}

        {uploading ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/90 text-navy backdrop-blur-sm">
            <Loader2 className="h-7 w-7 animate-spin text-accent" />
            <span className="text-sm font-semibold">
              {uploadPercent && uploadPercent > 0
                ? `Uploading ${uploadPercent}%...`
                : "Optimizing & uploading..."}
            </span>
          </div>
        ) : null}
      </div>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPTED_TYPES.join(",")}
        disabled={disabled || uploading}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void uploadFile(file);
        }}
        className="sr-only"
      />

      <div className="flex items-start gap-2 text-xs text-slate-500">
        <UploadCloud className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span className={cn(fieldError || error ? "text-red-600" : undefined)}>
          {fieldError || error || hint}
        </span>
      </div>
    </div>
  );
}
