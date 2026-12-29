'use client';

import { useMemo, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Search,
  Copy,
  Check,
  ChevronDown,
  X,
  Clock,
  ShieldCheck,
  Layers,
  TerminalSquare,
  Music,
} from 'lucide-react';
import type { CommandsDataset, CommandItem } from '@/lib/commands';
import { CATEGORY_STYLES, PERMISSION_LABELS } from '@/lib/commands';
import { CategoryIcon } from './CategoryIcon';

interface CommandsBrowserProps {
  data: CommandsDataset;
}

type TypeFilter = 'all' | 'prefix' | 'slash' | 'music';

function formatCommandDisplay(cmd: CommandItem, prefix: string) {
  return cmd.type === 'slash' ? `/${cmd.name}` : `${prefix}${cmd.name}`;
}

export function CommandsBrowser({ data }: CommandsBrowserProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlCategory = searchParams.get('kategori') || 'all';

  const [selectedCategory, setSelectedCategory] = useState<string>(urlCategory);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const param = searchParams.get('kategori') || 'all';
    setSelectedCategory(param);
  }, [searchParams]);

  const categoryMap = useMemo(() => {
    const map = new Map(data.categories.map((c) => [c.key, c]));
    return map;
  }, [data.categories]);

  const activeCategoryObj =
    selectedCategory === 'all' ? null : categoryMap.get(selectedCategory) || null;

  const filteredCommands = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr');
    return data.commands.filter((cmd) => {
      if (selectedCategory !== 'all' && cmd.categoryKey !== selectedCategory) return false;
      if (typeFilter === 'prefix' && cmd.type !== 'prefix') return false;
      if (typeFilter === 'slash' && cmd.type !== 'slash') return false;
      if (typeFilter === 'music' && cmd.source !== 'NexusMusic') return false;

      if (!q) return true;
      const fullName = formatCommandDisplay(cmd, data.prefix).toLocaleLowerCase('tr');
      const aliasHit = cmd.aliases.some((a) => a.toLocaleLowerCase('tr').includes(q));
      const subHit = cmd.subcommands.some(
        (s) =>
          s.name.toLocaleLowerCase('tr').includes(q) ||
          s.description.toLocaleLowerCase('tr').includes(q)
      );
      return (
        fullName.includes(q) ||
        cmd.name.toLocaleLowerCase('tr').includes(q) ||
        cmd.description.toLocaleLowerCase('tr').includes(q) ||
        cmd.folder.toLocaleLowerCase('tr').includes(q) ||
        aliasHit ||
        subHit
      );
    });
  }, [data.commands, data.prefix, selectedCategory, typeFilter, query]);

  function handleSelectCategory(key: string) {
    setSelectedCategory(key);
    const nextUrl = key === 'all' ? '/komutlar' : `/komutlar?kategori=${encodeURIComponent(key)}`;
    router.replace(nextUrl, { scroll: false });
  }

  function handleCopy(e: React.MouseEvent, cmd: CommandItem) {
    e.stopPropagation();
    const text = formatCommandDisplay(cmd, data.prefix);
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(cmd.id);
    setTimeout(() => {
      setCopiedId((prev) => (prev === cmd.id ? null : prev));
    }, 1500);
  }

  const headingText = activeCategoryObj
    ? `${activeCategoryObj.label} Komutları`
    : 'Bütün Komutlar';

  const activeBannerStyle = activeCategoryObj
    ? CATEGORY_STYLES[activeCategoryObj.color] || CATEGORY_STYLES.slate
    : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-24 pb-20">
      {/* Banner Header */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-r from-[#17121e] via-[#13111c] to-[#1a121c] px-6 sm:px-10 py-8 sm:py-10 mb-6">
        <div
          className="pointer-events-none absolute -top-24 -left-16 h-64 w-64 rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, #6366f1 0%, transparent 70%)' }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 right-10 h-64 w-64 rounded-full opacity-15 blur-3xl"
          style={{ background: 'radial-gradient(circle, #f43f5e 0%, transparent 70%)' }}
        />

        <div className="relative flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-zinc-300 mb-3">
              <CategoryIcon
                categoryKey={activeCategoryObj?.key || 'all'}
                className={`h-3.5 w-3.5 ${activeBannerStyle?.iconText || 'text-indigo-300'}`}
              />
              <span>Nexus Komut Kütüphanesi</span>
              <span className="text-zinc-600">•</span>
              <span className="font-mono text-zinc-200">Prefix: {data.prefix}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              {headingText}
            </h1>
            <p className="mt-2 text-sm text-zinc-400 max-w-2xl">
              {activeCategoryObj
                ? activeCategoryObj.description
                : 'NexusConner ve NexusMusic botlarında bulunan tüm prefix ve slash komutlarının eksiksiz listesi.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="rounded-xl border border-white/[0.08] bg-black/25 px-3.5 py-2 text-center min-w-[78px]">
              <div className="text-base font-bold text-white leading-tight">{data.total}</div>
              <div className="text-[10px] uppercase tracking-wider text-zinc-400">Toplam</div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-black/25 px-3.5 py-2 text-center min-w-[78px]">
              <div className="text-base font-bold text-sky-300 leading-tight">{data.prefixCount}</div>
              <div className="text-[10px] uppercase tracking-wider text-zinc-400">Prefix</div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-black/25 px-3.5 py-2 text-center min-w-[78px]">
              <div className="text-base font-bold text-indigo-300 leading-tight">{data.slashCount}</div>
              <div className="text-[10px] uppercase tracking-wider text-zinc-400">Slash</div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-black/25 px-3.5 py-2 text-center min-w-[78px]">
              <div className="text-base font-bold text-emerald-300 leading-tight">{data.musicCount}</div>
              <div className="text-[10px] uppercase tracking-wider text-zinc-400">Müzik</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar + Search */}
      <div className="flex flex-col lg:flex-row gap-3 mb-4">
        <div className="flex-1 rounded-2xl border border-white/[0.08] bg-[#121118]/90 p-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => handleSelectCategory('all')}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-rose-500/20 border-rose-400/50 text-rose-100 shadow-sm'
                : 'border-transparent text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]'
            }`}
          >
            Hepsi
          </button>

          {data.categories.map((cat) => {
            const st = CATEGORY_STYLES[cat.color] || CATEGORY_STYLES.slate;
            const isActive = selectedCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => handleSelectCategory(cat.key)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                  isActive
                    ? st.pillActive
                    : 'border-transparent text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]'
                }`}
              >
                {cat.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="relative lg:w-72 shrink-0">
          <div className="flex items-center rounded-2xl border border-white/[0.08] bg-[#121118]/90 px-4 h-[46px] focus-within:border-indigo-400/50 transition-colors">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Komut Ara..."
              className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
                aria-label="Aramayı temizle"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <Search className="h-4 w-4 text-zinc-400 shrink-0" />
            )}
          </div>
        </div>
      </div>

      {/* Type sub-filter row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
          {headingText}{' '}
          <span className="text-zinc-400 font-semibold">({filteredCommands.length})</span>
        </h2>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/[0.07] bg-[#121118]/80 p-1 max-w-full">
          {[
            { id: 'all' as TypeFilter, label: 'Tümü', icon: null },
            { id: 'prefix' as TypeFilter, label: `Prefix (${data.prefix})`, icon: TerminalSquare },
            { id: 'slash' as TypeFilter, label: 'Slash (/)', icon: Layers },
            { id: 'music' as TypeFilter, label: 'Müzik Botu', icon: Music },
          ].map((item) => {
            const Icon = item.icon;
            const active = typeFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTypeFilter(item.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-white/[0.1] text-white'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                }`}
              >
                {Icon && <Icon className="h-3 w-3" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Commands List */}
      {filteredCommands.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#121118]/80 p-12 text-center">
          <p className="text-sm font-medium text-zinc-300">Aramanızla eşleşen komut bulunamadı.</p>
          <p className="text-xs text-zinc-500 mt-1">
            Farklı bir kategori seçmeyi veya arama kelimesini temizlemeyi deneyin.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setTypeFilter('all');
              handleSelectCategory('all');
            }}
            className="mt-4 px-4 py-2 rounded-lg text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.12] text-white transition-colors cursor-pointer"
          >
            Filtreleri Sıfırla
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredCommands.map((cmd) => {
            const cat = categoryMap.get(cmd.categoryKey);
            const st = CATEGORY_STYLES[cat?.color || 'slate'] || CATEGORY_STYLES.slate;
            const display = formatCommandDisplay(cmd, data.prefix);
            const isExpanded = expandedId === cmd.id;
            const isCopied = copiedId === cmd.id;
            const hasDetails =
              Boolean(cmd.usage) ||
              cmd.aliases.length > 0 ||
              cmd.permissions.length > 0 ||
              cmd.subcommands.length > 0 ||
              Boolean(cmd.cooldown);

            return (
              <div
                key={cmd.id}
                onClick={() => setExpandedId(isExpanded ? null : cmd.id)}
                className={`group rounded-2xl border bg-[#16151c]/90 hover:bg-[#1b1a23] transition-all cursor-pointer ${
                  isExpanded ? 'border-white/[0.18]' : 'border-white/[0.07] hover:border-white/[0.14]'
                }`}
              >
                <div className="flex items-center gap-4 px-4 sm:px-5 py-4">
                  {/* Left Icon Box */}
                  <div
                    className={`h-11 w-11 rounded-xl shrink-0 flex items-center justify-center border border-white/[0.06] ${st.iconBg} ${st.iconText}`}
                  >
                    <CategoryIcon categoryKey={cmd.categoryKey} className="h-5 w-5" />
                  </div>

                  {/* Main Text */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-bold text-white tracking-tight font-mono">
                        {display}
                      </span>

                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                          cmd.type === 'slash'
                            ? 'bg-indigo-500/10 text-indigo-300 border-indigo-400/20'
                            : 'bg-sky-500/10 text-sky-300 border-sky-400/20'
                        }`}
                      >
                        {cmd.type === 'slash' ? 'Slash' : 'Prefix'}
                      </span>

                      {cmd.source === 'NexusMusic' && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold border bg-emerald-500/10 text-emerald-300 border-emerald-400/20">
                          NexusMusic
                        </span>
                      )}

                      {cat && selectedCategory === 'all' && (
                        <span
                          className={`hidden sm:inline-flex px-2 py-0.5 rounded-md text-[10px] font-medium border ${st.badge}`}
                        >
                          {cat.label}
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-xs sm:text-[13px] text-zinc-400 leading-relaxed line-clamp-2">
                      {cmd.description}
                    </p>
                  </div>

                  {/* Right Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handleCopy(e, cmd)}
                      title="Komutu kopyala"
                      className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                    >
                      {isCopied ? (
                        <Check className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>

                    {hasDetails && (
                      <ChevronDown
                        className={`h-4 w-4 text-zinc-500 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180 text-zinc-200' : ''
                        }`}
                      />
                    )}
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && hasDetails && (
                  <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                    {cmd.usage && (
                      <div className="rounded-xl bg-black/30 border border-white/[0.05] px-3 py-2.5 sm:col-span-2 lg:col-span-3">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-1">
                          Kullanım
                        </div>
                        <code className="text-zinc-200 font-mono">{cmd.usage}</code>
                      </div>
                    )}

                    {cmd.aliases.length > 0 && (
                      <div className="rounded-xl bg-black/30 border border-white/[0.05] px-3 py-2.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                          Alternatif Kullanımlar
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {cmd.aliases.map((alias) => (
                            <code
                              key={alias}
                              className="px-2 py-0.5 rounded bg-white/[0.06] text-zinc-200 font-mono text-[11px]"
                            >
                              {data.prefix}
                              {alias}
                            </code>
                          ))}
                        </div>
                      </div>
                    )}

                    {cmd.permissions.length > 0 && (
                      <div className="rounded-xl bg-black/30 border border-white/[0.05] px-3 py-2.5">
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                          <ShieldCheck className="h-3 w-3" />
                          <span>Gerekli Yetki</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {cmd.permissions.map((perm) => (
                            <span
                              key={perm}
                              className="px-2 py-0.5 rounded bg-rose-500/10 border border-rose-400/20 text-rose-200 text-[11px]"
                            >
                              {PERMISSION_LABELS[perm] || perm}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {cmd.cooldown && (
                      <div className="rounded-xl bg-black/30 border border-white/[0.05] px-3 py-2.5">
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                          <Clock className="h-3 w-3" />
                          <span>Bekleme Süresi</span>
                        </div>
                        <span className="text-zinc-200 font-medium">{cmd.cooldown} saniye</span>
                      </div>
                    )}

                    {cmd.subcommands.length > 0 && (
                      <div className="rounded-xl bg-black/30 border border-white/[0.05] px-3 py-2.5 sm:col-span-2 lg:col-span-3">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                          Alt Komutlar ({cmd.subcommands.length})
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {cmd.subcommands.map((sub) => (
                            <div
                              key={sub.name}
                              className="rounded-lg bg-white/[0.03] border border-white/[0.05] px-2.5 py-2"
                            >
                              <code className="text-indigo-300 font-mono text-[11px] font-semibold">
                                /{cmd.name} {sub.name}
                              </code>
                              <p className="text-zinc-400 text-[11px] mt-0.5">{sub.description}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
