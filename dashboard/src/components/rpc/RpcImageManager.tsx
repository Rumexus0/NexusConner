'use client';

import { useRef, useState } from 'react';
import { ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';
import { parseApiJson } from '@/lib/rpc/client';

interface RpcImageFieldProps {
  label: string;
  value: string;
  textValue: string;
  textLabel: string;
  authenticated: boolean;
  onRequireLogin: () => void;
  onChangeImage: (value: string) => void;
  onChangeText: (value: string) => void;
  onNotify: (payload: { title: string; description: string; type: 'success' | 'error' | 'info' }) => void;
}

function isPreviewableUrl(value: string): boolean {
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) || /^\/uploads\/rpc\//.test(trimmed);
}

function extractUploadedFilename(url: string): string | null {
  const match = url.match(/^\/uploads\/rpc\/([0-9a-f-]+\.(?:png|jpg|webp|gif))$/i);
  return match ? match[1] : null;
}

export function RpcImageField({
  label,
  value,
  textValue,
  textLabel,
  authenticated,
  onRequireLogin,
  onChangeImage,
  onChangeText,
  onNotify,
}: RpcImageFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (file: File) => {
    if (!authenticated) {
      onNotify({
        title: 'Giriş gerekli',
        description: 'Görsel yüklemek için Discord ile giriş yapmalısınız.',
        type: 'info',
      });
      onRequireLogin();
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      onNotify({
        title: 'Dosya çok büyük',
        description: 'Maksimum dosya boyutu 5 MB olabilir.',
        type: 'error',
      });
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await secureFetch('/api/rpc/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await parseApiJson<{
        url?: string;
        error?: string;
        warning?: string | null;
      }>(res, 'Görsel yüklenemedi.');
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Görsel yüklenemedi.');
      }
      onChangeImage(data.url);
      onNotify({
        title: 'Görsel yüklendi',
        description: data.warning || 'Görsel önizlemeye eklendi.',
        type: data.warning ? 'info' : 'success',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Görsel yüklenemedi.';
      onNotify({ title: 'Yükleme hatası', description: message, type: 'error' });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleRemove = async () => {
    const filename = extractUploadedFilename(value);
    if (filename && authenticated) {
      await secureFetch(`/api/rpc/upload/${encodeURIComponent(filename)}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
    onChangeImage('');
  };

  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#0c1118] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-white">{label}</span>
        <div className="flex items-center gap-1.5">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleUpload(file);
            }}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#141a23] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400/50 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Upload className="h-3 w-3" />
            )}
            {value ? 'Değiştir' : 'Yükle'}
          </button>
          {value && (
            <button
              type="button"
              onClick={() => void handleRemove()}
              aria-label={`${label} görselini sil`}
              className="rounded-lg border border-white/10 bg-[#141a23] p-1 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="h-14 w-14 rounded-lg border border-white/[0.08] bg-[#141a23] overflow-hidden flex items-center justify-center shrink-0">
          {isPreviewableUrl(value) ? (
            <img src={value} alt={textValue || label} className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="h-5 w-5 text-slate-500" />
          )}
        </div>
        <div className="flex-1 space-y-2 min-w-0">
          <input
            type="text"
            value={value}
            onChange={(e) => onChangeImage(e.target.value)}
            placeholder="https://... veya Discord asset key"
            className="w-full rounded-lg border border-white/[0.08] bg-[#10151c] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60"
          />
          <input
            type="text"
            maxLength={128}
            value={textValue}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder={textLabel}
            className="w-full rounded-lg border border-white/[0.08] bg-[#10151c] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60"
          />
        </div>
      </div>

      <p className="text-[10px] text-slate-500">
        PNG, JPG, WebP (max 5 MB). GIF yüklenebilir ancak tüm Discord RPC istemcilerinde animasyon garanti edilmez.
      </p>
    </div>
  );
}
