import React, { Component, useRef, useState } from 'react';
import { Image as ImageIcon, Upload, X } from 'lucide-react';
import { compressImageFile, sanitizeImageUrl } from '../lib/media';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Đã xảy ra lỗi hiển thị.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-[#E2DDD4] bg-[#FFFFFF] p-8 text-center">
            <h2 className="font-serif text-2xl text-[#1C1917] mb-2">Gián đoạn hiển thị</h2>
            <p className="text-sm text-[#57534E] mb-6 leading-relaxed">
              Hệ thống tạm thời gặp sự cố khi tải dữ liệu. Vui lòng tải lại trang để tiếp tục.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#8C2323] transition-colors"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);
  const safe = sanitizeImageUrl(src);

  if (!safe || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFECE5] text-[#78716C] border border-[#E2DDD4]/60 ${className}`}
        aria-label={alt}
      >
        <ImageIcon className="w-6 h-6 opacity-45 mb-1.5" strokeWidth={1.5} />
        {fallbackTitle ? (
          <span className="text-xs font-serif tracking-wide text-center px-3 line-clamp-2 opacity-75">
            {fallbackTitle}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={safe}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function ImageFieldEditor({
  label,
  value,
  onChange,
  helperText,
  previewShape = 'landscape',
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  helperText?: string;
  previewShape?: 'square' | 'landscape';
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    setBusy(true);
    try {
      const compressed = await compressImageFile(file, previewShape === 'square' ? 420 : 760, 0.78);
      onChange(compressed);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Không thể tải ảnh lên.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-[#1C1917]">{label}</label>
        {value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-xs text-[#8C2323] hover:underline whitespace-nowrap shrink-0"
          >
            Gỡ ảnh
          </button>
        ) : null}
      </div>
      <div className="flex flex-col sm:flex-row gap-3 items-start">
        <div
          className={`shrink-0 overflow-hidden border border-[#E2DDD4] bg-[#F2EFE9] ${
            previewShape === 'square' ? 'w-20 h-20' : 'w-32 h-20'
          }`}
        >
          <SafeImage src={value} alt={label} className="w-full h-full object-cover" />
        </div>
        <div className="flex-1 w-full space-y-2">
          <input
            type="url"
            value={value.startsWith('data:') ? '' : value}
            onChange={(e) => {
              setErr('');
              onChange(e.target.value);
            }}
            placeholder={
              value.startsWith('data:')
                ? 'Đã tải ảnh từ thiết bị (dán URL để thay thế)'
                : 'Dán đường dẫn ảnh (https://...)'
            }
            className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#8C2323]"
          />
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D8D2C7] bg-[#FBF9F5] text-[#1C1917] hover:border-[#1C1917] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              {busy ? 'Đang nén ảnh...' : 'Tải ảnh từ máy'}
            </button>
            {helperText ? <span className="text-xs text-[#78716C]">{helperText}</span> : null}
          </div>
          {err ? <p className="text-xs text-[#8C2323]">{err}</p> : null}
        </div>
      </div>
    </div>
  );
}

export function EmptyArchive({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="border border-[#E2DDD4] bg-white/70 py-16 px-6 text-center">
      <div className="w-10 h-px bg-[#C7C0B3] mx-auto mb-5" />
      <h3 className="font-serif text-xl text-[#1C1917] mb-2">{title}</h3>
      <p className="text-sm text-[#57534E] max-w-md mx-auto leading-relaxed mb-6">{description}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="px-5 py-2.5 text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#8C2323] transition-colors whitespace-nowrap shrink-0"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function PageMasthead({
  indexLabel,
  title,
  subtitle,
  imageSrc,
  imageAlt,
  children,
}: {
  indexLabel: string;
  title: string;
  subtitle: string;
  imageSrc?: string;
  imageAlt?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="border-b border-[#E2DDD4] bg-[#F5F2EB]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 lg:py-12">
        <div
          className={`grid gap-8 items-stretch ${
            imageSrc ? 'lg:grid-cols-12' : 'grid-cols-1'
          }`}
        >
          <div className={`${imageSrc ? 'lg:col-span-8' : ''} flex flex-col justify-center`}>
            <p className="text-xs tracking-[0.14em] uppercase text-[#78613B] mb-3 font-medium">
              {indexLabel}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.75rem] leading-[1.12] text-[#1C1917] mb-3">
              {title}
            </h1>
            <p className="text-sm sm:text-base text-[#57534E] max-w-2xl leading-relaxed">
              {subtitle}
            </p>
            {children ? <div className="mt-6 flex flex-wrap gap-3">{children}</div> : null}
          </div>
          {imageSrc ? (
            <div className="lg:col-span-4 min-h-[180px] lg:min-h-[210px] overflow-hidden border border-[#E2DDD4] bg-[#EFECE5]">
              <SafeImage
                src={imageSrc}
                alt={imageAlt || title}
                className="w-full h-full object-cover"
              />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function ModalShell({
  open,
  title,
  onClose,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/55 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidth} bg-[#FBF9F5] border border-[#D8D2C7] shadow-2xl my-auto animate-subtle-fade`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2DDD4]">
          <h2 className="font-serif text-xl text-[#1C1917]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 text-[#57534E] hover:text-[#1C1917] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 max-h-[82vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
