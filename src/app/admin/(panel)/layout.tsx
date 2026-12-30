import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) {
    return <div className="mx-auto max-w-lg px-6 py-20"><h1 className="font-display text-5xl">Connect Supabase</h1><p className="mt-4 text-sm leading-7">Add the project URL and anon key, run the migration, then bootstrap an admin.</p></div>;
  }
  const { user } = await requireAdmin();
  return <AdminShell email={user.email ?? "Admin"}>{children}</AdminShell>;
}
