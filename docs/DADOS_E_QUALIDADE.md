# Dados, Pipeline de Ingestão e Qualidade — Tchiva

O Tchiva separa rigorosamente **dados originais**, **dados normalizados**, **registos em quarentena** e **relatórios de qualidade** dentro de `apps/api/data/`.

---

## Princípio Central

> **Completude não significa verificação.**  
> Um serviço nunca é marcado como `verified` apenas porque possui nome, descrição, telefone ou preço preenchidos.

---

## Organização de `apps/api/data/`

| Diretório | Papel | Regra |
| --- | --- | --- |
| `data/raw/` | Ficheiros originais preservados (`services/*.json` e `manifest.legacy.json`) | **Imutável** sem registo explícito de proveniência. |
| `data/processed/` | Catálogo normalizado (`services/*.json`, `catalog.json`, `categories.json`, `locations.json`) | Gerado pelo pipeline e validado contra `apps/api/schemas/`. |
| `data/quarantine/` | `records.json` — duplicados, serviços descontinuados e subcampos corrompidos | Preservados para auditoria e correção futura, nunca apagados silenciosamente. |
| `data/reports/` | `data-quality-report.json` e `data-quality-report.md` | Gerados automaticamente a cada execução do pipeline. |

---

## Pipeline de Ingestão e Validação

Comandos a partir de `apps/api`:

```bash
# 1. Ingestão, normalização, quarentena e geração de relatórios
npm run data:ingest

# 2. Validação contra JSON Schema (Ajv) e integridade referencial
npm run data:validate
```

### Etapas executadas por `scripts/ingest-and-sanitize.js`

1. Lê os ficheiros imutáveis em `data/raw/services/*.json`.
2. Normaliza categorias, subcategorias, prioridades, URLs (sem converter textos como `"App BAI Directo"` em URL), telefones (`+244...`), formatos de documentos, províncias e horários.
3. Marca horários como `reliable: true` apenas quando dias e intervalos são explícitos (ex.: `Segunda a Sexta: 08:00 - 15:30` ou `24h`).
4. Sinaliza coordenadas genéricas/reutilizadas de Luanda como `precision: "reference_only"` e `verified: false`.
5. Deteta e coloca em quarentena duplicados semânticos, registos descontinuados e subcampos `legal_basis`/`validity_period` corrompidos.
6. Valida todos os registos contra `schemas/service.schema.json` e `schemas/location.schema.json` antes de gravar.
7. Gera `data/reports/data-quality-report.json` e `data/reports/data-quality-report.md`.
8. **Idempotência:** múltiplas execuções produzem exatamente o mesmo resultado sem criar duplicados.

---

## Ciclo de Vida de Verificação

| Estado (`verification.status`) | Significado | Exposto por padrão na API? |
| --- | --- | --- |
| `verified` | Todos os critérios críticos confirmados com evidência independente (`cost`, `website`, `email`, `phone`, `hours`, `location`, `legal_basis`). | Sim (prioridade máxima) |
| `pending_validation` | Registo completo, sem corrupção ou conflitos graves, a aguardar validação institucional final. | Sim |
| `needs_review` | Possui lacunas relevantes (custo não verificado, falta de contacto/website, horas ambíguas, coordenadas de referência ou subcampos em quarentena). | Sim, se `publishable: true` (com score transparente) |
| `rejected` | Inválido ou irrecuperável. | Não |
| `unverified` | Ainda não avaliado. | Conforme `publishable` |

---

## Política de Quarentena (`data/quarantine/records.json`)

1. **Duplicados semânticos (`duplicate`):**
   - `AO-SER-TRB-003` (*Inscrição no INSS - Primeiro Emprego*) — sobreposição direta com `AO-SER-005`.
   - `AO-SER-MIG-011` (*Certificado de Registo Consular*) — duplicado de `AO-SER-020` com taxas divergentes e base legal corrompida.
2. **Desatualizados / Descontinuados (`outdated`):**
   - `AO-SER-HLT-003` (*Certificado Digital COVID-19*) — marcado como `activity_status: "deprecated"` e `publishable: false`.
3. **Subcampos corrompidos (`field_quarantines`):**
   - **41 ocorrências** de `legal_basis` (19) e `validity_period` (22) desalinhadas na fonte original foram removidas da publicação pública (`null`) e preservadas na quarentena para revisão jurídica posterior.

---

## Estado Atual do Catálogo

Métricas reais do último relatório gerado (`apps/api/data/reports/data-quality-report.md`, também acessível via `GET /quality`):

| Métrica | Valor |
| --- | ---: |
| Registos brutos analisados | 72 |
| Registos normalizados | 72 |
| Publicáveis na API | 69 |
| Não publicáveis (quarentena) | 3 |
| Verificados integralmente (`verified`) | 0 |
| Pendentes de validação (`pending_validation`) | 5 |
| Necessitam revisão (`needs_review`) | 67 |
| Subcampos corrompidos em quarentena | 41 |
| Completude média | 81% |
| Confiança média verificada | 21% |
