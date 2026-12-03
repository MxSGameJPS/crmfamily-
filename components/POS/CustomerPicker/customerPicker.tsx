"use client";

import { useEffect, useMemo, useState } from "react";
import type { PosCustomer } from "@/modules/pos/pos.types";
import styles from "./customerPicker.module.css";

function label(customer: PosCustomer) {
  return customer.phone ? `${customer.name} — ${customer.phone}` : customer.name;
}

export function CustomerPicker({
  customers,
  value,
  onChange,
}: {
  customers: PosCustomer[];
  value: string;
  onChange: (customerId: string) => void;
}) {
  const selected = customers.find((customer) => customer.id === value) ?? null;
  const [query, setQuery] = useState(() => selected ? label(selected) : "");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setQuery(selected ? label(selected) : "");
  }, [selected?.id, selected?.name, selected?.phone]);

  const results = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("pt-BR");
    if (!normalized || selected) return customers.slice(0, 12);

    return customers
      .filter((customer) =>
        [customer.name, customer.phone]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase("pt-BR")
          .includes(normalized)
      )
      .slice(0, 14);
  }, [customers, query, selected]);

  function selectCustomer(customer: PosCustomer) {
    onChange(customer.id);
    setQuery(label(customer));
    setOpen(false);
  }

  function clearCustomer() {
    onChange("");
    setQuery("");
    setOpen(false);
  }

  return (
    <div className={styles.root}>
      <label htmlFor="pos-customer-search">Cliente</label>
      <div className={styles.control}>
        <input
          id="pos-customer-search"
          type="search"
          value={query}
          placeholder="Pesquisar consumidor por nome ou telefone..."
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 140)}
          onChange={(event) => {
            setQuery(event.target.value);
            if (value) onChange("");
            setOpen(true);
          }}
        />
        {value || query ? (
          <button type="button" onClick={clearCustomer} aria-label="Limpar cliente">×</button>
        ) : null}
      </div>

      {open ? (
        <div className={styles.menu} role="listbox" aria-label="Clientes encontrados">
          <button type="button" className={styles.unidentified} onMouseDown={(event) => event.preventDefault()} onClick={clearCustomer}>
            Consumidor não identificado
          </button>
          {results.map((customer) => (
            <button
              type="button"
              key={customer.id}
              className={customer.id === value ? styles.selected : ""}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selectCustomer(customer)}
            >
              <strong>{customer.name}</strong>
              {customer.phone ? <span>{customer.phone}</span> : null}
            </button>
          ))}
          {!results.length ? <p>Nenhum cliente encontrado.</p> : null}
        </div>
      ) : null}
    </div>
  );
}
