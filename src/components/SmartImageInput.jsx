import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Upload, ClipboardPaste } from 'lucide-react';

function extractImageFilesFromClipboard(clipboardData) {
  if (!clipboardData) return [];
  const files = [];

  if (clipboardData.items) {
    for (const item of clipboardData.items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) {
          const ext = item.type.split('/')[1]?.split('+')[0] || 'png';
          files.push(
            new File(
              [blob],
              `pasted_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`,
              { type: item.type }
            )
          );
        }
      }
    }
  }

  if (files.length === 0 && clipboardData.files?.length) {
    for (const file of clipboardData.files) {
      if (file.type?.startsWith('image/')) {
        files.push(file);
      }
    }
  }

  return files;
}

function extractImageUrlFromClipboard(clipboardData) {
  if (!clipboardData) return '';

  const text = (clipboardData.getData('text/plain') || '').trim();
  if (/^https?:\/\/.+\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(text)) {
    return text;
  }

  const html = clipboardData.getData('text/html') || '';
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (match?.[1] && /^https?:\/\//i.test(match[1])) {
    return match[1];
  }

  return '';
}

async function fetchUrlAsImageFile(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not download pasted image URL.');
  const blob = await res.blob();
  if (!blob.type.startsWith('image/')) {
    throw new Error('Pasted link is not a direct image.');
  }
  const ext = blob.type.split('/')[1]?.split('+')[0] || 'png';
  return new File([blob], `pasted_url_${Date.now()}.${ext}`, { type: blob.type });
}

export default function SmartImageInput({
  onFilesSelected,
  multiple = false,
  disabled = false,
  label = 'Upload, Drag & Drop, or Paste Image (Ctrl+V)',
  sublabel = 'Supports PNG, JPG, WebP • Click to browse, drag files here, or press Ctrl+V',
  listenGlobalPaste = false,
  className = '',
}) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef(null);

  const forwardFiles = useCallback(
    (rawFiles) => {
      const imageFiles = Array.from(rawFiles || []).filter(
        (f) => f && f.type && f.type.startsWith('image/')
      );
      if (imageFiles.length === 0) return;
      onFilesSelected(multiple ? imageFiles : [imageFiles[0]]);
    },
    [onFilesSelected, multiple]
  );

  const handleClipboardPayload = useCallback(
    async (clipboardData) => {
      if (!clipboardData || disabled) return false;

      const files = extractImageFilesFromClipboard(clipboardData);
      if (files.length > 0) {
        forwardFiles(files);
        return true;
      }

      const imageUrl = extractImageUrlFromClipboard(clipboardData);
      if (imageUrl) {
        try {
          const downloadedFile = await fetchUrlAsImageFile(imageUrl);
          forwardFiles([downloadedFile]);
          return true;
        } catch {
          return false;
        }
      }

      return false;
    },
    [disabled, forwardFiles]
  );

  useEffect(() => {
    if (!listenGlobalPaste || disabled) return;

    const handleWindowPaste = async (e) => {
      const target = e.target;
      const isTextInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      const files = extractImageFilesFromClipboard(e.clipboardData);
      const imageUrl = !files.length ? extractImageUrlFromClipboard(e.clipboardData) : '';

      if (files.length > 0 || (imageUrl && !isTextInput)) {
        e.preventDefault();
        await handleClipboardPayload(e.clipboardData);
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [listenGlobalPaste, disabled, handleClipboardPayload]);

  const handlePaste = async (e) => {
    const handled = await handleClipboardPayload(e.clipboardData);
    if (handled) {
      e.preventDefault();
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled && !isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;

    if (e.dataTransfer?.files?.length) {
      forwardFiles(e.dataTransfer.files);
    }
  };

  return (
    <div
      tabIndex={0}
      onPaste={handlePaste}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      className={`group relative rounded-2xl border-2 border-dashed p-5 transition-all cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-aditya-blue ${
        disabled
          ? 'opacity-60 cursor-not-allowed border-slate-200 bg-slate-50'
          : isDragging
          ? 'border-aditya-blue bg-blue-50/80 scale-[1.01]'
          : 'border-slate-300 hover:border-amber-500 bg-slate-50/70 hover:bg-amber-50/30'
      } ${className}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        disabled={disabled}
        onChange={(e) => {
          forwardFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 text-center sm:text-left">
          <div className="p-3 rounded-xl bg-aditya-navy text-amber-400 shrink-0 shadow-sm">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-800">{label}</p>
            <p className="text-xs text-slate-500 mt-0.5">{sublabel}</p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 shrink-0 shadow-2xs">
          <ClipboardPaste className="w-3.5 h-3.5 text-aditya-blue" />
          <span>Ctrl+V Paste Ready</span>
        </span>
      </div>
    </div>
  );
}