'use client';
import { useId } from 'react';

interface Props<T extends string> {
  legend: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** A small radio group drawn as joined paper tabs; the selected one is inked navy. */
export function Segmented<T extends string>({ legend, options, value, onChange }: Props<T>) {
  const name = useId();
  return (
    <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <legend className="float-left mr-1 text-[0.95rem] font-semibold text-ink-muted">{legend}</legend>
      <div className="inline-flex overflow-hidden rounded-md border border-sheet-edge">
        {options.map((o) => (
          <label
            key={o.value}
            className="relative flex min-h-11 cursor-pointer items-center border-l border-sheet-edge px-3 text-[0.95rem] font-medium first:border-l-0 hover:bg-quote-bg has-checked:bg-stamp has-checked:font-semibold has-checked:text-sheet has-checked:hover:bg-stamp has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-pen"
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="absolute inset-0 z-10 m-0 cursor-pointer appearance-none opacity-0" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
