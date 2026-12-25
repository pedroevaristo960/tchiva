import assert from "node:assert/strict";
import test from "node:test";
import { openState, weekTable } from "../../lib/hours.ts";
import { formatCost, formatDuration, idFromSlug, serviceHref, stripStepNumber } from "../../lib/service.ts";

const cost = (cost_kz: number | null, cost_verified: boolean, currency = "Kz") =>
  formatCost({ financials: { cost_kz, currency }, verification: { criteria: { cost_verified } } });

test("custo zero só é gratuito quando foi confirmado", () => {
  assert.equal(cost(0, true)?.value, "Gratuito");
  assert.equal(cost(0, false)?.value, "Por confirmar");
  assert.equal(cost(null, true), null);
  assert.equal(cost(5828, true)?.value, "5.828 Kz");
  assert.equal(cost(150000, false)?.label, "Custo indicativo");
});

test("URL do serviço contém o nome e devolve o ID", () => {
  const href = serviceHref({ id: "AO-SER-TRP-005", name: "Exame de Condução para 1.ª Habilitação" });
  assert.equal(href, "/servicos/exame-de-conducao-para-1-a-habilitacao-ao-ser-trp-005");
  assert.equal(idFromSlug(href), "AO-SER-TRP-005");
  assert.equal(idFromSlug("qualquer-ao-ser-001"), "AO-SER-001");
  assert.equal(idFromSlug("nada"), null);
});

test("prazos e passos", () => {
  assert.equal(formatDuration(0), "No próprio dia");
  assert.equal(formatDuration(null), null);
  assert.equal(stripStepNumber("1. Agendamento"), "Agendamento");
  assert.equal(stripStepNumber("30 dias depois"), "30 dias depois");
});

const hours = {
  reliable: true,
  is_24h: false,
  schedule: [
    { days: ["MON", "TUE", "WED", "THU", "FRI"], opens: "08:00", closes: "15:30" },
    { days: ["SAT"], opens: "08:00", closes: "13:00" },
  ],
} as Parameters<typeof openState>[0];

test("estado de abertura usa a hora de Luanda (UTC+1)", () => {
  // Quinta, 24/12/2026
  assert.deepEqual(openState(hours, new Date("2026-12-24T07:00:00Z")), { open: true, allDay: false, closes: "15:30" });
  assert.deepEqual(openState(hours, new Date("2026-12-24T06:00:00Z")), { open: false, opens: "08:00", when: "hoje" });
  assert.deepEqual(openState(hours, new Date("2026-12-24T16:00:00Z")), { open: false, opens: "08:00", when: "amanhã" });
  assert.deepEqual(openState(hours, new Date("2026-12-26T14:00:00Z")), { open: false, opens: "08:00", when: "segunda" });
  assert.equal(openState({ ...hours, reliable: false }, new Date()), null);
});

test("horário semanal junta dias iguais", () => {
  assert.deepEqual(weekTable(hours), [
    { label: "Segunda a sexta", hours: "08:00 – 15:30" },
    { label: "Sábado", hours: "08:00 – 13:00" },
    { label: "Domingo", hours: "" },
  ]);
});
