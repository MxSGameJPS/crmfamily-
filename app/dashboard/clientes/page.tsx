import { CustomersTable } from "@/components/Customers/CustomersTable/customersTable";
import { PageHeader } from "@/components/page-header";
import { createCustomer } from "@/lib/actions";
import { requireStoreUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function CustomersPage() {
  await requireStoreUser();
  const supabase = await createClient();
  const { data: customers } = await supabase.from("customers").select("*").eq("is_active", true).order("name");
  return <>
    <PageHeader eyebrow="RELACIONAMENTO" title="Clientes" description="Cadastro simples para vendas, histórico e controle de valores a receber." />
    <section className="panel"><div className="panel-head"><h2>Novo cliente</h2></div><div className="panel-body"><form action={createCustomer} className="form-grid">
      <label className="wide">Nome<input name="name" required /></label><label>CPF/CNPJ<input name="document" /></label><label>Telefone<input name="phone" /></label><label>E-mail<input name="email" type="email" /></label><label>Endereço<input name="address" /></label><label className="wide">Observações<textarea name="notes" /></label><div className="form-actions"><button className="primary">Cadastrar cliente</button></div>
    </form></div></section>
    <CustomersTable customers={customers ?? []} />
  </>;
}
