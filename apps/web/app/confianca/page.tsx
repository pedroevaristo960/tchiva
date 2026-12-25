import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { StatusCounts } from "@/components/home-sections";
import { Skeleton } from "@/components/states";
import { CRITERIA_LABELS } from "@/lib/service";

export const metadata: Metadata = {
  title: "Como verificamos",
  description: "O que significa cada estado de verificação no Tchiva e o que confirmar antes de se deslocar.",
  alternates: { canonical: "/confianca" },
};

export default async function TrustPage() {
  await connection();
  return (
    <div className="shell max-w-4xl! space-y-12 py-8 lg:py-12">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Como verificamos a informação</h1>
        <p className="mt-3 max-w-prose text-lg text-ink-muted">
          O Tchiva reúne dados publicados pelas entidades e mostra, em cada serviço, o que já foi confirmado e o que
          falta confirmar.
        </p>
      </header>

      <section>
        <h2 className="text-2xl font-bold">Os estados e quantos serviços há em cada um</h2>
        <div className="mt-4">
          <Suspense fallback={<Skeleton className="h-48 w-full" />}>
            <StatusCounts />
          </Suspense>
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-bold">O que tem de estar confirmado</h2>
        <p className="mt-2 max-w-prose text-ink-muted">
          Um serviço só passa a “Verificado” quando estes pontos têm confirmação independente. Um registo completo mas
          não confirmado continua pendente.
        </p>
        <ul className="mt-4 grid max-w-xl grid-cols-2 gap-x-6 gap-y-2 font-semibold">
          {Object.values(CRITERIA_LABELS).map((label) => (
            <li key={label} className="border-b border-line py-2">
              {label}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-2xl font-bold">O que não garantimos</h2>
        <div className="mt-2 max-w-prose space-y-3 text-ink-muted">
          <p>
            Taxas, horários e documentos podem mudar sem aviso, e cada balcão pode ter exigências próprias. O estado de
            abertura usa o horário registado e não considera feriados nem tolerâncias de ponto.
          </p>
          <p>
            Antes de se deslocar ou de pagar, veja a data de atualização na página do serviço e confirme junto da
            entidade, sobretudo quando o valor aparece como “indicativo”.
          </p>
          <p>O Tchiva não recebe pagamentos nem trata de processos em nome de ninguém.</p>
        </div>
      </section>
    </div>
  );
}
