/* eslint-disable @next/next/no-img-element */
import type { ProductOption } from "./product-picker";

function Stars({ rating, color }: { rating: number; color: string }) {
  return (
    <span aria-label={`${rating} out of 5`} style={{ color, letterSpacing: 1 }}>
      {"★★★★★".slice(0, Math.round(rating))}
      <span style={{ color: "#d1d5db" }}>{"★★★★★".slice(Math.round(rating))}</span>
      <span style={{ color: "#57534e", fontSize: 12, marginLeft: 4 }}>{rating.toFixed(1)}</span>
    </span>
  );
}

/** Admin preview of an affiliate product box, roughly as the site shows it. */
export function ProductPreview({ product: p, compact = false }: { product: ProductOption; compact?: boolean }) {
  const layout = compact ? "compact" : p.layout;
  const btn = (
    <span style={{ display: "inline-block", background: p.accentColor, color: "#fff", fontWeight: 700, padding: layout === "compact" ? "6px 12px" : "10px 18px", borderRadius: 8, fontSize: layout === "compact" ? 12 : 14, whiteSpace: "nowrap" }}>
      {p.buttonLabel || "Check price"} →
    </span>
  );
  const image = p.imageUrl ? (
    <img src={p.imageUrl} alt={p.imageAlt} style={{ width: "100%", height: "100%", objectFit: "contain", background: "#fff" }} />
  ) : (
    <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", background: "#f3f4f6", color: "#9ca3af", fontSize: 12 }}>No image</div>
  );
  const badge = p.badge ? (
    <span style={{ position: "absolute", top: 8, left: 8, background: p.accentColor, color: "#fff", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999, textTransform: "uppercase", letterSpacing: ".04em" }}>{p.badge}</span>
  ) : null;
  const frame: React.CSSProperties = { position: "relative", border: `2px solid ${p.accentColor}`, borderRadius: 14, background: "#fff", overflow: "hidden", fontFamily: "system-ui, sans-serif", color: "#1c1917", margin: "12px 0" };

  if (layout === "compact") {
    return (
      <div style={{ ...frame, display: "flex", alignItems: "center", gap: 12, padding: 10, borderWidth: 1 }}>
        <div style={{ width: 64, height: 64, flexShrink: 0 }}>{image}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.3 }}>{p.name}</div>
          {p.price && <div style={{ fontSize: 13, color: "#57534e" }}>{p.price}</div>}
        </div>
        {btn}
      </div>
    );
  }
  if (layout === "card") {
    return (
      <div style={{ ...frame, maxWidth: 340, marginInline: "auto" }}>
        {badge}
        <div style={{ aspectRatio: "4/3" }}>{image}</div>
        <div style={{ padding: 16, display: "grid", gap: 8 }}>
          <div style={{ fontWeight: 800, fontSize: 18, lineHeight: 1.25 }}>{p.name}</div>
          {p.rating != null && <Stars rating={p.rating} color="#f5a524" />}
          {p.description && <div style={{ fontSize: 14, color: "#44403c", lineHeight: 1.5 }}>{p.description}</div>}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 4 }}>
            <strong style={{ fontSize: 18 }}>{p.price}</strong>
            {btn}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div style={{ ...frame, display: "grid", gridTemplateColumns: "minmax(110px, 180px) 1fr", gap: 16, padding: 14 }}>
      {badge}
      <div style={{ aspectRatio: "1" }}>{image}</div>
      <div style={{ display: "grid", gap: 6, alignContent: "center", minWidth: 0 }}>
        <div style={{ fontWeight: 800, fontSize: 18, lineHeight: 1.25 }}>{p.name}</div>
        {p.rating != null && <Stars rating={p.rating} color="#f5a524" />}
        {p.description && <div style={{ fontSize: 14, color: "#44403c", lineHeight: 1.5 }}>{p.description}</div>}
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 4 }}>
          {p.price && <strong style={{ fontSize: 18 }}>{p.price}</strong>}
          {btn}
        </div>
      </div>
    </div>
  );
}
