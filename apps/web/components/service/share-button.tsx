"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";

export function ShareButton({ title, className = "" }: { title: string; className?: string }) {
  const [message, setMessage] = useState<string | null>(null);

  async function share() {
    const url = window.location.origin + window.location.pathname;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setMessage("Ligação copiada");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setMessage("Não foi possível copiar");
    }
    setTimeout(() => setMessage(null), 2500);
  }

  return (
    <button type="button" onClick={share} className={`btn btn-quiet ${className}`}>
      {message === "Ligação copiada" ? <Check className="size-4" aria-hidden /> : <Share2 className="size-4" aria-hidden />}
      <span aria-live="polite">{message ?? "Partilhar"}</span>
    </button>
  );
}
