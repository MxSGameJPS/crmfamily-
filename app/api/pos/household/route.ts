import { NextResponse } from "next/server";
import { getPosHubContext } from "@/lib/pos-hub";

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function numberValue(value: unknown, fallback = 0) {
  const parsed = Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function priority(value: unknown) {
  const normalized = text(value);
  return ["low", "normal", "high"].includes(normalized) ? normalized : "normal";
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as Record<string, unknown>;
    const action = text(payload.action);
    const companyId = text(payload.companyId);
    if (!companyId) return NextResponse.json({ error: "Núcleo da casa não informado." }, { status: 400 });

    const { auth, supabase, selectedCompany, hubEnabled } = await getPosHubContext(companyId);

    if (!hubEnabled) {
      return NextResponse.json({ error: "Este operador não possui acesso ao PDV Central." }, { status: 403 });
    }

    if (selectedCompany.business_type !== "household") {
      return NextResponse.json({ error: "Selecione Casa & Família para usar esta operação." }, { status: 403 });
    }

    if (action === "financial") {
      const transactionType = text(payload.transaction_type) === "income" ? "income" : "expense";
      const category = text(payload.category);
      const description = text(payload.description);
      const amount = numberValue(payload.amount);
      const status = text(payload.status) === "pending" ? "pending" : "paid";
      const dueDate = text(payload.due_date) || null;

      if (!category || !description) throw new Error("Informe categoria e descrição.");
      if (amount <= 0) throw new Error("Informe um valor maior que zero.");

      const { data, error } = await supabase.from("financial_transactions").insert({
        company_id: selectedCompany.id,
        transaction_type: transactionType,
        category,
        description,
        amount,
        status,
        due_date: dueDate,
        paid_at: status === "paid" ? new Date().toISOString() : null,
        created_by: auth.id,
      }).select("id").single();

      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true, id: data.id });
    }

    if (action === "shopping_add") {
      const itemName = text(payload.item_name);
      if (!itemName) throw new Error("Informe o item da compra.");

      const { data, error } = await supabase.from("household_shopping_items").insert({
        company_id: selectedCompany.id,
        item_name: itemName,
        category: text(payload.category) || null,
        quantity: Math.max(0.001, numberValue(payload.quantity, 1)),
        unit: text(payload.unit) || null,
        estimated_price: Math.max(0, numberValue(payload.estimated_price)),
        priority: priority(payload.priority),
        created_by: auth.id,
      }).select("id").single();

      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true, id: data.id });
    }

    if (action === "shopping_toggle") {
      const id = text(payload.id);
      if (!id) throw new Error("Item da compra não informado.");
      const purchased = payload.purchased === true || text(payload.purchased) === "true";

      const { error } = await supabase
        .from("household_shopping_items")
        .update({
          is_purchased: purchased,
          purchased_at: purchased ? new Date().toISOString() : null,
        })
        .eq("id", id)
        .eq("company_id", selectedCompany.id);

      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }

    if (action === "task_add") {
      const title = text(payload.title);
      if (!title) throw new Error("Informe a tarefa.");

      const assignedMemberId = text(payload.assigned_member_id) || null;
      if (assignedMemberId) {
        const { data: member } = await supabase
          .from("household_members")
          .select("id")
          .eq("id", assignedMemberId)
          .eq("company_id", selectedCompany.id)
          .eq("is_active", true)
          .maybeSingle();
        if (!member) throw new Error("Responsável inválido.");
      }

      const { data, error } = await supabase.from("household_tasks").insert({
        company_id: selectedCompany.id,
        title,
        assigned_member_id: assignedMemberId,
        due_date: text(payload.due_date) || null,
        priority: priority(payload.priority),
        notes: text(payload.notes) || null,
        created_by: auth.id,
      }).select("id").single();

      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true, id: data.id });
    }

    if (action === "task_toggle") {
      const id = text(payload.id);
      if (!id) throw new Error("Tarefa não informada.");
      const done = payload.done === true || text(payload.done) === "true";

      const { error } = await supabase
        .from("household_tasks")
        .update({
          status: done ? "done" : "pending",
          completed_at: done ? new Date().toISOString() : null,
        })
        .eq("id", id)
        .eq("company_id", selectedCompany.id);

      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Operação não reconhecida." }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Não foi possível concluir a operação." },
      { status: 400 },
    );
  }
}
