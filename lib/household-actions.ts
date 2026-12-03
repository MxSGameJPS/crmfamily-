"use server";

import { revalidatePath } from "next/cache";
import { requireStoreUser } from "@/lib/auth";
import { getCompanyBrand } from "@/lib/company-brand";
import { createClient } from "@/lib/supabase/server";

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optional(formData: FormData, key: string) {
  return text(formData, key) || null;
}

function numberValue(formData: FormData, key: string, fallback = 0) {
  const parsed = Number(text(formData, key).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : fallback;
}

async function requireHousehold() {
  const auth = await requireStoreUser();
  const supabase = await createClient();
  const { data: company } = await supabase
    .from("companies")
    .select("name,slug,business_type")
    .eq("id", auth.companyId!)
    .single();

  const brand = getCompanyBrand(company?.slug, company?.name);
  if (brand.key !== "housepet" && company?.business_type !== "household") {
    throw new Error("Módulo doméstico disponível apenas para o núcleo pessoal/familiar.");
  }

  return { auth, supabase };
}

function revalidateHousehold() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/casa");
  revalidatePath("/dashboard/alertas");
}

export async function createHouseholdMember(formData: FormData) {
  const { auth, supabase } = await requireHousehold();
  const name = text(formData, "name");
  if (!name) throw new Error("Informe o nome.");

  const { error } = await supabase.from("household_members").insert({
    company_id: auth.companyId,
    name,
    relation: optional(formData, "relation"),
    phone: optional(formData, "phone"),
    birth_date: optional(formData, "birth_date"),
    notes: optional(formData, "notes"),
  });

  if (error) throw new Error(error.message);
  revalidateHousehold();
}

export async function archiveHouseholdMember(formData: FormData) {
  const { auth, supabase } = await requireHousehold();
  const { error } = await supabase
    .from("household_members")
    .update({ is_active: false })
    .eq("id", text(formData, "id"))
    .eq("company_id", auth.companyId!);

  if (error) throw new Error(error.message);
  revalidateHousehold();
}

export async function createShoppingItem(formData: FormData) {
  const { auth, supabase } = await requireHousehold();
  const itemName = text(formData, "item_name");
  if (!itemName) throw new Error("Informe o item da compra.");

  const priority = ["low", "normal", "high"].includes(text(formData, "priority"))
    ? text(formData, "priority")
    : "normal";

  const { error } = await supabase.from("household_shopping_items").insert({
    company_id: auth.companyId,
    item_name: itemName,
    category: optional(formData, "category"),
    quantity: Math.max(0.001, numberValue(formData, "quantity", 1)),
    unit: optional(formData, "unit"),
    estimated_price: Math.max(0, numberValue(formData, "estimated_price")),
    priority,
    notes: optional(formData, "notes"),
    created_by: auth.id,
  });

  if (error) throw new Error(error.message);
  revalidateHousehold();
}

export async function toggleShoppingItem(formData: FormData) {
  const { auth, supabase } = await requireHousehold();
  const purchased = text(formData, "purchased") === "true";

  const { error } = await supabase
    .from("household_shopping_items")
    .update({
      is_purchased: purchased,
      purchased_at: purchased ? new Date().toISOString() : null,
    })
    .eq("id", text(formData, "id"))
    .eq("company_id", auth.companyId!);

  if (error) throw new Error(error.message);
  revalidateHousehold();
}

export async function deleteShoppingItem(formData: FormData) {
  const { auth, supabase } = await requireHousehold();
  const { error } = await supabase
    .from("household_shopping_items")
    .delete()
    .eq("id", text(formData, "id"))
    .eq("company_id", auth.companyId!);

  if (error) throw new Error(error.message);
  revalidateHousehold();
}

export async function createHouseholdTask(formData: FormData) {
  const { auth, supabase } = await requireHousehold();
  const title = text(formData, "title");
  if (!title) throw new Error("Informe a tarefa.");

  const priority = ["low", "normal", "high"].includes(text(formData, "priority"))
    ? text(formData, "priority")
    : "normal";

  const assignedMemberId = optional(formData, "assigned_member_id");
  if (assignedMemberId) {
    const { data: member } = await supabase
      .from("household_members")
      .select("id")
      .eq("id", assignedMemberId)
      .eq("company_id", auth.companyId!)
      .eq("is_active", true)
      .maybeSingle();
    if (!member) throw new Error("Responsável inválido para esta família.");
  }

  const { error } = await supabase.from("household_tasks").insert({
    company_id: auth.companyId,
    title,
    assigned_member_id: assignedMemberId,
    due_date: optional(formData, "due_date"),
    priority,
    notes: optional(formData, "notes"),
    created_by: auth.id,
  });

  if (error) throw new Error(error.message);
  revalidateHousehold();
}

export async function updateHouseholdTaskStatus(formData: FormData) {
  const { auth, supabase } = await requireHousehold();
  const status = text(formData, "status") === "done" ? "done" : "pending";

  const { error } = await supabase
    .from("household_tasks")
    .update({
      status,
      completed_at: status === "done" ? new Date().toISOString() : null,
    })
    .eq("id", text(formData, "id"))
    .eq("company_id", auth.companyId!);

  if (error) throw new Error(error.message);
  revalidateHousehold();
}

export async function deleteHouseholdTask(formData: FormData) {
  const { auth, supabase } = await requireHousehold();
  const { error } = await supabase
    .from("household_tasks")
    .delete()
    .eq("id", text(formData, "id"))
    .eq("company_id", auth.companyId!);

  if (error) throw new Error(error.message);
  revalidateHousehold();
}
