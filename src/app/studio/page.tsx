import { redirect } from "next/navigation";
import Studio from "@/components/Studio";
import { getUser } from "@/lib/auth";
import { listGenerations } from "@/lib/generations";

export default async function StudioPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  const history = await listGenerations(user.id);
  return <Studio email={user.email} initialCredits={user.credits} initialHistory={history} />;
}
