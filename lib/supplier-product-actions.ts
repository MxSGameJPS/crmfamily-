"use server";

import { revalidatePath } from "next/cache";
import { requireStoreUser } from "@/lib/auth";
import { getCompanyBrand } from "@/lib/company-brand";
import { createClient } from "@/lib/supabase/server";

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function numberValue(formData: FormData, key: string, fallback = 0) {
  const parsed = Number(text(formData, key).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : fallback;
}

async function requireRetailSupplierContext() {
  const auth = await requireStoreUser();
  const supabase = await createClient();
  const { data: company } = await supabase
    .from("companies")
    .select("name,slug")
    .eq("id", auth.companyId!)
    .single();

  const brand = getCompanyBrand(company?.slug, company?.name);
  if (!["sedux", "schemmer"].includes(brand.key)) {
    throw new Error("Comparação de fornecedores disponível apenas para Sedux e Schemmer Cell.");
  }

  return { auth, supabase };
}

export async function upsertSupplierProduct(formData: FormData) {
  const { auth, supabase } = await requireRetailSupplierContext();
  const supplierId = text(formData, "supplier_id");
  const productId = text(formData, "product_id");
  const price = numberValue(formData, "price");
  const minQuantity = Math.max(0.001, numberValue(formData, "min_quantity", 1));

  if (!supplierId || !productId) throw new Error("Selecione o fornecedor e o produto.");
  if (price < 0) throw new Error("Informe um preço válido.");

  const [{ data: supplier }, { data: product }] = await Promise.all([
    supabase.from("suppliers").select("id").eq("id", supplierId).eq("company_id", auth.companyId!).eq("is_active", true).maybeSingle(),
    supabase.from("products").select("id").eq("id", productId).eq("company_id", auth.companyId!).eq("is_active", true).maybeSingle(),
  ]);

  if (!supplier) throw new Error("Fornecedor inválido para esta empresa.");
  if (!product) throw new Error("Produto inválido para esta empresa.");

  const { error } = await supabase.from("supplier_products").upsert({
    company_id: auth.companyId,
    supplier_id: supplierId,
    product_id: productId,
    supplier_product_code: text(formData, "supplier_product_code") || null,
    price,
    min_quantity: minQuantity,
    notes: text(formData, "notes") || null,
    is_active: true,
    created_by: auth.id,
  }, { onConflict: "company_id,supplier_id,product_id" });

  if (error) throw new Error(error.message);

  revalidatePath("/dashboard/fornecedores");
  revalidatePath("/dashboard/produtos");
}

export async function archiveSupplierProduct(formData: FormData) {
  const { auth, supabase } = await requireRetailSupplierContext();
  const id = text(formData, "id");
  if (!id) throw new Error("Oferta não informada.");

  const { error } = await supabase
    .from("supplier_products")
    .update({ is_active: false })
    .eq("id", id)
    .eq("company_id", auth.companyId!);

  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/fornecedores");
}
