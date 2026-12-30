import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!url || !key || !email || !password) {
  console.error(
    "Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_EMAIL and ADMIN_PASSWORD in .env.local.",
  );
  process.exit(1);
}

if (password.length < 12) {
  console.error("ADMIN_PASSWORD must be at least 12 characters.");
  process.exit(1);
}

const supabase = createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const created = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
});

let userId = created.data.user?.id;

if (!userId) {
  const listed = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
  const existing = listed.data.users.find((user) => user.email?.toLowerCase() === email);
  if (!existing) {
    console.error(created.error?.message ?? "Could not create the admin user.");
    process.exit(1);
  }
  userId = existing.id;
  console.log("Auth user already exists. Ensuring the admin role is assigned.");
}

const { error } = await supabase.from("user_roles").upsert(
  { user_id: userId, role: "admin" },
  { onConflict: "user_id" },
);

if (error) {
  console.error(error.message);
  process.exit(1);
}

console.log(`Admin access is assigned to ${email}.`);
console.log("Public registration cannot create another admin. Sign in at /admin/login.");
