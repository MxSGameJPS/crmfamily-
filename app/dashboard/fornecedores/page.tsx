import { PageHeader } from "@/components/page-header";
import { SafeActionForm } from "@/components/safe-action-form";
import { SupplierComparison } from "@/components/Suppliers/SupplierComparison/supplierComparison";
import { archiveSupplier, createSupplier } from "@/lib/actions";
import { requireStoreUser } from "@/lib/auth";
import { getCompanyBrand } from "@/lib/company-brand";
import { brl } from "@/lib/format";
import { relationOne } from "@/lib/supabase/relation";
import { createClient } from "@/lib/supabase/server";
import { archiveSupplierProduct, upsertSupplierProduct } from "@/lib/supplier-product-actions";

export default async function SuppliersPage() {
  const auth = await requireStoreUser();
  const supabase = await createClient();

  const [{ data: company }, { data: suppliers }, { data: products }] = await Promise.all([
    supabase.from("companies").select("name,slug").eq("id", auth.companyId!).single(),
    supabase.from("suppliers").select("*").eq("is_active", true).order("name"),
    supabase.from("products").select("id,name,sku,product_code").eq("is_active", true).order("name"),
  ]);

  const brand = getCompanyBrand(company?.slug, company?.name);
  const comparisonEnabled = brand.key === "sedux" || brand.key === "schemmer";

  const { data: offerRows } = comparisonEnabled
    ? await supabase
        .from("supplier_products")
        .select("id,product_id,supplier_product_code,price,min_quantity,notes,is_active,suppliers(name,phone,email),products(name,sku,product_code)")
        .eq("is_active", true)
        .order("price")
    : { data: [] };

  const offers = (offerRows ?? []).map((row) => {
    const supplier = relationOne(row.suppliers);
    const product = relationOne(row.products);
    return {
      id: row.id,
      productId: row.product_id,
      productName: product?.name ?? "Produto",
      productCode: product?.product_code ?? null,
      sku: product?.sku ?? "—",
      supplierName: supplier?.name ?? "Fornecedor",
      supplierPhone: supplier?.phone ?? null,
      supplierEmail: supplier?.email ?? null,
      supplierProductCode: row.supplier_product_code ?? null,
      price: Number(row.price),
      minQuantity: Number(row.min_quantity),
      notes: row.notes ?? null,
    };
  });

  return <>
    <PageHeader eyebrow="COMPRAS" title="Fornecedores" description="Centralize contatos, produtos fornecidos e compare preços antes de comprar." />

    <section className="panel">
      <div className="panel-head"><h2>Novo fornecedor</h2></div>
      <div className="panel-body">
        <form action={createSupplier} className="form-grid">
          <label className="wide">Empresa / fornecedor<input name="name" required /></label>
          <label>CPF/CNPJ<input name="document" /></label>
          <label>Contato<input name="contact_name" /></label>
          <label>Telefone<input name="phone" /></label>
          <label>E-mail<input name="email" type="email" /></label>
          <label className="wide">Observações<textarea name="notes" /></label>
          <div className="form-actions"><button className="primary">Cadastrar fornecedor</button></div>
        </form>
      </div>
    </section>

    {comparisonEnabled ? (
      <>
        <section className="panel section-gap">
          <div className="panel-head">
            <div>
              <h2>Produto fornecido e preço</h2>
              <p className="muted">Cadastre ou atualize quanto cada fornecedor cobra por um produto.</p>
            </div>
            <span className="badge">{offers.length} oferta(s)</span>
          </div>
          <div className="panel-body">
            <SafeActionForm action={upsertSupplierProduct} className="form-grid" successMessage="Preço do fornecedor salvo com sucesso.">
              <label>Fornecedor
                <select name="supplier_id" required defaultValue="">
                  <option value="">Selecione...</option>
                  {(suppliers ?? []).map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
                </select>
              </label>
              <label>Produto
                <select name="product_id" required defaultValue="">
                  <option value="">Selecione...</option>
                  {(products ?? []).map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} — {product.product_code ? `cód. ${product.product_code} • ` : ""}SKU {product.sku}
                    </option>
                  ))}
                </select>
              </label>
              <label>Código no fornecedor<input name="supplier_product_code" placeholder="Opcional" /></label>
              <label>Preço do fornecedor (R$)<input name="price" type="number" min="0" step="0.01" required /></label>
              <label>Quantidade mínima<input name="min_quantity" type="number" min="0.001" step="0.001" defaultValue="1" /></label>
              <label className="wide">Observações<input name="notes" placeholder="Prazo, frete, condição de pagamento..." /></label>
              <div className="form-actions"><button className="primary">Salvar oferta</button></div>
            </SafeActionForm>
          </div>
        </section>

        <SupplierComparison offers={offers} />

        <section className="panel section-gap">
          <div className="panel-head"><h2>Ofertas cadastradas</h2><span className="badge">{offers.length}</span></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Produto</th><th>Fornecedor</th><th>Preço</th><th>Qtd. mínima</th><th></th></tr></thead>
              <tbody>
                {offers.map((offer) => (
                  <tr key={offer.id}>
                    <td><strong>{offer.productName}</strong><small className="stock-row-note">SKU {offer.sku}</small></td>
                    <td>{offer.supplierName}</td>
                    <td className="amount">{brl(offer.price)}</td>
                    <td>{offer.minQuantity}</td>
                    <td>
                      <form action={archiveSupplierProduct}>
                        <input type="hidden" name="id" value={offer.id} />
                        <button className="danger">Remover oferta</button>
                      </form>
                    </td>
                  </tr>
                ))}
                {!offers.length ? <tr><td colSpan={5} className="empty">Nenhum preço de fornecedor cadastrado.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </section>
      </>
    ) : null}

    <section className="panel section-gap">
      <div className="panel-head"><h2>Fornecedores ativos</h2><span className="badge">{suppliers?.length ?? 0}</span></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Fornecedor</th><th>Documento</th><th>Contato</th><th>Telefone</th><th>E-mail</th><th></th></tr></thead>
          <tbody>
            {suppliers?.map((supplier) => (
              <tr key={supplier.id}>
                <td><strong>{supplier.name}</strong></td>
                <td>{supplier.document ?? "—"}</td>
                <td>{supplier.contact_name ?? "—"}</td>
                <td>{supplier.phone ?? "—"}</td>
                <td>{supplier.email ?? "—"}</td>
                <td>
                  <div className="toolbar">
                    <a className="secondary" href={`/dashboard/fornecedores/${supplier.id}`}>Editar</a>
                    <form action={archiveSupplier}>
                      <input type="hidden" name="id" value={supplier.id}/>
                      <button className="danger">Arquivar</button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {!suppliers?.length ? <tr><td colSpan={6} className="empty">Nenhum fornecedor cadastrado.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </section>
  </>;
}
