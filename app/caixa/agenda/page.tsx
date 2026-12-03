import { redirect } from "next/navigation";
import { Agenda } from "@/components/POS/Agenda/agenda";
import { getPosHubContext } from "@/lib/pos-hub";
import { createPosService } from "@/modules/pos/pos.service";

export default async function CashierAgendaPage() {
  const { auth, supabase, selectedCompany } = await getPosHubContext();
  if (selectedCompany.business_type === "household") redirect("/caixa");
  const service = createPosService(supabase, auth, selectedCompany.id);
  const data = await service.loadAgenda();
  return <Agenda brandKey={data.brandKey} brandName={data.brandName} items={data.items} />;
}
