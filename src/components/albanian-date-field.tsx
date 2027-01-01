"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "cn";
import {
  formatAlbanianDateInput,
  formatAlbanianDateTimeInput,
  parseAlbanianDate,
  parseAlbanianDateTime,
  parseAlbanianTime,
} from "@/lib/albanian-date";

type FieldProps = {
  name: string;
  defaultValue?: string;
  required?: boolean;
  className?: string;
  id?: string;
  onValueChange?: (value: string) => void;
};

function useFormReset(defaultValue: string, restore: (value: string) => void) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const form = root.current?.closest("form");
    if (!form) return;
    const onReset = () => restore(defaultValue);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [defaultValue, restore]);
  return root;
}

export function AlbanianDateField({ name, defaultValue = "", required, className, id, onValueChange }: FieldProps) {
  const picker = useRef<HTMLInputElement>(null);
  const visible = useRef<HTMLInputElement>(null);
  const [iso, setIso] = useState(defaultValue);
  const [text, setText] = useState(formatAlbanianDateInput(defaultValue));
  const root = useFormReset(defaultValue, (value) => {
    setIso(value);
    setText(formatAlbanianDateInput(value));
  });

  function commit(next: string) {
    if (!next.trim()) {
      setIso("");
      setText("");
      onValueChange?.("");
      visible.current?.setCustomValidity(required ? "Shkruani datën si dd.mm.vvvv." : "");
      return;
    }
    const parsed = parseAlbanianDate(next);
    if (!parsed) {
      setIso("");
      visible.current?.setCustomValidity("Shkruani datën si dd.mm.vvvv.");
      return;
    }
    setIso(parsed);
    setText(formatAlbanianDateInput(parsed));
    onValueChange?.(parsed);
    visible.current?.setCustomValidity("");
  }

  return (
    <div ref={root} className={cn("relative flex w-full min-w-0 items-center gap-1", className)}>
      <input type="hidden" name={name} value={iso} />
      <Input
        ref={visible}
        id={id}
        value={text}
        required={required}
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd.mm.vvvv"
        className="min-w-0 flex-1"
        aria-label="Data, formati dd.mm.vvvv"
        onChange={(event) => {
          setText(event.target.value);
          const parsed = parseAlbanianDate(event.target.value);
          setIso(parsed ?? "");
          if (parsed || !event.target.value) onValueChange?.(parsed ?? "");
          event.currentTarget.setCustomValidity(event.target.value && !parsed ? "Shkruani datën si dd.mm.vvvv." : "");
        }}
        onBlur={() => commit(text)}
      />
      <button
        type="button"
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border text-muted-foreground"
        aria-label="Zgjidh datën"
        onClick={() => picker.current?.showPicker?.()}
      >
        <CalendarDays className="size-4" />
      </button>
      <input
        ref={picker}
        type="date"
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute h-0 w-0 opacity-0"
        value={iso}
        onChange={(event) => {
          setIso(event.target.value);
          setText(formatAlbanianDateInput(event.target.value));
          onValueChange?.(event.target.value);
          visible.current?.setCustomValidity("");
        }}
      />
    </div>
  );
}

export function AlbanianDateTimeField({ name, defaultValue = "", required, className, id }: FieldProps) {
  const picker = useRef<HTMLInputElement>(null);
  const visible = useRef<HTMLInputElement>(null);
  const normalized = defaultValue ? parseAlbanianDateTime(defaultValue) ?? defaultValue.slice(0, 16) : "";
  const [iso, setIso] = useState(normalized);
  const [text, setText] = useState(formatAlbanianDateTimeInput(normalized));
  const root = useFormReset(normalized, (value) => {
    setIso(value);
    setText(formatAlbanianDateTimeInput(value));
  });

  function commit(next: string) {
    if (!next.trim()) {
      setIso("");
      setText("");
      visible.current?.setCustomValidity(required ? "Shkruani datën dhe orën si dd.mm.vvvv hh:mm." : "");
      return;
    }
    const parsed = parseAlbanianDateTime(next);
    if (!parsed) {
      setIso("");
      visible.current?.setCustomValidity("Shkruani datën dhe orën si dd.mm.vvvv hh:mm.");
      return;
    }
    setIso(parsed);
    setText(formatAlbanianDateTimeInput(parsed));
    visible.current?.setCustomValidity("");
  }

  return (
    <div ref={root} className={cn("relative flex w-full min-w-0 items-center gap-1", className)}>
      <input type="hidden" name={name} value={iso} />
      <Input
        ref={visible}
        id={id}
        value={text}
        required={required}
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd.mm.vvvv hh:mm"
        className="min-w-0 flex-1"
        aria-label="Data dhe ora, formati dd.mm.vvvv hh:mm"
        onChange={(event) => {
          setText(event.target.value);
          const parsed = parseAlbanianDateTime(event.target.value);
          setIso(parsed ?? "");
          event.currentTarget.setCustomValidity(event.target.value && !parsed ? "Shkruani datën dhe orën si dd.mm.vvvv hh:mm." : "");
        }}
        onBlur={() => commit(text)}
      />
      <button
        type="button"
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border text-muted-foreground"
        aria-label="Zgjidh datën dhe orën"
        onClick={() => picker.current?.showPicker?.()}
      >
        <CalendarDays className="size-4" />
      </button>
      <input
        ref={picker}
        type="datetime-local"
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute h-0 w-0 opacity-0"
        value={iso}
        onChange={(event) => {
          const next = event.target.value.slice(0, 16);
          setIso(next);
          setText(formatAlbanianDateTimeInput(next));
          visible.current?.setCustomValidity("");
        }}
      />
    </div>
  );
}

export function AlbanianTimeField({ name, defaultValue = "", required, className, id }: FieldProps) {
  const visible = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(parseAlbanianTime(defaultValue) ?? defaultValue);
  const [text, setText] = useState(parseAlbanianTime(defaultValue) ?? defaultValue);
  const root = useFormReset(defaultValue, (next) => {
    const parsed = parseAlbanianTime(next) ?? next;
    setValue(parsed);
    setText(parsed);
  });

  return (
    <div ref={root} className={className}>
      <input type="hidden" name={name} value={value} />
      <Input
        ref={visible}
        id={id}
        value={text}
        required={required}
        inputMode="numeric"
        autoComplete="off"
        placeholder="hh:mm"
        aria-label="Ora, formati 24 orë"
        onChange={(event) => {
          setText(event.target.value);
          const parsed = parseAlbanianTime(event.target.value);
          setValue(parsed ?? "");
          event.currentTarget.setCustomValidity(event.target.value && !parsed ? "Shkruani orën si hh:mm." : "");
        }}
        onBlur={() => {
          const parsed = parseAlbanianTime(text);
          if (!text.trim()) {
            setValue("");
            visible.current?.setCustomValidity(required ? "Shkruani orën si hh:mm." : "");
            return;
          }
          if (!parsed) {
            setValue("");
            visible.current?.setCustomValidity("Shkruani orën si hh:mm.");
            return;
          }
          setValue(parsed);
          setText(parsed);
          visible.current?.setCustomValidity("");
        }}
      />
    </div>
  );
}
