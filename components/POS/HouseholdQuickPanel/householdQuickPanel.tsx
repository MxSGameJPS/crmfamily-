"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { brl, dateBR } from "@/lib/format";
import styles from "./householdQuickPanel.module.css";

type Member = { id: string; name: string };
type ShoppingItem = {
  id: string;
  item_name: string;
  quantity: number | string;
  unit: string | null;
  estimated_price: number | string;
  priority: string;
};
type Task = {
  id: string;
  title: string;
  due_date: string | null;
  priority: string;
  household_members: { name: string } | { name: string }[] | null;
};
type FinancialRow = {
  id: string;
  transaction_type: string;
  description: string;
  amount: number | string;
  status: string;
  due_date: string | null;
};

export function HouseholdQuickPanel({
  companyId,
  members,
  shopping,
  tasks,
  financial,
}: {
  companyId: string;
  members: Member[];
  shopping: ShoppingItem[];
  tasks: Task[];
  financial: FinancialRow[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function send(action: string, payload: Record<string, unknown>) {
    setPending(action);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/pos/household", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, companyId, ...payload }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Não foi possível concluir a operação.");
      setMessage("Operação salva com sucesso.");
      router.refresh();
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Erro inesperado.");
      return false;
    } finally {
      setPending("");
    }
  }

  async function submitForm(event: FormEvent<HTMLFormElement>, action: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    const ok = await send(action, data);
    if (ok) form.reset();
  }

  return (
    <div className={styles.workspace}>
      <section className={styles.hero}>
        <div>
          <span>CASA & FAMÍLIA</span>
          <h1>Gestão rápida da casa</h1>
          <p>Lance receitas, despesas, compras e tarefas sem sair da frente de caixa.</p>
        </div>
      </section>

      {error ? <div className={styles.error}>{error}</div> : null}
      {message ? <div className={styles.success}>{message}</div> : null}

      <div className={styles.grid}>
        <section className={styles.card}>
          <div className={styles.cardHead}><span>FINANCEIRO</span><strong>Nova receita ou despesa</strong></div>
          <form onSubmit={(event) => void submitForm(event, "financial")}>
            <label>Tipo
              <select name="transaction_type" defaultValue="expense">
                <option value="expense">Despesa</option>
                <option value="income">Receita</option>
              </select>
            </label>
            <label>Categoria<input name="category" required placeholder="Mercado, salário, condomínio..." /></label>
            <label className={styles.wide}>Descrição<input name="description" required /></label>
            <label>Valor (R$)<input name="amount" type="number" min="0.01" step="0.01" required /></label>
            <label>Status
              <select name="status" defaultValue="paid">
                <option value="paid">Pago/recebido</option>
                <option value="pending">Pendente</option>
              </select>
            </label>
            <label>Vencimento<input name="due_date" type="date" /></label>
            <button disabled={Boolean(pending)}>{pending === "financial" ? "Salvando..." : "Lançar no financeiro"}</button>
          </form>
        </section>

        <section className={styles.card}>
          <div className={styles.cardHead}><span>LISTA DE COMPRAS</span><strong>Adicionar item</strong></div>
          <form onSubmit={(event) => void submitForm(event, "shopping_add")}>
            <label className={styles.wide}>Item<input name="item_name" required placeholder="Arroz, detergente, lâmpada..." /></label>
            <label>Categoria<input name="category" placeholder="Mercado, limpeza..." /></label>
            <label>Quantidade<input name="quantity" type="number" min="0.001" step="0.001" defaultValue="1" /></label>
            <label>Unidade<input name="unit" placeholder="un., kg, cx..." /></label>
            <label>Estimativa (R$)<input name="estimated_price" type="number" min="0" step="0.01" defaultValue="0" /></label>
            <label>Prioridade
              <select name="priority" defaultValue="normal">
                <option value="low">Baixa</option>
                <option value="normal">Normal</option>
                <option value="high">Alta</option>
              </select>
            </label>
            <button disabled={Boolean(pending)}>{pending === "shopping_add" ? "Salvando..." : "Adicionar à lista"}</button>
          </form>
        </section>

        <section className={styles.card}>
          <div className={styles.cardHead}><span>ROTINA</span><strong>Nova tarefa</strong></div>
          <form onSubmit={(event) => void submitForm(event, "task_add")}>
            <label className={styles.wide}>Tarefa<input name="title" required placeholder="Pagar conta, organizar cozinha..." /></label>
            <label>Responsável
              <select name="assigned_member_id" defaultValue="">
                <option value="">Sem responsável</option>
                {members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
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
            <label className={styles.wide}>Observações<input name="notes" /></label>
            <button disabled={Boolean(pending)}>{pending === "task_add" ? "Salvando..." : "Adicionar tarefa"}</button>
          </form>
        </section>

        <section className={styles.card}>
          <div className={styles.cardHead}><span>RESUMO</span><strong>Últimos lançamentos</strong></div>
          <div className={styles.financialList}>
            {financial.map((row) => (
              <div key={row.id}>
                <span>{row.transaction_type === "income" ? "Receita" : "Despesa"}</span>
                <strong>{row.description}</strong>
                <b>{row.transaction_type === "income" ? "+" : "−"} {brl(row.amount)}</b>
                <small>{row.status === "paid" ? "Realizado" : row.due_date ? "Vence " + dateBR(row.due_date) : "Pendente"}</small>
              </div>
            ))}
            {!financial.length ? <p>Nenhum lançamento recente.</p> : null}
          </div>
        </section>
      </div>

      <div className={styles.lists}>
        <section className={styles.card}>
          <div className={styles.cardHead}><span>COMPRAS PENDENTES</span><strong>{shopping.length} item(ns)</strong></div>
          <div className={styles.rows}>
            {shopping.map((item) => (
              <div key={item.id}>
                <div><strong>{item.item_name}</strong><small>{item.quantity} {item.unit ?? ""} • {brl(Number(item.estimated_price) * Number(item.quantity))}</small></div>
                <button type="button" onClick={() => void send("shopping_toggle", { id: item.id, purchased: true })}>Comprado</button>
              </div>
            ))}
            {!shopping.length ? <p>Lista de compras em dia.</p> : null}
          </div>
        </section>

        <section className={styles.card}>
          <div className={styles.cardHead}><span>TAREFAS PENDENTES</span><strong>{tasks.length} tarefa(s)</strong></div>
          <div className={styles.rows}>
            {tasks.map((task) => {
              const member = Array.isArray(task.household_members) ? task.household_members[0] : task.household_members;
              return (
                <div key={task.id}>
                  <div><strong>{task.title}</strong><small>{member?.name ?? "Sem responsável"}{task.due_date ? " • " + dateBR(task.due_date) : ""}</small></div>
                  <button type="button" onClick={() => void send("task_toggle", { id: task.id, done: true })}>Concluir</button>
                </div>
              );
            })}
            {!tasks.length ? <p>Sem tarefas pendentes.</p> : null}
          </div>
        </section>
      </div>
    </div>
  );
}
