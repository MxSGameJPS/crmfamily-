"use client";

import { useMemo, useState } from "react";
import { archiveCustomer } from "@/lib/actions";
import styles from "./customersTable.module.css";

export type CustomerRow = {
  id: string;
  name: string;
  document?: string | null;
  phone?: string | null;
  email?: string | null;
};

export function CustomersTable({ customers }: { customers: CustomerRow[] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("pt-BR");
    if (!normalized) return customers;

    return customers.filter((customer) =>
      [customer.name, customer.document, customer.phone, customer.email]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("pt-BR")
        .includes(normalized)
    );
  }, [customers, query]);

  return (
    <section className="panel section-gap">
      <div className="panel-head">
        <h2>Clientes ativos</h2>
        <span className="badge">{filtered.length}</span>
      </div>

      <div className={styles.controls}>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Pesquisar cliente por nome, documento, telefone ou e-mail..."
          aria-label="Pesquisar clientes"
        />
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Nome</th><th>Documento</th><th>Telefone</th><th>E-mail</th><th></th></tr>
          </thead>
          <tbody>
            {filtered.map((customer) => (
              <tr key={customer.id}>
                <td><strong>{customer.name}</strong></td>
                <td>{customer.document ?? "—"}</td>
                <td>{customer.phone ?? "—"}</td>
                <td>{customer.email ?? "—"}</td>
                <td>
                  <div className="toolbar">
                    <a className="secondary" href={`/dashboard/clientes/${customer.id}`}>Editar</a>
                    <form action={archiveCustomer}>
                      <input type="hidden" name="id" value={customer.id}/>
                      <button className="danger">Arquivar</button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {!filtered.length ? (
              <tr><td colSpan={5} className="empty">{query ? `Nenhum cliente encontrado para “${query}”.` : "Nenhum cliente cadastrado."}</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}
