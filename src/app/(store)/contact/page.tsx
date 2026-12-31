import { ContactForm } from "@/components/shop/simple-forms";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Contact" };

export default async function ContactPage() {
  const settings = await getSettings();
  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:grid-cols-2">
      <div>
        <p className="text-xs tracking-[0.22em] uppercase">Contact</p>
        <h1 className="mt-3 font-display text-6xl">Write to the house.</h1>
        <div className="mt-8 space-y-2 text-sm leading-7">
          {settings?.contactPhone ? <p>{settings.contactPhone}</p> : null}
          {settings?.contactEmail ? <p>{settings.contactEmail}</p> : null}
          {settings?.contactAddress ? <p>{settings.contactAddress}</p> : null}
          {!settings?.contactEmail && !settings?.contactPhone ? <p>Phone and email are added from the admin settings.</p> : null}
        </div>
      </div>
      <div className="glass rounded-[1.75rem] p-6">
        <ContactForm />
      </div>
    </div>
  );
}
