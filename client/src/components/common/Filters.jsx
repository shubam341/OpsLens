import { Search } from 'lucide-react';

export const SearchInput = ({ value, onChange, placeholder = 'Search…', label = 'Search' }) => (
  <div className="relative min-w-[200px] flex-1">
    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
    <input type="search" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="input pl-9" />
  </div>
);

export const FilterSelect = ({ label, value, onChange, options, allLabel }) => (
  <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="input w-auto min-w-[140px]">
    <option value="">{allLabel || `All ${label.toLowerCase()}`}</option>
    {options.map((o) => {
      const v = typeof o === 'string' ? o : o.value;
      const l = typeof o === 'string' ? o : o.label;
      return <option key={v} value={v}>{l}</option>;
    })}
  </select>
);
