import { Checkout } from "@/components/POS/Checkout/checkout";
import { HouseholdQuickPanel } from "@/components/POS/HouseholdQuickPanel/householdQuickPanel";
import { SessionControls } from "@/components/POS/SessionControls/sessionControls";
import { getPosHubContext } from "@/lib/pos-hub";
import { createPosService } from "@/modules/pos/pos.service";
import styles from "./caixa.module.css";

type Preselection = {
  sourceType: "pet_appointment" | "service_order";
  sourceId: string;
};

export default async function CashierPage({
  searchParams,
}: {
  searchParams: Promise<{ sourceType?: string; sourceId?: string }>;
}) {
  const params = await searchParams;
  const { auth, supabase, selectedCompany } = await getPosHubContext();

  if (selectedCompany.business_type === "household") {
    const [{ data: members }, { data: shopping }, { data: tasks }, { data: financial }] = await Promise.all([
      supabase
        .from("household_members")
        .select("id,name")
        .eq("company_id", selectedCompany.id)
        .eq("is_active", true)
        .order("name"),
      supabase
        .from("household_shopping_items")
        .select("id,item_name,quantity,unit,estimated_price,priority")
        .eq("company_id", selectedCompany.id)
        .eq("is_purchased", false)
        .order("priority", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("household_tasks")
        .select("id,title,due_date,priority,household_members(name)")
        .eq("company_id", selectedCompany.id)
        .eq("status", "pending")
        .order("due_date", { ascending: true, nullsFirst: false })
        .limit(20),
      supabase
        .from("financial_transactions")
        .select("id,transaction_type,description,amount,status,due_date")
        .eq("company_id", selectedCompany.id)
        .order("created_at", { ascending: false })
        .limit(8),
    ]);

    return (
      <div className={styles.page}>
        <HouseholdQuickPanel
          companyId={selectedCompany.id}
          members={members ?? []}
          shopping={shopping ?? []}
          tasks={tasks ?? []}
          financial={financial ?? []}
        />
      </div>
    );
  }

  let preselect: Preselection | null = null;

  if (params.sourceId && params.sourceType === "pet_appointment") {
    preselect = { sourceType: "pet_appointment", sourceId: params.sourceId };
  } else if (params.sourceId && params.sourceType === "service_order") {
    preselect = { sourceType: "service_order", sourceId: params.sourceId };
  }

  const service = createPosService(supabase, auth, selectedCompany.id);
  const data = await service.loadHome(preselect);

  return (
    <div className={styles.page}>
      <SessionControls session={data.session} companyId={selectedCompany.id} />
      {data.session ? (
        <Checkout
          catalog={data.catalog}
          customers={data.customers}
          sessionId={data.session.id}
          companyId={selectedCompany.id}
          preselectedItem={data.preselectedItem}
        />
      ) : (
        <section className={styles.lockedNotice}>
          <strong>PDV protegido</strong>
          <span>A venda rápida ficará disponível assim que o operador abrir o caixa desta empresa.</span>
        </section>
      )}
    </div>
  );
}
