'use client';
import { useState, useRef, useEffect } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export function SearchableSelect({ options = [], value, onChange, placeholder = "Seçiniz...", emptyText = "Sonuç bulunamadı." }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = options.filter(opt => opt.label.toLowerCase().includes(search.toLowerCase()));
  const selectedOption = options.find(o => o.value === value);

  const handleSelect = (val) => {
    onChange(val);
    setOpen(false);
    setSearch("");
  };

  return (
    <div className="relative w-full" ref={ref}>
      <div 
        className="h-10 w-full rounded-md border border-white/10 bg-[#1a1a2e] px-3 py-2 text-sm text-white cursor-pointer flex justify-between items-center"
        onClick={() => setOpen(!open)}
      >
        <div className="flex items-center truncate">
          {selectedOption ? (
            <>
              {selectedOption.avatar && <img src={selectedOption.avatar} alt="" className="w-5 h-5 rounded-full mr-2 flex-shrink-0" />}
              {selectedOption.color && <div className="w-3 h-3 rounded-full mr-2 flex-shrink-0" style={{ backgroundColor: selectedOption.color }} />}
              <span className="truncate">{selectedOption.label}</span>
            </>
          ) : (
            <span className="text-gray-400">{placeholder}</span>
          )}
        </div>
        <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0 ml-2" />
      </div>

      {open && (
        <div className="absolute z-50 w-full mt-1 bg-[#1a1a2e] border border-white/10 rounded-md shadow-lg max-h-60 flex flex-col">
          <div className="sticky top-0 bg-[#1a1a2e] p-2 border-b border-white/10 z-10">
            <input 
              type="text" 
              className="w-full bg-black/30 border border-white/10 rounded px-2 py-1 text-sm text-white focus:outline-none focus:border-primary" 
              placeholder="Ara..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              autoFocus
            />
          </div>
          <div className="p-1 overflow-auto flex-1">
            {filtered.length === 0 ? (
              <div className="text-sm text-gray-400 p-2 text-center">{emptyText}</div>
            ) : (
              filtered.map(opt => {
                const isSelected = value === opt.value;
                return (
                  <div 
                    key={opt.value}
                    className={cn(
                      "flex items-center px-2 py-1.5 text-sm rounded-sm cursor-pointer hover:bg-white/5",
                      isSelected ? "text-primary font-medium bg-white/5" : "text-gray-200"
                    )}
                    onClick={() => handleSelect(opt.value)}
                  >
                    <div className="w-4 mr-2 flex justify-center flex-shrink-0">
                      {isSelected && <Check className="w-4 h-4" />}
                    </div>
                    {opt.avatar && <img src={opt.avatar} alt="" className="w-5 h-5 rounded-full mr-2 flex-shrink-0" />}
                    {opt.color && <div className="w-3 h-3 rounded-full mr-2 flex-shrink-0" style={{ backgroundColor: opt.color }} />}
                    <span className="truncate">{opt.label}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
