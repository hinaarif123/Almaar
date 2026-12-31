import { Header } from "@/components/brand/header";
import { Footer } from "@/components/brand/footer";
import { getSettings } from "@/services/settings";

export const dynamic = "force-dynamic";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return (
    <div className="flex min-h-screen flex-col">
      {settings?.announcementEnabled && settings.announcementText ? (
        <div className="mx-3 mt-3 rounded-full bg-burgundy px-4 py-2 text-center text-[11px] tracking-[0.18em] text-ivory uppercase sm:mx-5">
          {settings.announcementText}
        </div>
      ) : null}
      <Header />
      <main id="content" className="flex-1">{children}</main>
      <Footer settings={settings} />
    </div>
  );
}
