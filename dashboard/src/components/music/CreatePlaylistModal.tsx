'use client';

import { useState } from 'react';
import { useMusic } from '@/components/providers/MusicContext';
import { useToast } from '@/components/providers/ToastProvider';
import { X, Sparkles, Plus, ListMusic } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function CreatePlaylistModal({ isOpen, onClose }) {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const { fetchPlaylists } = useMusic();
  const toast = useToast();

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      toast.show('Lütfen bir çalma listesi adı girin', 'error');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch('/api/music/playlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cleanName })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Playlist oluşturulamadı');
      }

      toast.show(`"${cleanName}" listesi başarıyla oluşturuldu!`, 'success');
      await fetchPlaylists();
      onClose();
      setName('');
    } catch (err) {
      toast.show(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
      <div 
        className="relative w-full max-w-md rounded-2xl border border-emerald-500/20 bg-[#0c0e18]/95 p-6 shadow-2xl shadow-black/80"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Glow effect */}
        <div className="absolute -top-10 -right-10 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <ListMusic className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Yeni Çalma Listesi</h3>
              <p className="text-xs text-gray-400">Özel isimli Discord playlisti oluşturun</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-white/[0.05] hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
              Liste Adı
            </label>
            <input
              type="text"
              placeholder="Örn: Türkçe Rap, Gece Şarkıları, Favoriler..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={32}
              autoFocus
              className="w-full rounded-xl bg-white/[0.03] border border-white/10 px-4 py-3 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-emerald-500/50 focus:bg-white/[0.05] transition-all"
            />
            <p className="text-[11px] text-gray-500 mt-1.5">
              Maksimum 32 karakter. Bu listeyi Discord'da <code className="text-emerald-400 font-mono text-[10px] bg-emerald-950/40 px-1 py-0.5 rounded">/playlist cal</code> ile dinleyebilirsiniz.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-10 px-4 text-xs font-medium text-gray-300 border-white/10 hover:bg-white/[0.05]"
            >
              İptal
            </Button>
            <Button
              type="submit"
              disabled={loading || !name.trim()}
              isLoading={loading}
              className="h-10 px-5 text-xs font-bold bg-emerald-500 text-black hover:bg-emerald-400 shadow-lg shadow-emerald-500/20"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Oluştur
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
