"use client";

import { useMemo, useState } from "react";
import { brl } from "@/lib/format";
import styles from "./supplierComparison.module.css";

export type SupplierOffer = {
  id: string;
  productId: string;
  productName: string;
  productCode: string | null;
  sku: string;
  supplierName: string;
  supplierPhone: string | null;
  supplierEmail: string | null;
  supplierProductCode: string | null;
  price: number;
  minQuantity: number;
  notes: string | null;
};

export function SupplierComparison({ offers }: { offers: SupplierOffer[] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("pt-BR");
    if (!normalized) return [];

    return offers
      .filter((offer) =>
        [offer.productName, offer.productCode, offer.sku, offer.supplierProductCode]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase("pt-BR")
          .includes(normalized)
      )
      .sort((a, b) => a.price - b.price || a.supplierName.localeCompare(b.supplierName, "pt-BR"));
  }, [offers, query]);

  return (
    <section className="panel section-gap">
      <div className="panel-head">
        <div>
          <h2>Comparar fornecedores por produto</h2>
          <p className={styles.subtitle}>Digite nome, código ou SKU. O menor preço aparece primeiro.</p>
        </div>
        {query ? <span className="badge">{filtered.length} fornecedor(es)</span> : null}
      </div>

      <div className={styles.search}>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ex.: película iPhone 15, 1548 ou CAP-IP15..."
          aria-label="Pesquisar produto nos fornecedores"
        />
      </div>

      {query ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Fornecedor</th><th>Produto</th><th>Código fornecedor</th><th>Preço</th><th>Qtd. mínima</th><th>Contato</th></tr>
            </thead>
            <tbody>
              {filtered.map((offer, index) => (
                <tr key={offer.id} className={index === 0 ? styles.cheapest : ""}>
                  <td>
                    <strong>{offer.supplierName}</strong>
                    {index === 0 ? <small className={styles.best}>MENOR PREÇO</small> : null}
                  </td>
                  <td>
                    <strong>{offer.productName}</strong>
                    <small className={styles.meta}>{offer.productCode ? `Código ${offer.productCode} • ` : ""}SKU {offer.sku}</small>
                  </td>
                  <td>{offer.supplierProductCode ?? "—"}</td>
                  <td className="amount"><strong>{brl(offer.price)}</strong></td>
                  <td>{offer.minQuantity}</td>
                  <td>
                    {offer.supplierPhone ?? offer.supplierEmail ?? "—"}
                    {offer.notes ? <small className={styles.meta}>{offer.notes}</small> : null}
                  </td>
                </tr>
              ))}
              {!filtered.length ? <tr><td colSpan={6} className="empty">Nenhum fornecedor cadastrado para este produto.</td></tr> : null}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={styles.empty}>Digite um produto para comparar os fornecedores cadastrados.</div>
      )}
    </section>
  );
}
