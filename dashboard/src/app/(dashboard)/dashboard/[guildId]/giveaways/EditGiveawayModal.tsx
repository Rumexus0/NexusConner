'use client';

import { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { RoleSelect } from '@/components/ui/RoleSelect';
import { useToast } from '@/components/providers/ToastProvider';
import { Palette, Gift, Settings } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

export function EditGiveawayModal({ isOpen, onClose, guildId, giveaway, roles, onSuccess }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('basic');

  const [formData, setFormData] = useState({
    prize: '',
    winnerCount: 1,
    durationValue: '',
    durationUnit: 'h',
    color: '#2B2D31',
    imageUrl: '',
    thumbnailUrl: '',
    createMessage: '',
    winnersDmMessage: '',
    winnersRoleId: '',
    bonusRoleId: '',
    bonusEntries: 2,
  });

  useEffect(() => {
    if (giveaway && isOpen) {
      setFormData({
        prize: giveaway.prize || '',
        winnerCount: giveaway.winner_count || 1,
        durationValue: '', // Reset on open
        durationUnit: 'h',
        color: giveaway.color || '#2B2D31',
        imageUrl: giveaway.image_url || '',
        thumbnailUrl: giveaway.thumbnail_url || '',
        createMessage: giveaway.create_message || '',
        winnersDmMessage: giveaway.winners_dm_message || 'Tebrikler! {server} sunucusunda {prize} kazandınız!',
        winnersRoleId: giveaway.winners_role_id || '',
        bonusRoleId: giveaway.bonus_role_id || '',
        bonusEntries: giveaway.bonus_entries || 2,
      });
      setActiveTab('basic');
    }
  }, [giveaway, isOpen]);

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const calculateDurationMs = () => {
    if (!formData.durationValue) return 0;
    const val = parseInt(String(formData.durationValue)) || 0;
    switch (formData.durationUnit) {
      case 'm': return val * 60 * 1000;
      case 'h': return val * 60 * 60 * 1000;
      case 'd': return val * 24 * 60 * 60 * 1000;
      default: return 0;
    }
  };

  const handleSubmit = async () => {
    if (!formData.prize || !formData.winnerCount) {
      toast({ title: 'Hata', description: 'Lütfen ödül ve kazanan sayısını doldurun.', type: 'error' });
      return;
    }

    const durationMs = calculateDurationMs();
    if (durationMs > 30 * 24 * 60 * 60 * 1000) {
      toast({ title: 'Hata', description: 'Çekiliş süresi en fazla 30 gün uzatılabilir.', type: 'error' });
      return;
    }

    setLoading(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/giveaways/${giveaway.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'edit',
          prize: formData.prize,
          winnerCount: parseInt(String(formData.winnerCount)),
          durationMs,
          color: formData.color,
          imageUrl: formData.imageUrl,
          thumbnailUrl: formData.thumbnailUrl,
          createMessage: formData.createMessage,
          winnersDmMessage: formData.winnersDmMessage,
          winnersRoleId: formData.winnersRoleId,
          bonusRoleId: formData.bonusRoleId,
          bonusEntries: parseInt(String(formData.bonusEntries)),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to edit giveaway');

      toast({ title: 'Başarılı', description: 'Çekiliş başarıyla düzenlendi!', type: 'success' });
      onSuccess();
      onClose();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  if (!giveaway) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Çekilişi Düzenle"
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>İptal</Button>
          <Button variant="primary" onClick={handleSubmit} isLoading={loading}>
            Kaydet
          </Button>
        </>
      }
    >
      <div className="flex flex-col sm:flex-row border-b border-white/10 mb-6 gap-2">
        <TabButton active={activeTab === 'basic'} onClick={() => setActiveTab('basic')} icon={<Gift size={16} />} label="Temel Ayarlar" />
        <TabButton active={activeTab === 'appearance'} onClick={() => setActiveTab('appearance')} icon={<Palette size={16} />} label="Görünüm" />
        <TabButton active={activeTab === 'advanced'} onClick={() => setActiveTab('advanced')} icon={<Settings size={16} />} label="Gelişmiş" />
      </div>

      <div className="space-y-6">
        {activeTab === 'basic' && (
          <div className="grid gap-6 animate-in fade-in zoom-in-95 duration-200">
            <div>
              <label className="text-sm font-medium text-gray-300 mb-1.5 block">Ödül <span className="text-red-400">*</span></label>
              <Input 
                placeholder="Örn: 1 Aylık Nitro" 
                value={formData.prize} 
                onChange={(e) => handleChange('prize', e.target.value)} 
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-300 mb-1.5 block">Yeni Kalan Süre (Şu andan itibaren)</label>
                <div className="flex gap-2">
                  <Input 
                    type="number" 
                    min="1" 
                    placeholder="Opsiyonel"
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
          </div>
        )}

        {activeTab === 'appearance' && (
          <div className="grid gap-6 animate-in fade-in zoom-in-95 duration-200">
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
