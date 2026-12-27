'use client';

import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ChannelSelect } from '@/components/ui/ChannelSelect';
import { RoleSelect } from '@/components/ui/RoleSelect';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/providers/ToastProvider';
import { Palette, Clock, Gift, Layout, Settings } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

export function CreateGiveawayModal({ isOpen, onClose, guildId, channels, roles, onSuccess }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('basic');

  const [formData, setFormData] = useState({
    prize: '',
    winnerCount: 1,
    durationValue: 1,
    durationUnit: 'h',
    channelId: '',
    description: '',
    requiredRoleId: '',
    bypassRoleId: '',
    winnersRoleId: '',
    bonusRoleId: '',
    bonusEntries: 2,
    createMessage: '',
    winnersDmMessage: 'Tebrikler! {server} sunucusunda {prize} kazandınız!',
    color: '#2B2D31',
    endColor: '#ED4245',
    imageUrl: '',
    thumbnailUrl: '',
  });

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const calculateDurationMs = () => {
    const val = parseInt(String(formData.durationValue)) || 0;
    switch (formData.durationUnit) {
      case 'm': return val * 60 * 1000;
      case 'h': return val * 60 * 60 * 1000;
      case 'd': return val * 24 * 60 * 60 * 1000;
      default: return 0;
    }
  };

  const handleSubmit = async () => {
    if (!formData.prize || !formData.channelId || !formData.durationValue || !formData.winnerCount) {
      toast({ title: 'Hata', description: 'Lütfen tüm zorunlu alanları doldurun.', type: 'error' });
      return;
    }

    const durationMs = calculateDurationMs();
    if (durationMs < 10000) {
      toast({ title: 'Hata', description: 'Çekiliş süresi en az 10 saniye olmalıdır.', type: 'error' });
      return;
    }
    if (durationMs > 30 * 24 * 60 * 60 * 1000) {
      toast({ title: 'Hata', description: 'Çekiliş süresi en fazla 30 gün olabilir.', type: 'error' });
      return;
    }

    setLoading(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/giveaways`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prize: formData.prize,
          winnerCount: parseInt(String(formData.winnerCount)),
          durationMs,
          channelId: formData.channelId,
          description: formData.description,
          requiredRoleId: formData.requiredRoleId,
          bypassRoleId: formData.bypassRoleId,
          winnersRoleId: formData.winnersRoleId,
          bonusRoleId: formData.bonusRoleId,
          bonusEntries: parseInt(String(formData.bonusEntries)),
          createMessage: formData.createMessage,
          winnersDmMessage: formData.winnersDmMessage,
          color: formData.color,
          endColor: formData.endColor,
          imageUrl: formData.imageUrl,
          thumbnailUrl: formData.thumbnailUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create giveaway');

      toast({ title: 'Başarılı', description: 'Çekiliş başarıyla başlatıldı!', type: 'success' });
      onSuccess();
      onClose();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Yeni Çekiliş Başlat"
      maxWidth="max-w-3xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>İptal</Button>
          <Button variant="primary" onClick={handleSubmit} isLoading={loading}>
            Çekilişi Başlat
          </Button>
        </>
      }
    >
      <div className="flex flex-col sm:flex-row border-b border-white/10 mb-6 gap-2">
        <TabButton active={activeTab === 'basic'} onClick={() => setActiveTab('basic')} icon={<Gift size={16} />} label="Temel Ayarlar" />
        <TabButton active={activeTab === 'appearance'} onClick={() => setActiveTab('appearance')} icon={<Palette size={16} />} label="Görünüm" />
        <TabButton active={activeTab === 'advanced'} onClick={() => setActiveTab('advanced')} icon={<Settings size={16} />} label="Gelişmiş & Roller" />
      </div>

      <div className="space-y-6">
        {activeTab === 'basic' && (
          <div className="grid gap-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-300 mb-1.5 block">Ödül <span className="text-red-400">*</span></label>
                <Input 
                  placeholder="Örn: 1 Aylık Nitro" 
                  value={formData.prize} 
                  onChange={(e) => handleChange('prize', e.target.value)} 
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-300 mb-1.5 block">Kanal <span className="text-red-400">*</span></label>
                <ChannelSelect 
                  channels={channels} 
                  value={formData.channelId} 
                  onChange={(val) => handleChange('channelId', val)} 
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-300 mb-1.5 block">Süre <span className="text-red-400">*</span></label>
                <div className="flex gap-2">
                  <Input 
                    type="number" 
                    min="1" 
                    value={formData.durationValue} 
                    onChange={(e) => handleChange('durationValue', e.target.value)} 
                    className="flex-1"
                  />
                  <Select 
                    value={formData.durationUnit} 
                    onChange={(e) => handleChange('durationUnit', e.target.value)}
                    className="w-24"
                  >
                    <option value="m">Dakika</option>
                    <option value="h">Saat</option>
                    <option value="d">Gün</option>
                  </Select>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-300 mb-1.5 block">Kazanan Sayısı <span className="text-red-400">*</span></label>
                <Input 
                  type="number" 
                  min="1" 
                  max="50" 
                  value={formData.winnerCount} 
                  onChange={(e) => handleChange('winnerCount', e.target.value)} 
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-300 mb-1.5 block">Açıklama (Opsiyonel)</label>
              <textarea 
                className="w-full flex min-h-[80px] rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="Çekiliş hakkında detaylı bilgi verebilirsiniz..."
                value={formData.description}
                onChange={(e) => handleChange('description', e.target.value)}
              />
            </div>
          </div>
        )}

        {activeTab === 'appearance' && (
          <div className="grid gap-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-300 mb-1.5 block">Embed Rengi</label>
                <div className="flex gap-2 items-center">
                  <input 
                    type="color" 
                    value={formData.color} 
                    onChange={(e) => handleChange('color', e.target.value)}
                    className="h-10 w-14 rounded cursor-pointer bg-transparent border-0 p-0"
                  />
                  <Input 
                    value={formData.color} 
                    onChange={(e) => handleChange('color', e.target.value)} 
                    placeholder="#2B2D31" 
                    className="flex-1 font-mono uppercase"
                  />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-300 mb-1.5 block">Bitiş Rengi (İptal/Sona Erme)</label>
                <div className="flex gap-2 items-center">
                  <input 
                    type="color" 
                    value={formData.endColor} 
                    onChange={(e) => handleChange('endColor', e.target.value)}
                    className="h-10 w-14 rounded cursor-pointer bg-transparent border-0 p-0"
                  />
                  <Input 
                    value={formData.endColor} 
                    onChange={(e) => handleChange('endColor', e.target.value)} 
                    placeholder="#ED4245" 
                    className="flex-1 font-mono uppercase"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-300 mb-1.5 block">Büyük Görsel URL (Image)</label>
              <Input 
                placeholder="https://..." 
                value={formData.imageUrl} 
                onChange={(e) => handleChange('imageUrl', e.target.value)} 
              />
            </div>
            
            <div>
              <label className="text-sm font-medium text-gray-300 mb-1.5 block">Küçük Görsel URL (Thumbnail)</label>
              <Input 
                placeholder="https://..." 
                value={formData.thumbnailUrl} 
                onChange={(e) => handleChange('thumbnailUrl', e.target.value)} 
              />
            </div>
          </div>
        )}

        {activeTab === 'advanced' && (
          <div className="grid gap-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-300 mb-1.5 block">Zorunlu Rol</label>
                <RoleSelect 
                  roles={roles} 
                  value={formData.requiredRoleId} 
                  onChange={(val) => handleChange('requiredRoleId', val)} 
                  placeholder="Seçilmezse herkes katılabilir"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-300 mb-1.5 block">Bypass Rolü (Zorunluluğu Es Geçer)</label>
                <RoleSelect 
                  roles={roles} 
                  value={formData.bypassRoleId} 
                  onChange={(val) => handleChange('bypassRoleId', val)} 
                  placeholder="Rol seçin"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="col-span-2 sm:col-span-1">
                <label className="text-sm font-medium text-gray-300 mb-1.5 block">Bonus Katılım Rolü</label>
                <RoleSelect 
                  roles={roles} 
                  value={formData.bonusRoleId} 
                  onChange={(val) => handleChange('bonusRoleId', val)} 
                  placeholder="Ekstra şans verecek rol"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="text-sm font-medium text-gray-300 mb-1.5 block">Bonus Katılım Çarpanı</label>
                <Input 
                  type="number" 
                  min="2" 
                  max="10" 
                  value={formData.bonusEntries} 
                  onChange={(e) => handleChange('bonusEntries', e.target.value)} 
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-300 mb-1.5 block">Kazananlara Verilecek Rol</label>
              <RoleSelect 
                roles={roles} 
                value={formData.winnersRoleId} 
                onChange={(val) => handleChange('winnersRoleId', val)} 
                placeholder="Çekiliş bitince kazananlara verilir"
              />
            </div>

            <div className="pt-4 border-t border-white/5 space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-300 mb-1.5 block">Kanal Dışı Bildirim Mesajı (Örn: @everyone)</label>
                <Input 
                  placeholder="@everyone Çekiliş başladı!" 
                  value={formData.createMessage} 
                  onChange={(e) => handleChange('createMessage', e.target.value)} 
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-300 mb-1.5 block">Kazananlara Atılacak DM Mesajı</label>
                <Input 
                  placeholder="Tebrikler! {server} sunucusunda {prize} kazandınız!" 
                  value={formData.winnersDmMessage} 
                  onChange={(e) => handleChange('winnersDmMessage', e.target.value)} 
                />
                <p className="text-xs text-gray-500 mt-1">Değişkenler: {`{prize}`}, {`{server}`}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function TabButton({ active, onClick, icon, label }) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors border-b-2 ${
        active 
          ? 'border-primary text-primary bg-primary/5' 
          : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
