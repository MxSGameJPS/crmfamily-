import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { SafeActionForm } from "@/components/safe-action-form";
import { requireStoreUser } from "@/lib/auth";
import { getCompanyBrand } from "@/lib/company-brand";
import { brl, dateBR } from "@/lib/format";
import {
  archiveHouseholdMember,
  createHouseholdMember,
  createHouseholdTask,
  createShoppingItem,
  deleteHouseholdTask,
  deleteShoppingItem,
  toggleShoppingItem,
  updateHouseholdTaskStatus,
} from "@/lib/household-actions";
import { relationOne } from "@/lib/supabase/relation";
import { createClient } from "@/lib/supabase/server";

const priorityLabel: Record<string, string> = {
  low: "Baixa",
  normal: "Normal",
  high: "Alta",
};

export default async function HouseholdPage() {
  const auth = await requireStoreUser();
  const supabase = await createClient();

  const { data: company } = await supabase
    .from("companies")
    .select("name,slug,business_type")
    .eq("id", auth.companyId!)
    .single();

  const brand = getCompanyBrand(company?.slug, company?.name);
  if (brand.key !== "housepet" && company?.business_type !== "household") redirect("/dashboard");

  const [{ data: members }, { data: shopping }, { data: tasks }] = await Promise.all([
    supabase.from("household_members").select("*").eq("is_active", true).order("name"),
    supabase.from("household_shopping_items").select("*").order("is_purchased").order("priority", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("household_tasks").select("*,household_members(name)").neq("status", "cancelled").order("status").order("due_date", { ascending: true, nullsFirst: false }),
  ]);

  const pendingShopping = (shopping ?? []).filter((item) => !item.is_purchased);
  const pendingTasks = (tasks ?? []).filter((task) => task.status === "pending");
  const shoppingEstimate = pendingShopping.reduce(
    (total, item) => total + Number(item.estimated_price) * Number(item.quantity),
    0,
  );

  return <>
    <PageHeader
      eyebrow="CASA & FAMÍLIA"
      title="Controle pessoal, familiar e da casa"
      description="Organize pessoas, lista de compras, tarefas e rotinas domésticas em um único lugar."
    />

    <div className="stat-grid">
      <div className="stat-card"><span>Família</span><strong>{members?.length ?? 0}</strong><small>membro(s) ativos</small></div>
      <div className={"stat-card " + (pendingShopping.length ? "warning" : "success")}><span>Lista de compras</span><strong>{pendingShopping.length}</strong><small>{brl(shoppingEstimate)} estimados</small></div>
      <div className={"stat-card " + (pendingTasks.length ? "warning" : "success")}><span>Tarefas pendentes</span><strong>{pendingTasks.length}</strong><small>rotina da casa</small></div>
      <div className="stat-card"><span>Financeiro</span><strong>Casa</strong><small>Use o módulo Financeiro para contas e despesas</small></div>
    </div>

    <div className="grid-2 section-gap">
      <section className="panel">
        <div className="panel-head"><h2>Adicionar membro da família</h2></div>
        <div className="panel-body">
          <SafeActionForm action={createHouseholdMember} className="form-grid" successMessage="Pessoa adicionada.">
            <label className="wide">Nome<input name="name" required /></label>
            <label>Relação<input name="relation" placeholder="Ex.: filha, esposo, mãe..." /></label>
            <label>Telefone<input name="phone" /></label>
            <label>Data de nascimento<input name="birth_date" type="date" /></label>
            <label className="wide">Observações<textarea name="notes" /></label>
            <div className="form-actions"><button className="primary">Adicionar pessoa</button></div>
          </SafeActionForm>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Nova tarefa da casa</h2></div>
        <div className="panel-body">
          <SafeActionForm action={createHouseholdTask} className="form-grid" successMessage="Tarefa adicionada.">
            <label className="wide">Tarefa<input name="title" required placeholder="Ex.: pagar condomínio, limpar garagem..." /></label>
            <label>Responsável
              <select name="assigned_member_id" defaultValue="">
                <option value="">Sem responsável</option>
                {(members ?? []).map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
              </select>
            </label>
            <label>Prazo<input name="due_date" type="date" /></label>
            <label>Prioridade
              <select name="priority" defaultValue="normal">
                <option value="low">Baixa</option>
                <option value="normal">Normal</option>
                <option value="high">Alta</option>
              </select>
            </label>
            <label className="wide">Observações<input name="notes" /></label>
            <div className="form-actions"><button className="primary">Adicionar tarefa</button></div>
          </SafeActionForm>
        </div>
      </section>
    </div>

    <section className="panel section-gap">
      <div className="panel-head">
        <div><h2>Lista de compras</h2><p className="muted">Marque os itens conforme forem comprados.</p></div>
        <span className="badge warning">{pendingShopping.length} pendente(s)</span>
      </div>
      <div className="panel-body">
        <SafeActionForm action={createShoppingItem} className="form-grid" successMessage="Item adicionado à lista.">
          <label className="wide">Item<input name="item_name" required placeholder="Ex.: arroz, detergente, lâmpada..." /></label>
          <label>Categoria<input name="category" placeholder="Mercado, limpeza, manutenção..." /></label>
          <label>Quantidade<input name="quantity" type="number" min="0.001" step="0.001" defaultValue="1" /></label>
          <label>Unidade<input name="unit" placeholder="un., kg, cx..." /></label>
          <label>Valor estimado (R$)<input name="estimated_price" type="number" min="0" step="0.01" defaultValue="0" /></label>
          <label>Prioridade
            <select name="priority" defaultValue="normal">
              <option value="low">Baixa</option>
              <option value="normal">Normal</option>
              <option value="high">Alta</option>
            </select>
          </label>
          <label className="wide">Observações<input name="notes" /></label>
          <div className="form-actions"><button className="primary">Adicionar à lista</button></div>
        </SafeActionForm>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Item</th><th>Categoria</th><th>Qtd.</th><th>Estimativa</th><th>Prioridade</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {(shopping ?? []).map((item) => (
              <tr key={item.id} className={item.is_purchased ? "archived-row" : item.priority === "high" ? "low-stock-row" : ""}>
                <td><strong>{item.item_name}</strong>{item.notes ? <small className="stock-row-note">{item.notes}</small> : null}</td>
                <td>{item.category ?? "—"}</td>
                <td>{item.quantity} {item.unit ?? ""}</td>
                <td className="amount">{brl(Number(item.estimated_price) * Number(item.quantity))}</td>
                <td><span className={"badge " + (item.priority === "high" ? "warning" : "")}>{priorityLabel[item.priority] ?? item.priority}</span></td>
                <td><span className={"badge " + (item.is_purchased ? "success" : "warning")}>{item.is_purchased ? "Comprado" : "Pendente"}</span></td>
                <td>
                  <div className="toolbar">
                    <form action={toggleShoppingItem}>
                      <input type="hidden" name="id" value={item.id} />
                      <input type="hidden" name="purchased" value={item.is_purchased ? "false" : "true"} />
                      <button className="secondary">{item.is_purchased ? "Reabrir" : "Comprado"}</button>
                    </form>
                    <form action={deleteShoppingItem}>
                      <input type="hidden" name="id" value={item.id} />
                      <button className="danger">Excluir</button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {!shopping?.length ? <tr><td colSpan={7} className="empty">Lista de compras vazia.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </section>

    <div className="grid-2 section-gap">
      <section className="panel">
        <div className="panel-head"><h2>Tarefas e rotina</h2><span className="badge">{tasks?.length ?? 0}</span></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Tarefa</th><th>Responsável</th><th>Prazo</th><th>Prioridade</th><th></th></tr></thead>
            <tbody>
              {(tasks ?? []).map((task) => {
                const member = relationOne(task.household_members);
                return (
                  <tr key={task.id} className={task.status === "done" ? "archived-row" : task.priority === "high" ? "low-stock-row" : ""}>
                    <td><strong>{task.title}</strong>{task.notes ? <small className="stock-row-note">{task.notes}</small> : null}</td>
                    <td>{member?.name ?? "—"}</td>
                    <td>{task.due_date ? dateBR(task.due_date) : "—"}</td>
                    <td><span className={"badge " + (task.priority === "high" ? "warning" : "")}>{priorityLabel[task.priority] ?? task.priority}</span></td>
                    <td>
                      <div className="toolbar">
                        <form action={updateHouseholdTaskStatus}>
                          <input type="hidden" name="id" value={task.id} />
                          <input type="hidden" name="status" value={task.status === "done" ? "pending" : "done"} />
                          <button className="secondary">{task.status === "done" ? "Reabrir" : "Concluir"}</button>
                        </form>
                        <form action={deleteHouseholdTask}>
                          <input type="hidden" name="id" value={task.id} />
                          <button className="danger">Excluir</button>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!tasks?.length ? <tr><td colSpan={5} className="empty">Nenhuma tarefa cadastrada.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Família</h2><span className="badge">{members?.length ?? 0}</span></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nome</th><th>Relação</th><th>Nascimento</th><th>Telefone</th><th></th></tr></thead>
            <tbody>
              {(members ?? []).map((member) => (
                <tr key={member.id}>
                  <td><strong>{member.name}</strong>{member.notes ? <small className="stock-row-note">{member.notes}</small> : null}</td>
                  <td>{member.relation ?? "—"}</td>
                  <td>{member.birth_date ? dateBR(member.birth_date) : "—"}</td>
                  <td>{member.phone ?? "—"}</td>
                  <td>
                    <form action={archiveHouseholdMember}>
                      <input type="hidden" name="id" value={member.id} />
                      <button className="danger">Arquivar</button>
                    </form>
                  </td>
                </tr>
              ))}
              {!members?.length ? <tr><td colSpan={5} className="empty">Nenhuma pessoa cadastrada.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </>;
}
