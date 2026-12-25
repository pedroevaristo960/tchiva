"use client";

import { useEffect, useState } from "react";
import { MIN_QUERY } from "@/lib/filters";
import type { Suggestions } from "@/lib/suggestions";

const DEBOUNCE_MS = 250;
const cache = new Map<string, Suggestions>();

type Result = { term: string; data: Suggestions | null };

/**
 * Sugestões com debounce. Cada tecla cancela o pedido anterior, e o resultado
 * só é usado se ainda corresponder ao texto atual.
 */
export function useSuggestions(text: string, enabled: boolean): { data: Suggestions | null; loading: boolean } {
  const term = text.trim().toLowerCase();
  const active = enabled && term.length >= MIN_QUERY;
  const [result, setResult] = useState<Result | null>(null);
  const cached = active ? cache.get(term) : undefined;

  useEffect(() => {
    if (!active || cache.has(term)) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/sugestoes?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        if (!response.ok) throw new Error(String(response.status));
        const data = (await response.json()) as Suggestions;
        cache.set(term, data);
        setResult({ term, data });
      } catch {
        // Sem sugestões, a pesquisa normal continua a funcionar.
        if (!controller.signal.aborted) setResult({ term, data: null });
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, active]);

  if (!active) return { data: null, loading: false };
  if (cached) return { data: cached, loading: false };
  return { data: null, loading: result?.term !== term };
}
