export type ApiErrorKind =
  | "network"
  | "timeout"
  | "auth"
  | "rate_limit"
  | "invalid"
  | "not_found"
  | "server"
  | "contract"
  | "config";

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string,
    readonly status?: number,
    readonly requestId?: string | null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function kindFromStatus(status: number): ApiErrorKind {
  if (status === 401 || status === 403) return "auth";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limit";
  if (status >= 500) return "server";
  return "invalid";
}

/** Texto para o utilizador. Nunca expõe a mensagem técnica. */
export function describeError(error: unknown): { title: string; body: string } {
  const kind = error instanceof ApiError ? error.kind : "server";
  switch (kind) {
    case "network":
    case "timeout":
      return {
        title: "Não conseguimos chegar ao catálogo",
        body: "A ligação falhou ou demorou demasiado. A sua pesquisa ficou guardada nesta página.",
      };
    case "rate_limit":
      return {
        title: "Demasiados pedidos neste momento",
        body: "Aguarde cerca de um minuto e tente de novo.",
      };
    case "invalid":
      return {
        title: "Esta pesquisa tem um filtro que não existe",
        body: "O endereço pode estar incompleto ou desatualizado. Limpe os filtros e volte a pesquisar.",
      };
    default:
      return {
        title: "O catálogo está indisponível",
        body: "O problema é do nosso lado. Tente de novo dentro de momentos.",
      };
  }
}
