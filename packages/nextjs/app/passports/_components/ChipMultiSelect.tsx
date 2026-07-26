"use client";

import { useState } from "react";
import { PlusIcon, XMarkIcon } from "@heroicons/react/24/outline";

export const ChipMultiSelect = ({
  label,
  hint,
  options,
  selected,
  placeholder,
  onChange,
}: {
  label: string;
  hint: string;
  options: string[];
  selected: string[];
  placeholder: string;
  onChange: (next: string[]) => void;
}) => {
  const [draft, setDraft] = useState("");
  const all = [...options, ...selected.filter(value => !options.includes(value))];

  const toggle = (value: string) =>
    onChange(selected.includes(value) ? selected.filter(entry => entry !== value) : [...selected, value]);

  const add = () => {
    const value = draft.trim();
    if (value && !selected.includes(value)) onChange([...selected, value]);
    setDraft("");
  };

  return (
    <div className="space-y-2">
      <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {all.map(option => {
          const active = selected.includes(option);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(option)}
              className={`badge badge-sm gap-1 font-mono text-xs ${active ? "badge-primary" : "badge-outline text-muted-foreground"}`}
            >
              {option}
              {active && <XMarkIcon className="h-3 w-3" />}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        <input
          value={draft}
          placeholder={placeholder}
          onChange={event => setDraft(event.target.value)}
          onKeyDown={event => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            add();
          }}
          className="input input-bordered input-sm w-full bg-background font-mono text-xs"
        />
        <button type="button" onClick={add} aria-label={`Add ${label}`} className="btn btn-sm btn-outline">
          <PlusIcon className="h-4 w-4" />
        </button>
      </div>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
};
