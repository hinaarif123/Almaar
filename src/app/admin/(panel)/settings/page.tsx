import { SettingsForm } from "@/components/admin/settings-form";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const settings = await getSettings();
  if (!settings) return <p>Store settings are missing. Run the database migration.</p>;
  return (
    <div>
      <h1 className="font-display text-5xl">Settings</h1>
      <p className="mt-2 mb-8 max-w-2xl text-sm leading-6 text-charcoal/70">Currency starts as PKR and cash on delivery is the default payment. Shipping for the active country is also written to a shipping zone so later Saudi Arabia or UAE rates can sit beside it.</p>
      <SettingsForm settings={settings} />
    </div>
  );
}
