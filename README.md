# Monopoly Game Club

The rebuilt [monopolygameclub.com](https://monopolygameclub.com): board game rules, strategy and history, rebuilt from the old WordPress site.

**Stack:** Next.js 16 (App Router, Cache Components) · Tailwind CSS 4 · Neon Postgres with Drizzle ORM · Better Auth (email and password).

## What's here

- **Public site:** home page, 10 game sections (`/monopoly`, `/chess`, `/catan`, ...) and articles at the same URLs the WordPress site used, plus `/blog`, `/privacy-policy`, `sitemap.xml` and `robots.txt`. Redirects for old WordPress paths are in `next.config.ts`.
- **Admin dashboard at `/admin`:** a WordPress-style back end (original code, no WordPress code or assets). Public sign-up is off.
  - **Dashboard** with At a Glance, Quick Draft, Activity and an **SEO Overview** of every post's score.
  - **Posts and Pages** list tables with status filters, search, sorting and bulk actions (publish, draft, trash, change category, add or remove tags).
  - **Block editor** with paragraph, heading, list, quote, image, gallery, columns, button, affiliate product, video embed, code, separator and custom Markdown blocks. Autosaves every 45 seconds, keeps revisions you can compare and restore, and has a per-post table of contents switch.
  - **Rank Math-style SEO analyzer** (0 to 100) in the editor sidebar. Posts below the minimum score (80 by default, see Settings › SEO) can't be published.
  - **Media Library** with uploads, alt text, crop, rotate and flip. Files up to 4 MB are stored in the database; with Vercel Blob, uploads go up to 100 MB.
  - **Affiliate Products** with image, product link (the image links to it too), price, badge, rating, button text, three layouts and an accent colour, with a live preview. Insert them in a post with the Affiliate Product block (`[product id=N]`).
  - **Comments** moderation, **Categories** and **Tags**, **Menus** and footer **Widgets**, **Redirects** (301/302 with hit counts), **Import** (this site's JSON export or a WordPress WXR file, including Rank Math and Yoast fields) and **Export**.
  - **Users** with the five WordPress roles (Administrator, Editor, Author, Contributor, Subscriber), profiles and password reset (by email with Resend, or a reset link an administrator copies).
- **Content seed:** the starting articles and game guides live in `src/content/` as Markdown and are loaded into the database by `npm run db:seed`. After that, the database is the source of truth.

## Setup

```bash
npm install
cp .env.example .env      # fill in DATABASE_URL, BETTER_AUTH_SECRET, URLs
npm run db:migrate        # create tables
npm run db:seed           # load the game sections and articles
npm run create-admin -- you@example.com "Your Name"   # asks for a password
npm run dev
```

`DATABASE_URL` can be a Neon connection string (uses the Neon serverless driver) or a local Postgres URL for development.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Add missing seed content (`-- --overwrite` resets seeded items) |
| `npx tsx scripts/seed.ts --if-empty` | Seed an empty database, or upgrade seeded articles that were never edited when `CONTENT_VERSION` changes |
| `npm run create-admin -- email "Name"` | Create an editor or reset their password |

## Deploying (Vercel)

1. Import the repo and connect a Neon database (the Vercel Neon integration sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`). Set `BETTER_AUTH_SECRET` (`openssl rand -base64 32`) and `BETTER_AUTH_URL` (the production URL). `NEXT_PUBLIC_SITE_URL` is optional: the sitemap, robots.txt and canonical URLs use it if set, otherwise the project's production custom domain, and never a `*.vercel.app` address (fallback `https://monopolygameclub.com`). Requests to `monopolygameclub.vercel.app` redirect to that domain, except `/admin` and `/api`.
   - Old WordPress sitemap addresses (`/sitemap_index.xml`, `/wp-sitemap.xml`, `/post-sitemap.xml` and the like) redirect to `/sitemap.xml`, which lists only final URLs: anything in Tools › Redirects or the fixed WordPress redirects in `src/lib/legacy-redirects.ts` is left out.
2. Vercel runs `npm run vercel-build`, which applies pending migrations, seeds the content if the database is empty (or refreshes seeded articles nobody has edited when `CONTENT_VERSION` in `scripts/seed.ts` goes up), then runs `next build`. Pages are prerendered from the database, so migrations must run first.
3. Optional environment variables:
   - `RESEND_API_KEY` and `EMAIL_FROM` send "Lost your password?" emails through [Resend](https://resend.com). Without them, an administrator can create a reset link under Users.
   - `BLOB_READ_WRITE_TOKEN` (set automatically when you add a Vercel Blob store to the project) allows media uploads over 4 MB.

## Notes

- Bundled images are in `public/images` and show up in the Media Library alongside uploads.
- Articles are stored as Markdown. Blocks Markdown can't express are saved as shortcodes on their own line: `[gallery]…[/gallery]`, `[columns][column]…[/columns]`, `[button url="…" label="…"]`, `[embed url="…"]` and `[product id=N]`.
- None of the old WordPress PHP was carried over. The backup contained malware in `wp-content/mu-plugins` and fake `index.php` files in several folders.

## Automation API

`/api/automation` is a small JSON API for scheduled jobs: list and read articles, add affiliate products, update an article body, save a new draft, and refresh cached pages. It is off until `AUTOMATION_TOKEN` is set (32+ characters, `openssl rand -hex 32`); callers send `Authorization: Bearer <token>`.

It never publishes, unpublishes, deletes or renames anything. Body updates return the previous body, and a body more than 40% shorter than the current one is refused unless `allowShrink` is sent. The routes are listed at the top of `src/lib/automation/handler.ts`, which is the same file in every site in the network; `src/lib/automation/site.ts` holds what is specific to this site.
