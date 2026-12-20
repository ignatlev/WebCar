"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { formatDate, REGION_LOCALE } from "@/lib/format";

type Rates = { date: string; rates: Record<string, number>; source: string };

let ratesPromise: Promise<Rates | null> | null = null;
function loadRates() {
  ratesPromise ??= fetch("/api/rates")
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  return ratesPromise;
}

function useRates() {
  const [state, setState] = useState<{ rates: Rates | null; failed: boolean }>({ rates: null, failed: false });
  useEffect(() => {
    let alive = true;
    loadRates().then((r) => alive && setState({ rates: r, failed: !r }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

const KEY = "webcar-currency";
const EVENT = "webcar-currency";
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};
const getCurrency = () => localStorage.getItem(KEY) ?? "";
const useCurrency = () => useSyncExternalStore(subscribe, getCurrency, () => "");

export function ConvertedPrice({ cents }: { cents: number }) {
  const { rates } = useRates();
  const currency = useCurrency();
  if (!rates || !currency || !rates.rates[currency]) return null;
  const value = new Intl.NumberFormat(REGION_LOCALE, { style: "currency", currency }).format((cents / 100) * rates.rates[currency]);
  return <span className="block text-xs text-muted">≈ {value}</span>;
}

export function CurrencyPicker() {
  const { rates, failed } = useRates();
  const currency = useCurrency();

  function change(value: string) {
    if (value) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new Event(EVENT));
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label htmlFor="currency" className="text-muted">
        Show prices also in
      </label>
      <select id="currency" value={currency} onChange={(e) => change(e.target.value)} disabled={!rates} className="rounded-xl border border-line bg-card px-3 py-2">
        <option value="">EUR only</option>
        {rates && Object.keys(rates.rates).map((c) => <option key={c}>{c}</option>)}
      </select>
      {rates && <span className="text-xs text-muted">ECB rates of {formatDate(rates.date)} via Frankfurter. Bookings are charged in EUR.</span>}
      {failed && <span className="text-xs text-muted">Exchange rates are unavailable right now.</span>}
    </div>
  );
}
