'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import { SmilePlus, Search, Trash2, Upload, Image as ImageIcon, Tag, Hash, FileImage, Edit2, Check, X } from 'lucide-react';

export default function EmojisPage() {
  const { guildId } = useParams();
  const { toast } = useToast();
  
  // Data States
  const [emojis, setEmojis] = useState<any[]>([]);
  const [stickers, setStickers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  
  // Delete & Edit States
  const [deleteEmojiLoading, setDeleteEmojiLoading] = useState<any>({});
  const [updateEmojiLoading, setUpdateEmojiLoading] = useState<any>({});
  const [editingEmojiId, setEditingEmojiId] = useState<any>(null);
  const [editingEmojiName, setEditingEmojiName] = useState('');
  const [deleteStickerLoading, setDeleteStickerLoading] = useState<any>({});
  
  // Emoji Upload States
  const emojiFileInputRef = useRef(null);
  const [pendingEmojis, setPendingEmojis] = useState<any[]>([]);
  const [uploadingEmojis, setUploadingEmojis] = useState(false);
  
  // Sticker Upload States
  const stickerFileInputRef = useRef(null);
  const [stickerFile, setStickerFile] = useState<any>(null);
  const [stickerName, setStickerName] = useState('');
  const [stickerTags, setStickerTags] = useState('');
  const [stickerPreview, setStickerPreview] = useState('');
  const [uploadingSticker, setUploadingSticker] = useState(false);

  // Tabs
  const [activeTab, setActiveTab] = useState('emojis');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [emojiRes, stickerRes] = await Promise.all([
        secureFetch(`/api/guilds/${guildId}/emojis`),
        secureFetch(`/api/guilds/${guildId}/stickers`)
      ]);
      
      if (emojiRes.ok) {
        const emojiJson = await emojiRes.json();
        setEmojis(emojiJson.emojis || []);
      }
      
      if (stickerRes.ok) {
        const stickerJson = await stickerRes.json();
        setStickers(stickerJson.stickers || []);
      }
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [guildId]);

  // --- EMOJI FUNCTIONS ---

  const handleDeleteEmoji = async (emojiId) => {
    setDeleteEmojiLoading(prev => ({ ...prev, [emojiId]: true }));
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/emojis?emojiId=${emojiId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Silinemedi');
      toast({ title: 'Başarılı', description: 'Emoji silindi', type: 'success' });
      await fetchData();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setDeleteEmojiLoading(prev => ({ ...prev, [emojiId]: false }));
    }
  };

  const handleUpdateEmoji = async (emojiId) => {
    if (!editingEmojiName.trim()) {
      toast({ title: 'Hata', description: 'Emoji adı boş olamaz', type: 'error' });
      return;
    }

    const formattedName = editingEmojiName.trim().replace(/[^a-zA-Z0-9_]/g, '_');
    setUpdateEmojiLoading(prev => ({ ...prev, [emojiId]: true }));
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/emojis`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emojiId, name: formattedName })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Adı değiştirilemedi');
      toast({ title: 'Başarılı', description: 'Emoji adı güncellendi', type: 'success' });
      setEditingEmojiId(null);
      setEditingEmojiName('');
      await fetchData();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setUpdateEmojiLoading(prev => ({ ...prev, [emojiId]: false }));
    }
  };

  const handleEmojiFileChange = (e) => {
    const files = Array.from(e.target.files) as File[];
    if (!files.length) return;

    const newPending = [];
    for (const file of files) {
      if (file.size > 256 * 1024) {
        toast({ title: 'Hata', description: `${file.name} boyutu 256KB'dan büyük olamaz.`, type: 'error' });
        continue;
      }
      
      const reader = new FileReader();
      reader.onloadend = () => {
        setPendingEmojis(prev => [...prev, {
          id: Math.random().toString(36).substr(2, 9),
          file,
          name: file.name.split('.')[0].replace(/[^a-zA-Z0-9_]/g, '_'),
          previewUrl: String(reader.result || ''),
          status: 'idle', // idle | uploading | success | error
          errorMsg: ''
        }]);
      };
      reader.readAsDataURL(file);
    }
    if (emojiFileInputRef.current) emojiFileInputRef.current.value = '';
  };

  const updatePendingEmojiName = (id, newName) => {
    setPendingEmojis(prev => prev.map(p => p.id === id ? { ...p, name: newName.replace(/[^a-zA-Z0-9_]/g, '_') } : p));
  };

  const removePendingEmoji = (id) => {
    setPendingEmojis(prev => prev.filter(p => p.id !== id));
  };

  const handleUploadAllEmojis = async () => {
    const toUpload = pendingEmojis.filter(p => p.status === 'idle' || p.status === 'error');
    if (toUpload.length === 0) return;
    
    setUploadingEmojis(true);
    let successCount = 0;

    for (const emoji of toUpload) {
      if (!emoji.name) {
        setPendingEmojis(prev => prev.map(p => p.id === emoji.id ? { ...p, status: 'error', errorMsg: 'İsim gerekli' } : p));
        continue;
      }
      
      setPendingEmojis(prev => prev.map(p => p.id === emoji.id ? { ...p, status: 'uploading' } : p));
      
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/emojis`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: emoji.name, image: emoji.previewUrl })
        });
        const json = await res.json();
        
        if (!res.ok) throw new Error(json.error || 'Eklenemedi');
        
        setPendingEmojis(prev => prev.map(p => p.id === emoji.id ? { ...p, status: 'success' } : p));
        successCount++;
      } catch (err) {
        setPendingEmojis(prev => prev.map(p => p.id === emoji.id ? { ...p, status: 'error', errorMsg: err.message } : p));
      }
    }
    
    setUploadingEmojis(false);
    if (successCount > 0) {
      toast({ title: 'Tamamlandı', description: `${successCount} emoji eklendi.`, type: 'success' });
      await fetchData();
      // Remove successful ones from list
      setTimeout(() => {
        setPendingEmojis(prev => prev.filter(p => p.status !== 'success'));
      }, 2000);
    }
  };

  // --- STICKER FUNCTIONS ---

  const handleDeleteSticker = async (stickerId) => {
    setDeleteStickerLoading(prev => ({ ...prev, [stickerId]: true }));
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/stickers?stickerId=${stickerId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Silinemedi');
      toast({ title: 'Başarılı', description: 'Çıkartma silindi', type: 'success' });
      await fetchData();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setDeleteStickerLoading(prev => ({ ...prev, [stickerId]: false }));
    }
  };

  const handleStickerFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 512 * 1024) {
        toast({ title: 'Hata', description: "Dosya boyutu 512KB'dan küçük olmalı", type: 'error' });
        return;
      }
      setStickerFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setStickerPreview(String(reader.result || ''));
      };
      reader.readAsDataURL(file);
      if (!stickerName) {
        setStickerName(file.name.split('.')[0]);
      }
    }
  };

  const handleUploadSticker = async () => {
    if (!stickerName || !stickerTags || !stickerFile) return;
    setUploadingSticker(true);
    try {
      const formData = new FormData();
      formData.append('name', stickerName);
      formData.append('tags', stickerTags);
      formData.append('file', stickerFile);

      const res = await secureFetch(`/api/guilds/${guildId}/stickers`, {
        method: 'POST',
        body: formData, // fetch will automatically set correct headers for FormData
      });
      
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Çıkartma eklenemedi');
      
      toast({ title: 'Başarılı', description: 'Çıkartma eklendi', type: 'success' });
      setStickerName('');
      setStickerTags('');
      setStickerFile(null);
      setStickerPreview('');
      if (stickerFileInputRef.current) stickerFileInputRef.current.value = '';
      await fetchData();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setUploadingSticker(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Spinner size="lg" /></div>;

  const filteredEmojis = emojis.filter(e => e.name.toLowerCase().includes(search.toLowerCase()));
  const filteredStickers = stickers.filter(s => s.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <SmilePlus className="h-6 w-6 text-yellow-400" /> Emojiler & Çıkartmalar
          </h1>
          <p className="text-gray-400 mt-1">Sunucu emojilerini ve çıkartmalarını (stickers) yönetin</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
          <Input placeholder="Ara..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
        </div>
      </div>

      <div className="flex gap-4 border-b border-white/10 pb-2">
        <button 
          onClick={() => setActiveTab('emojis')} 
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${activeTab === 'emojis' ? 'bg-primary/20 text-primary' : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'}`}
        >
          Emojiler ({emojis.length})
        </button>
        <button 
          onClick={() => setActiveTab('stickers')} 
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${activeTab === 'stickers' ? 'bg-primary/20 text-primary' : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'}`}
        >
          Çıkartmalar ({stickers.length})
        </button>
      </div>

      {activeTab === 'emojis' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <Card className="border-white/5 bg-white/[0.02]">
            <CardHeader>
              <CardTitle className="text-lg">Çoklu Emoji Ekle</CardTitle>
              <CardDescription>Birden fazla resim seçip hızlıca sunucuya emoji yükleyebilirsiniz. (Her biri Maks 256KB)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center gap-4">
                <Button onClick={() => emojiFileInputRef.current?.click()} variant="outline" className="shrink-0 bg-white/5 border-white/10">
                  <FileImage className="w-4 h-4 mr-2" />
                  Dosyaları Seç
                </Button>
                <Input 
                  type="file" 
                  multiple
                  accept="image/png, image/jpeg, image/gif" 
                  onChange={handleEmojiFileChange}
                  ref={emojiFileInputRef}
                  className="hidden"
                />
                <p className="text-sm text-gray-400">{pendingEmojis.length > 0 ? `${pendingEmojis.length} dosya seçildi` : 'Henüz dosya seçilmedi'}</p>
              </div>

              {pendingEmojis.length > 0 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {pendingEmojis.map(emoji => (
                      <div key={emoji.id} className="relative bg-black border border-white/5 rounded-lg p-3 flex items-center gap-3">
                        <img src={emoji.previewUrl} alt="preview" className="w-10 h-10 object-contain rounded bg-white/5" />
                        <div className="flex-1 min-w-0">
                          <Input 
                            value={emoji.name} 
                            onChange={(e) => updatePendingEmojiName(emoji.id, e.target.value)}
                            className="h-7 text-xs bg-transparent border-white/10 px-2"
                            placeholder="İsim"
                            disabled={emoji.status === 'uploading' || emoji.status === 'success'}
                          />
                          {emoji.status === 'error' && <p className="text-[10px] text-red-400 mt-1 truncate">{emoji.errorMsg}</p>}
                          {emoji.status === 'success' && <p className="text-[10px] text-green-400 mt-1">Yüklendi</p>}
                        </div>
                        {emoji.status === 'uploading' ? (
                          <Spinner size="sm" className="w-4 h-4 text-primary" />
                        ) : emoji.status !== 'success' ? (
                          <button onClick={() => removePendingEmoji(emoji.id)} className="text-gray-500 hover:text-red-400">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <Button onClick={handleUploadAllEmojis} disabled={uploadingEmojis} className="bg-violet-600 hover:bg-violet-700">
                      {uploadingEmojis ? <Spinner size="sm" className="mr-2" /> : <Upload className="w-4 h-4 mr-2" />}
                      Tümünü Yükle ({pendingEmojis.filter(p => p.status === 'idle' || p.status === 'error').length})
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {filteredEmojis.map(emoji => (
              <div key={emoji.id} className="relative group bg-white/[0.03] border border-white/5 rounded-xl p-4 flex flex-col items-center gap-3 hover:bg-white/[0.05] hover:border-white/10 transition-all">
                <img src={`https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? 'gif' : 'png'}`} alt={emoji.name} className="w-12 h-12 object-contain" />
                
                {editingEmojiId === emoji.id ? (
                  <div className="w-full flex items-center gap-1 z-20">
                    <Input
                      value={editingEmojiName}
                      onChange={e => setEditingEmojiName(e.target.value)}
                      className="h-7 text-xs px-2 bg-black border-white/20 text-white"
                      autoFocus
                      onKeyDown={e => {
                        if (e.key === 'Enter') handleUpdateEmoji(emoji.id);
                        if (e.key === 'Escape') setEditingEmojiId(null);
                      }}
                    />
                    <button
                      onClick={() => handleUpdateEmoji(emoji.id)}
                      disabled={updateEmojiLoading[emoji.id]}
                      className="p-1 bg-green-600 hover:bg-green-700 text-white rounded shrink-0"
                    >
                      {updateEmojiLoading[emoji.id] ? <Spinner size="sm" className="w-3 h-3" /> : <Check className="w-3 h-3" />}
                    </button>
                    <button
                      onClick={() => setEditingEmojiId(null)}
                      className="p-1 bg-gray-600 hover:bg-gray-700 text-white rounded shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-medium text-gray-300 truncate w-full text-center">:{emoji.name}:</span>
                )}
                
                {editingEmojiId !== emoji.id && (
                  <div className="absolute inset-0 bg-black/80 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity rounded-xl flex items-center justify-center gap-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="h-8 w-8 p-0 bg-white/10 border-white/20 hover:bg-white/20"
                      onClick={() => {
                        setEditingEmojiId(emoji.id);
                        setEditingEmojiName(emoji.name);
                      }}
                      title="Adı Değiştir"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button 
                      variant="destructive" 
                      size="sm" 
                      className="h-8 w-8 p-0"
                      disabled={deleteEmojiLoading[emoji.id]}
                      onClick={() => handleDeleteEmoji(emoji.id)}
                      title="Sil"
                    >
                      {deleteEmojiLoading[emoji.id] ? <Spinner size="sm" className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                    </Button>
                  </div>
                )}
              </div>
            ))}
            {filteredEmojis.length === 0 && (
              <div className="col-span-full py-12 text-center text-gray-500 bg-white/[0.02] border border-white/5 rounded-xl border-dashed">
                Emoji bulunamadı
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'stickers' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <Card className="border-white/5 bg-white/[0.02]">
            <CardHeader>
              <CardTitle className="text-lg">Yeni Çıkartma Ekle</CardTitle>
              <CardDescription>Sunucuya yeni bir çıkartma yükleyin (PNG/APNG/LOTTIE, Maks 512KB)</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col md:flex-row gap-4 items-start">
                <div className="flex-1 space-y-4 w-full">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-300">Dosya Seç</label>
                    <div className="flex items-center gap-2">
                      <Input 
                        type="file" 
                        accept="image/png, image/apng, application/json" 
                        onChange={handleStickerFileChange}
                        ref={stickerFileInputRef}
                        className="cursor-pointer file:bg-white/10 file:text-white file:border-0 file:rounded-md file:px-3 file:py-1 file:mr-3 hover:file:bg-white/20"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-gray-300">Çıkartma Adı</label>
                      <Input 
                        placeholder="Örn: Merhaba" 
                        value={stickerName} 
                        onChange={e => setStickerName(e.target.value)} 
                        maxLength={30}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-gray-300 flex items-center gap-1">
                        <Tag className="w-4 h-4" /> Etiket (Zorunlu)
                      </label>
                      <Input 
                        placeholder="Örn: merhaba, selam" 
                        value={stickerTags} 
                        onChange={e => setStickerTags(e.target.value)} 
                        maxLength={200}
                      />
                    </div>
                  </div>
                </div>
                
                <div className="w-full md:w-48 flex flex-col items-center gap-4 border border-dashed border-white/10 rounded-lg p-4 bg-white/[0.01]">
                  <span className="text-xs text-gray-400 uppercase tracking-wider font-semibold">Önizleme</span>
                  <div className="w-24 h-24 rounded-md bg-white/5 flex items-center justify-center overflow-hidden border border-white/10">
                    {stickerPreview ? (
                      <img src={stickerPreview} alt="preview" className="w-full h-full object-contain" />
                    ) : (
                      <ImageIcon className="w-8 h-8 text-gray-500" />
                    )}
                  </div>
                  <Button 
                    onClick={handleUploadSticker}
                    disabled={!stickerPreview || !stickerName || !stickerTags || uploadingSticker}
                    className="w-full bg-violet-600 hover:bg-violet-700"
                  >
                    {uploadingSticker ? <Spinner size="sm" className="mr-2" /> : <Upload className="w-4 h-4 mr-2" />}
                    Yükle
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {filteredStickers.map(sticker => (
              <div key={sticker.id} className="relative group bg-white/[0.03] border border-white/5 rounded-xl p-4 flex flex-col items-center gap-3 hover:bg-white/[0.05] hover:border-white/10 transition-all">
                <img 
                  src={`https://media.discordapp.net/stickers/${sticker.id}.${sticker.format_type === 3 ? 'json' : 'png'}`} 
                  alt={sticker.name} 
                  className="w-24 h-24 object-contain drop-shadow-md" 
                />
                <div className="w-full text-center">
                  <p className="text-sm font-semibold text-gray-200 truncate">{sticker.name}</p>
                  <p className="text-xs text-gray-500 truncate mt-1">{sticker.tags}</p>
                </div>
                
                <div className="absolute inset-0 bg-black backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity rounded-xl flex items-center justify-center">
                  <Button 
                    variant="destructive" 
                    size="sm" 
                    disabled={deleteStickerLoading[sticker.id]}
                    onClick={() => handleDeleteSticker(sticker.id)}
                  >
                    {deleteStickerLoading[sticker.id] ? <Spinner size="sm" className="mr-2" /> : <Trash2 className="w-4 h-4 mr-2" />}
                    Sil
                  </Button>
                </div>
              </div>
            ))}
            {filteredStickers.length === 0 && (
              <div className="col-span-full py-12 text-center text-gray-500 bg-white/[0.02] border border-white/5 rounded-xl border-dashed">
                Çıkartma bulunamadı
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
