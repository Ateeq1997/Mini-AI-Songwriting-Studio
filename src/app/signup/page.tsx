import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { getUser } from "@/lib/auth";

export default async function SignupPage() {
  if (await getUser()) redirect("/studio");
  return <AuthForm mode="signup" />;
}
