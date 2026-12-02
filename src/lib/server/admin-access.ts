import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/server/auth";

export async function requireAdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "admin") redirect("/");
  return user;
}
