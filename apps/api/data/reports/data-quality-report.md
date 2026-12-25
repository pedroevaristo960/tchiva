# Relatório de Qualidade dos Dados — Tchiva

Gerado em: `2026-12-24T08:32:48.503Z` | Origem: `data/raw` (versão 3.3.0)

## Resumo Executivo

| Métrica | Valor |
|---|---:|
| Registos brutos analisados | 72 |
| Registos normalizados | 72 |
| Publicáveis na API | 69 |
| Não publicáveis (quarentena) | 3 |
| Verificados integralmente (`verified`) | 0 |
| Pendentes de validação (`pending_validation`) | 5 |
| Necessitam revisão (`needs_review`) | 67 |
| Duplicados isolados | 2 |
| Desatualizados isolados | 1 |
| Subcampos corrompidos colocados em quarentena | 41 |
| Completude média | 81% |
| Confiança média verificada | 21% |

## Problemas Detetados nos Registos

| Problema | Ocorrências |
|---|---:|
| `coordinates_are_reference_only_not_verified` | 59 |
| `cost_not_verified` | 57 |
| `missing_direct_contact` | 50 |
| `missing_official_website` | 45 |
| `website_not_verified` | 24 |
| `corrupted_validity_period_quarantined` | 22 |
| `corrupted_legal_basis_quarantined` | 19 |
| `operating_hours_unstructured_or_ambiguous` | 13 |
| `missing_gps_coordinates` | 12 |
| `never_editorially_reviewed` | 8 |
| `missing_operating_hours` | 7 |
| `missing_process_steps` | 6 |
| `potential_semantic_overlap` | 2 |
| `duplicate_candidate` | 2 |
| `outdated_service_possibly_discontinued` | 1 |

## Registos em Quarentena (Excluídos da Publicação Padrão)

- **AO-SER-TRB-003** (employment) — *Inscrição no INSS (Primeiro Emprego)* [duplicate]: Sobreposição direta com AO-SER-005 (Inscrição na Segurança Social - INSS). Além disso, apresenta validity_period copiado incorretamente de subsídio de desemprego.
- **AO-SER-HLT-003** (health) — *Certificado Digital COVID-19* [outdated]: Serviço sinalizado na fonte original como possivelmente descontinuado pós-pandemia e com portal inoperacional.
- **AO-SER-MIG-011** (migration) — *Certificado de Registo Consular* [duplicate]: Duplicado semântico de AO-SER-020 (Inscrição Consular / MIREX), com taxas divergentes (15.000 Kz vs 12.000 Kz) e base legal/validade corrompidas da Lei da Nacionalidade.

## Nota de Integridade

Nenhum serviço foi marcado como `verified` porque nenhum registo possui verificação independente completa de custo, canais de contacto, horários e localização física.
