import { CopyLink } from "./copy-link";

const btn =
  "inline-flex items-center justify-center rounded-lg border-2 border-ink bg-paper px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition hover:-translate-y-0.5 hover:bg-ink hover:text-white";

export function ShareLinks({ url, title }: { url: string; title: string }) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { label: "X", href: `https://x.com/intent/post?url=${u}&text=${t}` },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: "Pinterest", href: `https://pinterest.com/pin/create/button/?url=${u}&description=${t}` },
    { label: "WhatsApp", href: `https://wa.me/?text=${t}%20${u}` },
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {links.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className={btn} aria-label={`Share on ${l.label}`}>
          {l.label}
        </a>
      ))}
      <CopyLink url={url} className={btn} />
    </div>
  );
}
