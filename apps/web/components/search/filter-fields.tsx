"use client";

import { useId, type ReactNode } from "react";
import type { Category } from "@/lib/api/types";
import { STATUS_FILTERS, type Filters } from "@/lib/filters";
import { STATUS_INFO } from "@/lib/service";
import { slugify } from "@/lib/text";

export type FilterOptions = { categories: Category[]; provinces: string[] };

type Props = { value: Filters; onChange: (next: Filters) => void; options: FilterOptions };

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="border-t border-line py-4 first:border-t-0 first:pt-0">
      <legend className="float-left mb-2 w-full font-bold">{title}</legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  );
}

function Choice(props: { type: "radio" | "checkbox"; name: string; checked: boolean; onSelect: () => void; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control py-1.5 text-[0.9375rem] leading-snug hover:text-brand-strong has-checked:font-semibold lg:min-h-9">
      <input
        type={props.type}
        name={props.name}
        checked={props.checked}
        onChange={props.onSelect}
        className="size-4.5 shrink-0 accent-brand"
      />
      {props.children}
    </label>
  );
}

const selectClass =
  "h-11 w-full rounded-control border border-line-strong bg-surface px-3 text-[0.9375rem] hover:border-brand";

export function FilterFields({ value, onChange, options }: Props) {
  const id = useId();
  const set = (patch: Partial<Filters>) => onChange({ ...value, ...patch, page: undefined });
  const category = options.categories.find((c) => slugify(c.name) === value.category);

  return (
    <>
      <Group title="Província">
        <select
          aria-label="Província"
          value={value.province ?? ""}
          onChange={(event) => set({ province: event.target.value || undefined })}
          className={selectClass}
        >
          <option value="">Todo o país</option>
          {options.provinces.map((name) => (
            <option key={name} value={slugify(name)}>
              {name}
            </option>
          ))}
        </select>
      </Group>

      <Group title="Atendimento">
        {(
          [
            [undefined, "Qualquer forma"],
            ["online", "Com opção online"],
            ["presencial", "Só presencial"],
          ] as const
        ).map(([mode, label]) => (
          <Choice key={label} type="radio" name={`${id}-modo`} checked={value.mode === mode} onSelect={() => set({ mode })}>
            {label}
          </Choice>
        ))}
        <Choice
          type="checkbox"
          name={`${id}-aberto`}
          checked={Boolean(value.openNow)}
          onSelect={() => set({ openNow: value.openNow ? undefined : true })}
        >
          Em horário de atendimento agora
        </Choice>
      </Group>

      <Group title="Categoria">
        <Choice
          type="radio"
          name={`${id}-categoria`}
          checked={!value.category}
          onSelect={() => set({ category: undefined, subcategory: undefined })}
        >
          Todas
        </Choice>
        {options.categories.map((item) => (
          <Choice
            key={item.name}
            type="radio"
            name={`${id}-categoria`}
            checked={slugify(item.name) === value.category}
            onSelect={() => set({ category: slugify(item.name), subcategory: undefined })}
          >
            {item.name}
          </Choice>
        ))}
        {category && category.subcategories.length > 1 && (
          <select
            aria-label={`Subcategoria de ${category.name}`}
            value={value.subcategory ?? ""}
            onChange={(event) => set({ subcategory: event.target.value || undefined })}
            className={`${selectClass} mt-2 animate-rise`}
          >
            <option value="">Todas as subcategorias</option>
            {category.subcategories.map((name) => (
              <option key={name} value={slugify(name)}>
                {name}
              </option>
            ))}
          </select>
        )}
      </Group>

      <Group title="Estado da informação">
        <Choice type="radio" name={`${id}-estado`} checked={!value.status} onSelect={() => set({ status: undefined })}>
          Todos
        </Choice>
        {STATUS_FILTERS.map((status) => (
          <Choice
            key={status}
            type="radio"
            name={`${id}-estado`}
            checked={value.status === status}
            onSelect={() => set({ status })}
          >
            {STATUS_INFO[status].label}
          </Choice>
        ))}
      </Group>
    </>
  );
}
