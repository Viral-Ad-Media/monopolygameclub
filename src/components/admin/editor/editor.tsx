"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { autosavePost, savePost } from "@/app/admin/actions";
import { BLOCK_LABELS, emptyBlock, parseBlocks, serializeBlocks, type Block, type BlockType } from "@/lib/blocks";
import { analyzeSeo, GROUP_LABELS, type TestGroup } from "@/lib/seo";
import * as I from "../icons";
import { MediaPicker, type PickedMedia } from "../media-picker";
import { ProductPicker, type ProductOption } from "../product-picker";
import { ProductPreview } from "../product-preview";
import { ScoreRing } from "../ui";
import { AutoTextarea, BlockView } from "./blocks";

export type EditorPost = {
  id?: number;
  type: "post" | "page";
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  coverImage: string;
  coverAlt: string;
  categoryId: number | null;
  tags: string;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  secondaryKeywords: string;
  showToc: boolean;
  allowComments: boolean;
  status: "draft" | "pending" | "published" | "trash";
  publishedAt: string;
  authorName: string;
};

export type EditorProps = {
  post: EditorPost;
  categories: { id: number; name: string }[];
  usedKeywords: string[];
  minScore: number;
  enforce: boolean;
  siteHost: string;
  canPublish: boolean;
  revisions: number;
  autosave?: { title: string; body: string; excerpt: string; seoTitle: string; seoDescription: string; focusKeyword: string; at: string } | null;
  products: ProductOption[];
  notice?: string;
};

const INSERTABLE: { type: BlockType; icon: React.ComponentType<{ size?: number }> }[] = [
  { type: "paragraph", icon: I.IconParagraph },
  { type: "heading", icon: I.IconHeading },
  { type: "list", icon: I.IconList },
  { type: "image", icon: I.IconImage },
  { type: "gallery", icon: I.IconGallery },
  { type: "columns", icon: I.IconColumns },
  { type: "button", icon: I.IconButton },
  { type: "product", icon: I.IconProduct },
  { type: "quote", icon: I.IconQuote },
  { type: "embed", icon: I.IconVideo },
  { type: "code", icon: I.IconCode },
  { type: "separator", icon: I.IconSeparator },
  { type: "raw", icon: I.IconMarkdown },
];

type Tab = "post" | "block" | "seo";

export function Editor(props: EditorProps) {
  const router = useRouter();
  const [post, setPost] = useState(props.post);
  const [blocks, setBlocks] = useState<Block[]>(() => parseBlocks(props.post.body).map((b, i) => ({ ...b, id: `init${i}` })));
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("post");
  const [sidebar, setSidebar] = useState(true);
  const [codeMode, setCodeMode] = useState(false);
  const [code, setCode] = useState(props.post.body);
  const [inserter, setInserter] = useState<{ at: number } | null>(null);
  const [picker, setPicker] = useState<null | { mode: "single" | "multiple"; onPick: (m: PickedMedia[]) => void }>(null);
  const [productPicker, setProductPicker] = useState<null | ((id: number) => void)>(null);
  const [products, setProducts] = useState(props.products);
  const [message, setMessage] = useState<{ kind: "success" | "error" | "info"; text: string } | null>(props.notice ? { kind: "info", text: props.notice } : null);
  const [dirty, setDirty] = useState(false);
  const [saving, startSaving] = useTransition();
  const [autosavedAt, setAutosavedAt] = useState<string | null>(null);
  const [showAutosave, setShowAutosave] = useState(!!props.autosave);
  const history = useRef<{ past: Block[][]; future: Block[][]; last: number }>({ past: [], future: [], last: 0 });

  const body = useMemo(() => (codeMode ? code : serializeBlocks(blocks)), [codeMode, code, blocks]);

  const seo = useMemo(
    () =>
      analyzeSeo({
        title: post.title,
        seoTitle: post.seoTitle,
        seoDescription: post.seoDescription,
        excerpt: post.excerpt,
        slug: post.slug || slugify(post.title),
        body,
        focusKeyword: post.focusKeyword,
        secondaryKeywords: post.secondaryKeywords,
        coverImage: post.coverImage,
        coverAlt: post.coverAlt,
        usedKeywords: props.usedKeywords,
        siteHost: props.siteHost,
      }),
    [post, body, props.usedKeywords, props.siteHost],
  );
  const gated = post.type === "post" && props.enforce && seo.score < props.minScore;
  const isLive = props.post.status === "published";

  const update = (patch: Partial<EditorPost>) => {
    setPost((p) => ({ ...p, ...patch }));
    setDirty(true);
  };

  const commitBlocks = useCallback((next: Block[] | ((b: Block[]) => Block[])) => {
    setBlocks((prev) => {
      const value = typeof next === "function" ? next(prev) : next;
      const h = history.current;
      const now = Date.now();
      if (now - h.last > 700) {
        h.past.push(prev);
        if (h.past.length > 100) h.past.shift();
        h.future = [];
      }
      h.last = now;
      return value;
    });
    setDirty(true);
  }, []);

  const undo = () => {
    const h = history.current;
    const prev = h.past.pop();
    if (!prev) return;
    setBlocks((cur) => {
      h.future.push(cur);
      return prev;
    });
    h.last = 0;
  };
  const redo = () => {
    const h = history.current;
    const next = h.future.pop();
    if (!next) return;
    setBlocks((cur) => {
      h.past.push(cur);
      return next;
    });
    h.last = 0;
  };

  const updateBlock = (id: string, patch: Partial<Block>) =>
    commitBlocks((bs) => bs.map((b) => (b.id === id ? ({ ...b, ...patch } as Block) : b)));
  const removeBlock = (id: string) =>
    commitBlocks((bs) => {
      const next = bs.filter((b) => b.id !== id);
      return next.length ? next : [emptyBlock("paragraph")];
    });
  const moveBlock = (id: string, dir: -1 | 1) =>
    commitBlocks((bs) => {
      const i = bs.findIndex((b) => b.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= bs.length) return bs;
      const copy = [...bs];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  const duplicateBlock = (id: string) =>
    commitBlocks((bs) => {
      const i = bs.findIndex((b) => b.id === id);
      const copy = [...bs];
      copy.splice(i + 1, 0, { ...structuredClone(bs[i]), id: emptyBlock("separator").id });
      return copy;
    });
  const insertBlock = (type: BlockType, at: number) => {
    const b = emptyBlock(type);
    commitBlocks((bs) => {
      const copy = [...bs];
      copy.splice(at, 0, b);
      return copy;
    });
    setSelected(b.id);
    setInserter(null);
    if (type === "image") setPicker({ mode: "single", onPick: ([m]) => m && updateBlock(b.id, { src: m.url, alt: m.alt } as Partial<Block>) });
    if (type === "gallery") setPicker({ mode: "multiple", onPick: (ms) => updateBlock(b.id, { images: ms.map((m) => ({ src: m.url, alt: m.alt })) } as Partial<Block>) });
    if (type === "product") setProductPicker(() => (pid: number) => updateBlock(b.id, { productId: pid } as Partial<Block>));
    if (["paragraph", "heading", "list", "quote", "code", "raw"].includes(type)) {
      setTimeout(() => document.querySelector<HTMLTextAreaElement>(`[data-block="${b.id}"] textarea`)?.focus(), 30);
    }
    if (type !== "paragraph") setTab("block");
  };
  const splitAfter = (id: string) => {
    const b = emptyBlock("paragraph");
    commitBlocks((bs) => {
      const i = bs.findIndex((x) => x.id === id);
      const copy = [...bs];
      copy.splice(i + 1, 0, b);
      return copy;
    });
    setSelected(b.id);
    setTimeout(() => document.querySelector<HTMLTextAreaElement>(`[data-block="${b.id}"] textarea`)?.focus(), 20);
  };
  const removeAndFocusPrev = (id: string) => {
    const i = blocks.findIndex((b) => b.id === id);
    if (i <= 0) return;
    const prev = blocks[i - 1];
    removeBlock(id);
    setSelected(prev.id);
    setTimeout(() => {
      const t = document.querySelector<HTMLTextAreaElement>(`[data-block="${prev.id}"] textarea`);
      if (t) {
        t.focus();
        t.setSelectionRange(t.value.length, t.value.length);
      }
    }, 20);
  };

  const toggleCode = () => {
    if (codeMode) {
      setBlocks(parseBlocks(code));
      setCodeMode(false);
    } else {
      setCode(serializeBlocks(blocks));
      setCodeMode(true);
    }
  };

  // Keyboard shortcuts: Ctrl/Cmd+S saves, Ctrl/Cmd+Z undo (outside text fields).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save(isLive ? "published" : post.status === "pending" ? "pending" : "draft");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [dirty]);

  // Autosave every 45 seconds while there are unsaved changes.
  const latest = useRef({ post, body, dirty });
  latest.current = { post, body, dirty };
  useEffect(() => {
    const t = setInterval(async () => {
      const { post: p, body: b, dirty: d } = latest.current;
      if (!d || !p.id) return;
      const r = await autosavePost({ id: p.id, title: p.title, excerpt: p.excerpt, body: b, seoTitle: p.seoTitle, seoDescription: p.seoDescription, focusKeyword: p.focusKeyword });
      if (r.ok && r.at) setAutosavedAt(r.at);
    }, 45_000);
    return () => clearInterval(t);
  }, []);

  function save(status: "draft" | "pending" | "published") {
    const fd = new FormData();
    if (post.id) fd.set("id", String(post.id));
    fd.set("type", post.type);
    fd.set("title", post.title);
    fd.set("slug", post.slug);
    fd.set("excerpt", post.excerpt);
    fd.set("body", body);
    fd.set("coverImage", post.coverImage);
    fd.set("coverAlt", post.coverAlt);
    fd.set("categoryId", post.categoryId ? String(post.categoryId) : "");
    fd.set("tags", post.tags);
    fd.set("seoTitle", post.seoTitle);
    fd.set("seoDescription", post.seoDescription);
    fd.set("focusKeyword", post.focusKeyword);
    fd.set("secondaryKeywords", post.secondaryKeywords);
    fd.set("showToc", post.showToc ? "on" : "");
    fd.set("allowComments", post.allowComments ? "on" : "");
    fd.set("status", status);
    fd.set("publishedAt", post.publishedAt);
    startSaving(async () => {
      const r = await savePost(undefined, fd);
      if (!r) return;
      if (r.error && !r.id) {
        setMessage({ kind: "error", text: r.error });
        if (r.score !== undefined) setTab("seo");
        return;
      }
      setDirty(false);
      setMessage(r.error ? { kind: "error", text: r.error } : { kind: "success", text: r.ok ?? "Saved." });
      if (r.error) setTab("seo");
      if (r.status) setPost((p) => ({ ...p, status: r.status as EditorPost["status"], slug: p.slug || slugify(p.title) }));
      if (!post.id && r.id) router.replace(`/admin/${post.type === "post" ? "posts" : "pages"}/${r.id}`);
      else router.refresh();
    });
  }

  const restoreAutosave = () => {
    const a = props.autosave;
    if (!a) return;
    update({ title: a.title, excerpt: a.excerpt, seoTitle: a.seoTitle, seoDescription: a.seoDescription, focusKeyword: a.focusKeyword });
    commitBlocks(parseBlocks(a.body));
    setCode(a.body);
    setShowAutosave(false);
  };

  const selectedBlock = blocks.find((b) => b.id === selected);
  const listHref = post.type === "post" ? "/admin/posts" : "/admin/pages";
  const publishLabel = isLive ? "Update" : !props.canPublish ? "Submit for Review" : post.publishedAt && new Date(post.publishedAt + "Z") > new Date() ? "Schedule" : "Publish";

  return (
    <div className="wpe">
      <div className="wpe-top">
        <Link href={listHref} className="wpe-logo" title={`Back to ${post.type === "post" ? "Posts" : "Pages"}`}>
          <I.IconDashboard size={26} />
        </Link>
        <button className={`wpe-icon-btn ${inserter ? "on" : "primary"}`} title="Add block" onClick={() => setInserter(inserter ? null : { at: blocks.length })} disabled={codeMode}>
          <I.IconPlus />
        </button>
        <button className="wpe-icon-btn wpe-hide-sm" title="Undo" onClick={undo} disabled={codeMode}><I.IconUndo /></button>
        <button className="wpe-icon-btn wpe-hide-sm" title="Redo" onClick={redo} disabled={codeMode}><I.IconRedo /></button>
        <button className={`wpe-icon-btn ${codeMode ? "on" : ""}`} title={codeMode ? "Exit code editor" : "Code editor (Markdown)"} onClick={toggleCode}><I.IconMarkdown /></button>
        <div style={{ flex: 1 }} />
        <span className="wpe-hide-sm" style={{ color: "#757575", fontSize: 12 }}>
          {saving ? "Saving…" : dirty ? (autosavedAt ? `Autosaved ${new Date(autosavedAt).toLocaleTimeString()}` : "Unsaved changes") : "Saved"}
        </span>
        {!isLive && (
          <button className="wpa-btn" style={{ border: 0 }} onClick={() => save(post.status === "pending" ? "pending" : "draft")} disabled={saving}>
            {post.status === "pending" ? "Save as Pending" : "Save draft"}
          </button>
        )}
        {post.id && (
          <a className="wpa-btn wpe-hide-sm" href={isLive && !dirty ? `/${post.slug}` : `/admin/preview/${post.id}`} target="_blank" rel="noreferrer">
            {isLive && !dirty ? "View" : "Preview"}
          </a>
        )}
        <button
          className="wpa-btn wpa-btn-primary"
          onClick={() => save(props.canPublish ? "published" : "pending")}
          disabled={saving || (gated && props.canPublish)}
          title={gated ? `SEO score ${seo.score}/100. Reach ${props.minScore} to publish.` : undefined}
        >
          {gated && props.canPublish ? `${publishLabel} (SEO ${seo.score}/${props.minScore})` : publishLabel}
        </button>
        <button className={`wpe-icon-btn ${tab === "seo" && sidebar ? "on" : ""}`} title="SEO analysis" onClick={() => { setSidebar(true); setTab("seo"); }} style={{ width: "auto", padding: "0 6px" }}>
          <ScoreRing score={seo.score} size={30} />
        </button>
        <button className={`wpe-icon-btn ${sidebar ? "on" : ""}`} title="Settings" onClick={() => setSidebar((s) => !s)}><I.IconSidebar /></button>
      </div>

      <div className="wpe-body">
        <div className="wpe-canvas" onClick={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
          <div className="wpe-canvas-inner">
            {message && (
              <div className={`wpa-notice ${message.kind}`} style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                <p>{message.text}</p>
                <button className="wpa-btn-link" onClick={() => setMessage(null)} aria-label="Dismiss"><I.IconClose size={16} /></button>
              </div>
            )}
            {showAutosave && props.autosave && (
              <div className="wpa-notice warning">
                <p>
                  There is an autosave of this {post.type} from {new Date(props.autosave.at).toLocaleString()} that is newer than the version below.{" "}
                  <button className="wpa-btn-link" onClick={restoreAutosave}>Restore the autosave</button>{" · "}
                  <button className="wpa-btn-link" onClick={() => setShowAutosave(false)}>Dismiss</button>
                </p>
              </div>
            )}
            <AutoTextarea className="wpe-title" placeholder="Add title" value={post.title} onChange={(v) => update({ title: v.replace(/\n/g, " ") })} aria-label="Add title" />
            {codeMode ? (
              <AutoTextarea className="wpe-text code" value={code} onChange={(v) => { setCode(v); setDirty(true); }} aria-label="Markdown" minRows={20} />
            ) : (
              blocks.map((b, i) => (
                <div key={b.id}>
                  <div className="wpe-inserter" style={{ position: "relative" }}>
                    <button title="Add block here" onClick={() => setInserter({ at: i })}><I.IconPlus size={16} /></button>
                    {inserter?.at === i && <InsertMenu onPick={(t) => insertBlock(t, i)} onClose={() => setInserter(null)} />}
                  </div>
                  <BlockView
                    block={b}
                    selected={selected === b.id}
                    onSelect={() => { setSelected(b.id); }}
                    onChange={(patch) => updateBlock(b.id, patch)}
                    onRemove={() => removeBlock(b.id)}
                    onMove={(d) => moveBlock(b.id, d)}
                    onDuplicate={() => duplicateBlock(b.id)}
                    onEnter={() => splitAfter(b.id)}
                    onBackspaceEmpty={() => removeAndFocusPrev(b.id)}
                    onTransform={(type) => commitBlocks((bs) => bs.map((x) => (x.id === b.id ? transform(x, type) : x)))}
                    openMedia={(mode, cb) => setPicker({ mode, onPick: cb })}
                    openProducts={(cb) => setProductPicker(() => cb)}
                    products={products}
                  />
                </div>
              ))
            )}
            {!codeMode && (
              <div style={{ position: "relative", marginTop: 16 }}>
                <button className="wpa-btn" onClick={() => setInserter({ at: blocks.length })}><I.IconPlus size={16} /> Add block</button>
                {inserter?.at === blocks.length && <InsertMenu onPick={(t) => insertBlock(t, blocks.length)} onClose={() => setInserter(null)} />}
              </div>
            )}
          </div>
        </div>

        {sidebar && (
          <aside className="wpe-side" aria-label="Settings">
            <div className="wpe-side-tabs">
              <button className={tab === "post" ? "on" : ""} onClick={() => setTab("post")}>{post.type === "post" ? "Post" : "Page"}</button>
              <button className={tab === "block" ? "on" : ""} onClick={() => setTab("block")}>Block</button>
              <button className={tab === "seo" ? "on" : ""} onClick={() => setTab("seo")}>SEO <span className={`wpa-pill ${seo.score >= props.minScore ? "good" : seo.score >= 50 ? "ok" : "bad"}`} style={{ minWidth: 0, padding: "0 6px", fontSize: 11 }}>{seo.score}</span></button>
            </div>
            {tab === "post" && (
              <PostPanels post={post} update={update} props={props} openMedia={(cb) => setPicker({ mode: "single", onPick: cb })} wordCount={seo.wordCount} />
            )}
            {tab === "block" && (
              <div className="wpe-panel-body" style={{ paddingTop: 16 }}>
                {selectedBlock ? (
                  <BlockSettings block={selectedBlock} onChange={(patch) => updateBlock(selectedBlock.id, patch)} openMedia={(mode, cb) => setPicker({ mode, onPick: cb })} openProducts={(cb) => setProductPicker(() => cb)} products={products} />
                ) : (
                  <p style={{ color: "#757575" }}>Select a block to see its settings.</p>
                )}
              </div>
            )}
            {tab === "seo" && <SeoPanel seo={seo} post={post} update={update} minScore={props.minScore} gated={gated} siteHost={props.siteHost} />}
          </aside>
        )}
      </div>

      {picker && (
        <MediaPicker
          multiple={picker.mode === "multiple"}
          onClose={() => setPicker(null)}
          onPick={(m) => {
            picker.onPick(m);
            setPicker(null);
          }}
        />
      )}
      {productPicker && (
        <ProductPicker
          products={products}
          onCreated={(p) => setProducts((ps) => [p, ...ps])}
          onClose={() => setProductPicker(null)}
          onPick={(id) => {
            productPicker(id);
            setProductPicker(null);
          }}
        />
      )}
    </div>
  );
}

function transform(b: Block, type: BlockType): Block {
  const text = "text" in b ? b.text : b.type === "list" ? b.items.join("\n") : "";
  switch (type) {
    case "paragraph": return { id: b.id, type, text };
    case "heading": return { id: b.id, type, level: 2, text: text.replace(/\n/g, " ") };
    case "quote": return { id: b.id, type, text };
    case "list": return { id: b.id, type, ordered: false, items: text.split("\n").filter(Boolean) };
    default: return b;
  }
}

function InsertMenu({ onPick, onClose }: { onPick: (t: BlockType) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const off = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    setTimeout(() => document.addEventListener("click", off), 0);
    return () => document.removeEventListener("click", off);
  }, [onClose]);
  return (
    <div ref={ref} className="wpe-insert-menu" style={{ top: 28, left: "50%", transform: "translateX(-50%)" }}>
      {INSERTABLE.map(({ type, icon: Icon }) => (
        <button key={type} onClick={() => onPick(type)}>
          <Icon size={22} />
          {BLOCK_LABELS[type]}
        </button>
      ))}
    </div>
  );
}

function Panel({ title, children, initial = true }: { title: string; children: React.ReactNode; initial?: boolean }) {
  const [open, setOpen] = useState(initial);
  return (
    <div className="wpe-panel">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {title} {open ? <I.IconUp size={16} /> : <I.IconDown size={16} />}
      </button>
      {open && <div className="wpe-panel-body">{children}</div>}
    </div>
  );
}

function PostPanels({ post, update, props, openMedia, wordCount }: { post: EditorPost; update: (p: Partial<EditorPost>) => void; props: EditorProps; openMedia: (cb: (m: PickedMedia[]) => void) => void; wordCount: number }) {
  const isPost = post.type === "post";
  return (
    <>
      <Panel title="Summary">
        <label>
          Status
          <select value={post.status === "trash" ? "draft" : post.status} onChange={(e) => update({ status: e.target.value as EditorPost["status"] })}>
            <option value="draft">Draft</option>
            <option value="pending">Pending review</option>
            {props.canPublish && <option value="published">Published</option>}
          </select>
        </label>
        <label>
          Publish date (UTC)
          <input type="datetime-local" value={post.publishedAt} onChange={(e) => update({ publishedAt: e.target.value })} />
        </label>
        <label>
          URL slug
          <input type="text" value={post.slug} placeholder={slugify(post.title)} onChange={(e) => update({ slug: e.target.value })} />
        </label>
        <p style={{ margin: 0, color: "#757575", fontSize: 12 }}>
          /{post.slug || slugify(post.title)} · {wordCount} words · Author: {post.authorName}
        </p>
        {post.id && props.revisions > 0 && (
          <Link href={`/admin/${isPost ? "posts" : "pages"}/${post.id}/revisions`} className="wpa-btn" style={{ justifySelf: "start" }}>
            {props.revisions} Revision{props.revisions === 1 ? "" : "s"}
          </Link>
        )}
      </Panel>
      {isPost && (
        <Panel title="Category">
          <select value={post.categoryId ?? ""} onChange={(e) => update({ categoryId: Number(e.target.value) || null })} aria-label="Category">
            <option value="">Uncategorised</option>
            {props.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Panel>
      )}
      {isPost && (
        <Panel title="Tags">
          <input type="text" value={post.tags} onChange={(e) => update({ tags: e.target.value })} placeholder="strategy, beginners" aria-label="Tags" />
          <span style={{ color: "#757575", fontSize: 12 }}>Separate with commas.</span>
        </Panel>
      )}
      <Panel title="Featured image">
        {post.coverImage ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={post.coverImage} alt={post.coverAlt} style={{ width: "100%", aspectRatio: "16/9", objectFit: "cover", cursor: "pointer" }} onClick={() => openMedia(([m]) => m && update({ coverImage: m.url, coverAlt: post.coverAlt || m.alt }))} />
            <label>
              Alt text
              <input type="text" value={post.coverAlt} onChange={(e) => update({ coverAlt: e.target.value })} />
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="wpa-btn" onClick={() => openMedia(([m]) => m && update({ coverImage: m.url, coverAlt: post.coverAlt || m.alt }))}>Replace</button>
              <button className="wpa-btn wpa-btn-danger" onClick={() => update({ coverImage: "", coverAlt: "" })}>Remove</button>
            </div>
          </>
        ) : (
          <button className="wpa-placeholder wpe-placeholder" style={{ cursor: "pointer" }} onClick={() => openMedia(([m]) => m && update({ coverImage: m.url, coverAlt: m.alt }))}>Set featured image</button>
        )}
      </Panel>
      <Panel title="Excerpt">
        <textarea rows={3} value={post.excerpt} onChange={(e) => update({ excerpt: e.target.value })} aria-label="Excerpt" />
        <span style={{ color: "#757575", fontSize: 12 }}>Shown on cards and as the fallback meta description.</span>
      </Panel>
      <Panel title="Table of contents">
        <label className="inline">
          <input type="checkbox" checked={post.showToc} onChange={(e) => update({ showToc: e.target.checked })} />
          Show a table of contents on this {post.type}
        </label>
        <span style={{ color: "#757575", fontSize: 12 }}>Built from the H2 headings. Shown when there are three or more.</span>
      </Panel>
      <Panel title="Discussion" initial={false}>
        <label className="inline">
          <input type="checkbox" checked={post.allowComments} onChange={(e) => update({ allowComments: e.target.checked })} />
          Allow comments
        </label>
      </Panel>
    </>
  );
}

function SeoPanel({ seo, post, update, minScore, gated, siteHost }: { seo: ReturnType<typeof analyzeSeo>; post: EditorPost; update: (p: Partial<EditorPost>) => void; minScore: number; gated: boolean; siteHost: string }) {
  const groups: TestGroup[] = ["basic", "additional", "title", "readability"];
  const title = post.seoTitle || post.title;
  const desc = post.seoDescription || post.excerpt;
  return (
    <>
      <div className="wpe-panel-body" style={{ paddingTop: 16, justifyItems: "center", textAlign: "center" }}>
        <ScoreRing score={seo.score} size={96} />
        <p style={{ margin: 0, fontWeight: 600 }}>SEO score {seo.score}/100</p>
        {post.type === "post" && (
          <p style={{ margin: 0, color: gated ? "#c62828" : "#1e7e34", fontSize: 12 }}>
            {gated ? `Needs ${minScore}+ to publish. ${minScore - seo.score} points to go.` : "Ready to publish."}
          </p>
        )}
      </div>
      <Panel title="Focus keyword">
        <label>
          Focus keyword
          <input type="text" value={post.focusKeyword} onChange={(e) => update({ focusKeyword: e.target.value })} placeholder="e.g. monopoly strategy" />
        </label>
        <label>
          Secondary keywords
          <input type="text" value={post.secondaryKeywords} onChange={(e) => update({ secondaryKeywords: e.target.value })} placeholder="comma, separated" />
        </label>
        <span style={{ color: "#757575", fontSize: 12 }}>
          {seo.wordCount} words · keyword density {seo.density}%
        </span>
      </Panel>
      <Panel title="Search preview">
        <div className="wpe-serp">
          <div className="url">{siteHost} › {post.slug || slugify(post.title)}</div>
          <div className="t">{title.length > 60 ? title.slice(0, 58) + "…" : title || "Add a title"}</div>
          <div className="d">{desc.length > 160 ? desc.slice(0, 158) + "…" : desc || "Add a meta description."}</div>
        </div>
        <label>
          SEO title <span style={{ textTransform: "none", fontWeight: 400, color: title.length > 60 ? "#c62828" : "#757575" }}>{title.length}/60</span>
          <input type="text" value={post.seoTitle} placeholder={post.title} onChange={(e) => update({ seoTitle: e.target.value })} />
        </label>
        <label>
          Meta description <span style={{ textTransform: "none", fontWeight: 400, color: desc.length > 160 || desc.length < 120 ? "#c62828" : "#757575" }}>{desc.length}/160</span>
          <textarea rows={4} value={post.seoDescription} placeholder={post.excerpt} onChange={(e) => update({ seoDescription: e.target.value })} />
        </label>
      </Panel>
      {groups.map((g) => {
        const tests = seo.tests.filter((t) => t.group === g);
        if (!tests.length) return null;
        const bad = tests.filter((t) => t.status !== "good").length;
        return (
          <Panel key={g} title={`${GROUP_LABELS[g]}${bad ? ` · ${bad} to fix` : " · all good"}`} initial={bad > 0}>
            <div className="wpe-checks">
              {tests.map((t) => (
                <div key={t.id} className="wpe-check">
                  <span className={`dot ${t.status}`}>{t.status === "good" ? "✓" : t.status === "ok" ? "!" : "✕"}</span>
                  <span>
                    <strong style={{ fontWeight: 600 }}>{t.label}.</strong> {t.message}
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        );
      })}
    </>
  );
}

function BlockSettings({ block, onChange, openMedia, openProducts, products }: { block: Block; onChange: (p: Partial<Block>) => void; openMedia: (mode: "single" | "multiple", cb: (m: PickedMedia[]) => void) => void; openProducts: (cb: (id: number) => void) => void; products: ProductOption[] }) {
  const set = (p: Record<string, unknown>) => onChange(p as Partial<Block>);
  return (
    <>
      <p style={{ margin: 0, fontWeight: 600, fontSize: 14 }}>{BLOCK_LABELS[block.type]}</p>
      {block.type === "heading" && (
        <label>
          Level
          <select value={block.level} onChange={(e) => set({ level: Number(e.target.value) })}>
            <option value={2}>H2 (section)</option>
            <option value={3}>H3</option>
            <option value={4}>H4</option>
          </select>
        </label>
      )}
      {block.type === "list" && (
        <label className="inline">
          <input type="checkbox" checked={block.ordered} onChange={(e) => set({ ordered: e.target.checked })} /> Numbered list
        </label>
      )}
      {block.type === "image" && (
        <>
          <button className="wpa-btn" onClick={() => openMedia("single", ([m]) => m && set({ src: m.url, alt: block.alt || m.alt }))}>{block.src ? "Replace image" : "Choose image"}</button>
          <label>Alt text<input type="text" value={block.alt} onChange={(e) => set({ alt: e.target.value })} /></label>
          <label>Caption<input type="text" value={block.caption} onChange={(e) => set({ caption: e.target.value })} /></label>
          <label>Link to (optional)<input type="url" value={block.link} placeholder="https://" onChange={(e) => set({ link: e.target.value })} /></label>
        </>
      )}
      {block.type === "gallery" && (
        <>
          <label>
            Columns
            <input type="range" min={1} max={6} value={block.columns} onChange={(e) => set({ columns: Number(e.target.value) })} /> {block.columns}
          </label>
          <button className="wpa-btn" onClick={() => openMedia("multiple", (ms) => set({ images: [...block.images, ...ms.map((m) => ({ src: m.url, alt: m.alt }))] }))}>Add images</button>
          {block.images.map((img, i) => (
            <label key={i}>
              Image {i + 1} alt text
              <span style={{ display: "flex", gap: 4 }}>
                <input type="text" value={img.alt} onChange={(e) => set({ images: block.images.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)) })} />
                <button className="wpa-btn wpa-btn-sm wpa-btn-danger" onClick={() => set({ images: block.images.filter((_, j) => j !== i) })}>✕</button>
              </span>
            </label>
          ))}
        </>
      )}
      {block.type === "columns" && (
        <label>
          Number of columns
          <select value={block.cols.length} onChange={(e) => {
            const n = Number(e.target.value);
            set({ cols: Array.from({ length: n }, (_, i) => block.cols[i] ?? "") });
          }}>
            {[2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      )}
      {block.type === "button" && (
        <>
          <label>Text<input type="text" value={block.label} onChange={(e) => set({ label: e.target.value })} /></label>
          <label>Link<input type="url" value={block.url} placeholder="https:// or /page" onChange={(e) => set({ url: e.target.value })} /></label>
          <label>Style
            <select value={block.style} onChange={(e) => set({ style: e.target.value })}>
              <option value="primary">Filled</option>
              <option value="outline">Outline</option>
            </select>
          </label>
          <label>Alignment
            <select value={block.align} onChange={(e) => set({ align: e.target.value })}>
              <option value="left">Left</option>
              <option value="center">Centre</option>
              <option value="right">Right</option>
            </select>
          </label>
          <label className="inline"><input type="checkbox" checked={block.sponsored} onChange={(e) => set({ sponsored: e.target.checked })} /> Affiliate link (rel=sponsored)</label>
        </>
      )}
      {block.type === "product" && (
        <>
          <button className="wpa-btn" onClick={() => openProducts((id) => set({ productId: id }))}>{block.productId ? "Change product" : "Choose product"}</button>
          {block.productId > 0 && (
            <Link className="wpa-btn" href={`/admin/products/${block.productId}`} target="_blank">Edit this product&apos;s design ↗</Link>
          )}
          {block.productId > 0 && !products.find((p) => p.id === block.productId) && <p style={{ color: "#c62828" }}>Product #{block.productId} not found.</p>}
          {products.find((p) => p.id === block.productId) && <ProductPreview product={products.find((p) => p.id === block.productId)!} compact />}
        </>
      )}
      {block.type === "embed" && (
        <label>YouTube or Vimeo URL<input type="url" value={block.url} onChange={(e) => set({ url: e.target.value })} /></label>
      )}
      {block.type === "code" && (
        <label>Language<input type="text" value={block.lang} onChange={(e) => set({ lang: e.target.value })} placeholder="e.g. js" /></label>
      )}
      {["paragraph", "quote", "raw"].includes(block.type) && (
        <p style={{ color: "#757575", margin: 0 }}>Use **bold**, *italic* and [links](/monopoly). Select text and use the toolbar to format it.</p>
      )}
    </>
  );
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/&[a-z]+;/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}
