import { markMessageRead } from "@/actions/admin";
import { formatDateTime } from "@/lib/format";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Messages" };

export default async function MessagesPage() {
  const { supabase } = await requireAdmin();
  const settings = await getSettings();
  const [{ data: messages }, { data: subscribers }] = await Promise.all([
    supabase.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("newsletter_subscribers").select("email, created_at").order("created_at", { ascending: false }).limit(100),
  ]);
  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <section>
        <h1 className="font-display text-5xl">Messages</h1>
        <div className="mt-6 space-y-4">
          {((messages ?? []) as Array<Record<string, unknown>>).map((message) => (
            <article key={String(message.id)} className="border border-line bg-paper p-4 text-sm">
              <p>{String(message.full_name)} · {message.email ? String(message.email) : ""} · {message.phone ? String(message.phone) : ""}</p>
              <p className="mt-2 leading-6">{String(message.message)}</p>
              <p className="mt-2 text-xs text-charcoal/60">{formatDateTime(String(message.created_at), settings?.timezone)} · {message.is_read ? "Read" : "New"}</p>
              {!message.is_read ? <form className="mt-2" action={async () => { "use server"; await markMessageRead(String(message.id)); }}><button className="text-xs tracking-[0.14em] uppercase" type="submit">Mark read</button></form> : null}
            </article>
          ))}
          {(messages ?? []).length === 0 ? <p>No messages.</p> : null}
        </div>
      </section>
      <section>
        <h2 className="font-display text-4xl">Newsletter</h2>
        <ul className="mt-6 space-y-2 text-sm">
          {((subscribers ?? []) as Array<Record<string, unknown>>).map((subscriber) => (
            <li key={String(subscriber.email)} className="border-b border-line py-2">{String(subscriber.email)}</li>
          ))}
          {(subscribers ?? []).length === 0 ? <li>No subscribers.</li> : null}
        </ul>
      </section>
    </div>
  );
}
