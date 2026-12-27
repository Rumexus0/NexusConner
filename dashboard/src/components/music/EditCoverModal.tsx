'use client';

import { useState, useRef, useEffect } from 'react';
import { useToast } from '@/components/providers/ToastProvider';
import { MusicArtwork } from './MusicArtwork';
import { X, Image as ImageIcon, Sparkles, Check, Loader2, RotateCcw, Link as LinkIcon, Upload, FileImage } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function EditCoverModal({ playlistName, currentCover, isOpen, onClose, onSave }) {
  const [coverUrl, setCoverUrl] = useState(currentCover || '');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [tab, setTab] = useState('upload'); // 'upload' | 'url'
  const fileInputRef = useRef(null);
  const toast = useToast();

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setCoverUrl(currentCover || '');
      setTab('upload');
    }
  }, [isOpen, currentCover]);

  if (!isOpen) return null;

  const handleFileUpload = async (file) => {
    if (!file) return;

    // Client-side validation
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp', 'image/svg+xml'];
    if (!allowed.includes(file.type)) {
      toast.show('Desteklenmeyen format. PNG, JPG, GIF veya WEBP yükleyebilirsiniz.', 'error');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.show('Dosya boyutu 10MB\'dan küçük olmalıdır.', 'error');
      return;
    }

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/music/playlists/upload-cover', {
        method: 'POST',
        body: formData
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Yükleme başarısız');
      }

      // Convert relative URL to absolute URL for use in both web & Discord
      const absoluteUrl = `${window.location.origin}${data.url}`;
      setCoverUrl(absoluteUrl);
      toast.show('Görsel başarıyla yüklendi!', 'success');
    } catch (err) {
      toast.show(err.message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileUpload(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleSave = async () => {
    const finalUrl = coverUrl.trim();
    try {
      setLoading(true);
      const res = await fetch(`/api/music/playlists/${encodeURIComponent(playlistName)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coverUrl: finalUrl || null })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Kapak güncellenemedi');
      }

      toast.show('Playlist kapağı güncellendi! Discord botu da bu kapağı kullanacak.', 'success');
      if (onSave) onSave(finalUrl || null);
      onClose();
    } catch (err) {
      toast.show(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/music/playlists/${encodeURIComponent(playlistName)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coverUrl: null })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Sıfırlama başarısız');
      }

      setCoverUrl('');
      toast.show('Kapak varsayılan mozaik görünümüne döndürüldü.', 'success');
      if (onSave) onSave(null);
      onClose();
    } catch (err) {
      toast.show(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn" onClick={onClose}>
      <div 
        className="relative w-full max-w-lg rounded-3xl border border-emerald-500/20 bg-[#0c0e18]/95 p-6 sm:p-7 shadow-2xl shadow-black/90 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <ImageIcon className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Playlist Kapağını Değiştir</h3>
              <p className="text-xs text-gray-400 truncate max-w-[260px]">"{playlistName}" için özel görsel</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-white/[0.05] hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto py-5 space-y-5">
          
          {/* Live Preview */}
          <div className="flex items-center gap-5 p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
            <div className="h-24 w-24 rounded-2xl overflow-hidden bg-black/60 border border-white/10 flex-shrink-0 shadow-lg">
              {coverUrl ? (
                <img 
                  src={coverUrl} 
                  alt="Kapak Önizleme" 
                  className="h-full w-full object-cover"
                  onError={(e: any) => { e.target.style.display = 'none'; }}
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center text-gray-600">
                  <ImageIcon className="h-8 w-8" />
                </div>
              )}
            </div>
            <div className="space-y-1 min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Canlı Önizleme
              </span>
              <p className="text-xs text-gray-300">
                {coverUrl ? 'Görsel hazır, kaydedebilirsiniz.' : 'Henüz görsel seçilmedi.'}
              </p>
              <p className="text-[11px] text-gray-500">
                PNG, JPG, GIF ve WEBP desteklenir. Discord ile senkronize edilir.
              </p>
            </div>
          </div>

          {/* Tab Switcher */}
          <div className="flex rounded-xl bg-white/[0.03] border border-white/[0.06] p-1 gap-1">
            <button
              onClick={() => setTab('upload')}
              className={`flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold py-2 rounded-lg transition-all ${
                tab === 'upload'
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              Dosya Yükle
            </button>
            <button
              onClick={() => setTab('url')}
              className={`flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold py-2 rounded-lg transition-all ${
                tab === 'url'
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <LinkIcon className="h-3.5 w-3.5" />
              URL Yapıştır
            </button>
          </div>

          {/* Upload Tab */}
          {tab === 'upload' && (
            <div className="space-y-3">
              {/* Drag & Drop Zone */}
              <div
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onClick={() => fileInputRef.current?.click()}
                className={`relative flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-8 cursor-pointer transition-all ${
                  dragActive
                    ? 'border-emerald-500 bg-emerald-500/10 scale-[1.01]'
                    : 'border-white/10 bg-white/[0.01] hover:border-white/20 hover:bg-white/[0.02]'
                }`}
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-10 w-10 text-emerald-400 animate-spin" />
                    <p className="text-xs text-emerald-400 font-semibold">Yükleniyor...</p>
                  </>
                ) : (
                  <>
                    <div className="h-14 w-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                      <FileImage className="h-7 w-7" />
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-semibold text-white">
                        Görseli sürükleyin veya tıklayın
                      </p>
                      <p className="text-[11px] text-gray-400 mt-1">
                        PNG, JPG, GIF, WEBP • Maks 10MB
                      </p>
                    </div>
                  </>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file);
                    e.target.value = '';
                  }}
                />
              </div>

              <div className="flex items-center gap-2 px-2">
                <Sparkles className="h-3 w-3 text-amber-400 flex-shrink-0" />
                <p className="text-[11px] text-gray-500">
                  GIF yükleyerek hareketli playlist kapağı oluşturabilirsiniz!
                </p>
              </div>
            </div>
          )}

          {/* URL Tab */}
          {tab === 'url' && (
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-300 flex items-center gap-1.5">
                <LinkIcon className="h-3.5 w-3.5 text-emerald-400" />
                <span>Görsel URL'si Yapıştırın</span>
              </label>
              <input
                type="url"
                placeholder="https://example.com/kapak.png veya .gif linki..."
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                className="w-full rounded-xl bg-white/[0.03] border border-white/10 px-4 py-2.5 text-xs text-white placeholder:text-gray-500 focus:outline-none focus:border-emerald-500/50 transition-colors"
              />
              <p className="text-[11px] text-gray-500 px-1">
                Discord, Imgur, Tenor veya herhangi bir direkt görsel bağlantısı kullanabilirsiniz.
              </p>
            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-white/[0.08] gap-3">
          {currentCover ? (
            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              className="inline-flex items-center gap-1.5 text-xs text-rose-400 hover:text-rose-300 font-medium px-3 py-2 rounded-xl hover:bg-rose-500/10 transition-all"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Varsayılana Dön</span>
            </button>
          ) : <div />}

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-9 px-4 text-xs border-white/10 text-gray-400"
            >
              İptal
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              disabled={loading || !coverUrl.trim()}
              isLoading={loading}
              className="h-9 px-5 text-xs font-bold bg-emerald-500 text-black hover:bg-emerald-400 shadow-md shadow-emerald-500/20 disabled:opacity-40"
            >
              <Check className="h-3.5 w-3.5 mr-1" />
              Kapağı Kaydet
            </Button>
          </div>
        </div>

      </div>
    </div>
  );
}
