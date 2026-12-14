"use client";
import { useEffect, useState } from "react";
import { useDebounce } from "@/hooks/useDebounce";
import { Button } from "./Button";
import { inputCls } from "./Field";

/** One consistent filter row for every list page. */
export function FilterBar({
  children, onReset, dirty,
}: { children: React.ReactNode; onReset?: () => void; dirty?: boolean }) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-black/10 bg-white p-4">
      {children}
      {onReset && dirty && <Button variant="ghost" onClick={onReset} className="ml-auto">Clear filters</Button>}
    </div>
  );
}

export function SearchInput({
  value, onChange, placeholder = "Search…",
}: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [local, setLocal] = useState(value);
  const debounced = useDebounce(local, 300);
  useEffect(() => { if (debounced !== value) onChange(debounced); }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setLocal(value); }, [value]); // external reset
  return (
    <label className="block min-w-56 flex-1 text-xs font-medium text-black/60">
      Search
      <input type="search" className={`${inputCls} mt-1`} placeholder={placeholder} value={local} onChange={(e) => setLocal(e.target.value)} />
    </label>
  );
}

export function SelectFilter({
  label, value, onChange, options, allLabel = "All",
}: {
  label: string; value: string; onChange: (v: string) => void;
  options: { value: string; label: string }[]; allLabel?: string;
}) {
  return (
    <label className="block text-xs font-medium text-black/60">
      {label}
      <select className={`${inputCls} mt-1 w-44`} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{allLabel}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function DateFilter({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-xs font-medium text-black/60">
      {label}
      <input type="date" className={`${inputCls} mt-1 w-40`} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
