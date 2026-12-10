import Link from "next/link";
import { cacheLife } from "next/cache";
import { getCategories, getLatestPosts } from "@/lib/content";
import { getSettings, type Widget } from "@/lib/options";
import { site } from "@/lib/site";
import { Logo } from "./logo";

const linkCls = "hover:text-white";

async function FooterWidget({ w }: { w: Widget }) {
  let body: React.ReactNode = null;
  if (w.type === "text") {
    body = <p className="whitespace-pre-line text-sm leading-relaxed">{w.text}</p>;
  } else if (w.type === "links") {
    body = (
      <ul className="space-y-1.5 text-sm">
        {w.links.map((l) => <li key={l.href + l.label}><Link href={l.href} className={linkCls}>{l.label}</Link></li>)}
      </ul>
    );
  } else if (w.type === "games") {
    const categories = await getCategories();
    body = (
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
        {categories.map((c) => <li key={c.slug}><Link href={`/${c.slug}`} className={linkCls}>{c.name}</Link></li>)}
      </ul>
    );
  } else if (w.type === "recent") {
    const posts = await getLatestPosts(w.count);
    body = (
      <ul className="space-y-1.5 text-sm">
        {posts.map((p) => <li key={p.slug}><Link href={`/${p.slug}`} className={linkCls}>{p.title}</Link></li>)}
      </ul>
    );
  }
  return (
    <div>
      {w.title && <h2 className="mb-3 font-display text-white">{w.title}</h2>}
      {body}
    </div>
  );
}

export async function Footer() {
  "use cache";
  // Without this the footer uses the default 15-minute lifetime, which made every page
  // (it is on all of them) re-render that often. Admin saves refresh it through its tags.
  cacheLife("days");
  const settings = await getSettings();
  const widgets = settings.widgets.footer;
  const cols = widgets.length + (settings.menus.footer.length ? 1 : 0);
  const grid = cols >= 3 ? "md:grid-cols-[1.4fr_1fr_1fr_1fr]" : cols === 2 ? "md:grid-cols-[1.4fr_1fr_1fr]" : "md:grid-cols-[1.4fr_1fr]";
  return (
    <footer className="mt-20 border-t-4 border-brand bg-ink text-stone-300">
      <div className={`mx-auto grid max-w-6xl gap-10 px-4 py-12 ${grid}`}>
        <div className="space-y-4">
          <div className="inline-block rounded-xl bg-cream p-3">
            <Logo />
          </div>
          <p className="max-w-sm text-sm leading-relaxed">{settings.general.description || site.description}</p>
        </div>
        {widgets.map((w, i) => <FooterWidget key={i} w={w} />)}
        {settings.menus.footer.length > 0 && (
          <div>
            <h2 className="mb-3 font-display text-white">Club</h2>
            <ul className="space-y-1.5 text-sm">
              {settings.menus.footer.map((l) => (
                <li key={l.href + l.label}><Link href={l.href} className={linkCls}>{l.label}</Link></li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs leading-relaxed text-stone-400">
          © {new Date().getFullYear()} {site.name}. An independent fan site. Monopoly, Scrabble, Risk,
          Battleship and other game names are trademarks of their respective owners. We are not
          affiliated with or endorsed by them.
        </p>
      </div>
    </footer>
  );
}
