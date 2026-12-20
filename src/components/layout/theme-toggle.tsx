"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";

function subscribe(cb: () => void) {
  const observer = new MutationObserver(cb);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}
const getSnapshot = () => document.documentElement.classList.contains("dark");
const getServerSnapshot = () => false;

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  function set(next: boolean) {
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("webcar-theme", next ? "dark" : "light");
    } catch {
    }
  }

  const btn = "rounded-full px-3 py-1.5 text-xs font-medium transition-colors";
  return (
    <div role="group" aria-label="Colour theme" className="hidden items-center rounded-full border border-line bg-card p-1 sm:flex">
      <button type="button" aria-pressed={!dark} onClick={() => set(false)} className={cn(btn, !dark ? "bg-primary-soft text-primary" : "text-muted hover:text-ink")}>
        Light
      </button>
      <button type="button" aria-pressed={dark} onClick={() => set(true)} className={cn(btn, dark ? "bg-primary-soft text-primary" : "text-muted hover:text-ink")}>
        Dark
      </button>
    </div>
  );
}
