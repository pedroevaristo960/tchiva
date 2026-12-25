# Política de Segurança — Tchiva

A segurança da plataforma Tchiva, dos seus utilizadores e das credenciais operacionais é prioritária.

## Reportar uma Vulnerabilidade

**Não abra issues públicas com detalhes exploráveis de vulnerabilidades.**

Se encontrar uma falha de segurança:
1. Utilize o canal privado **GitHub Security Advisories** deste repositório (`Security -> Advisories -> Report a vulnerability`), ou contacte diretamente o mantenedor.
2. Inclua descrição do problema, passos de reprodução e impacto estimado.
3. Não envie segredos reais, tokens JWT ativos ou dados pessoais de utilizadores.

## Boas Práticas de Operação

Consulte a documentação completa em [docs/SEGURANCA.md](docs/SEGURANCA.md) para detalhes sobre:
- Gestão de `JWT_SECRET`, `DATABASE_URL` e `DIRECT_URL`
- Modos `SERVICE_AUTH_MODE` e `API_KEY_EXPOSURE_MODE`
- Isolamento server-side da `TCHIVA_API_KEY` no frontend
- Configuração de CORS, TLS e reverse proxy (`TRUST_PROXY`)
