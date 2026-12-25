import "server-only";
import { ApiError, kindFromStatus } from "./errors";
import type { Envelope } from "./types";

const TIMEOUT_MS = 8000;

type QueryValue = string | number | boolean | undefined;

type RequestOptions = {
  query?: Record<string, QueryValue>;
  /** Segundos em cache no servidor. A API publica o catálogo com `max-age=300`. */
  revalidate?: number;
};

function buildUrl(path: string, query: Record<string, QueryValue> = {}) {
  const base = process.env.TCHIVA_API_URL;
  if (!base) {
    throw new ApiError("config", "TCHIVA_API_URL não está definida (ver .env.example).");
  }
  const url = new URL(path.replace(/^\//, ""), base.endsWith("/") ? base : `${base}/`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }
  // Ordem estável: a mesma pesquisa usa sempre a mesma entrada de cache.
  url.searchParams.sort();
  return url;
}

async function send(url: URL, revalidate: number): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (process.env.TCHIVA_API_KEY) headers["X-API-Key"] = process.env.TCHIVA_API_KEY;

  try {
    return await fetch(url, {
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate, tags: ["catalog"] },
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    throw new ApiError(timedOut ? "timeout" : "network", `Falha ao contactar ${url.pathname}`);
  }
}

/**
 * Único ponto de contacto com a Tchiva API. Corre apenas no servidor: a API
 * recusa `X-API-Key` vinda do browser e a chave nunca deve chegar ao cliente.
 */
export async function apiGet<T, M = object>(
  path: string,
  { query, revalidate = 300 }: RequestOptions = {},
): Promise<Envelope<T, M>> {
  const url = buildUrl(path, query);

  let response: Response;
  try {
    response = await send(url, revalidate);
  } catch (error) {
    // Uma falha de rede isolada repete-se uma vez; um timeout não, para não duplicar a espera.
    if (!(error instanceof ApiError) || error.kind !== "network") throw error;
    response = await send(url, revalidate);
  }

  const body = (await response.json().catch(() => null)) as Envelope<T, M> | null;

  if (!response.ok) {
    const error = new ApiError(
      kindFromStatus(response.status),
      body?.message ?? `HTTP ${response.status}`,
      response.status,
      body?.meta?.requestId,
    );
    if (error.kind !== "not_found") {
      console.error(`[tchiva-api] ${url.pathname} → ${response.status} ${body?.meta?.code ?? ""}`);
    }
    throw error;
  }
  if (body?.status !== "success" || body.data === undefined) {
    throw new ApiError("contract", `Resposta inesperada de ${url.pathname}`, response.status);
  }
  return body;
}
