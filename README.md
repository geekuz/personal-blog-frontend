# Personal Blog

A small, fast personal blog built with **React + Vite** while learning React.
Published posts and tags come from the Spring Boot API; styling is Tailwind CSS.

## Tech

- **React 19** + **Vite** — UI and build/dev tooling
- **React Router** — client-side routing (`/`, `/projects`, project case studies, `/about`, `/contact`, `/blog/:slug`, 404)
- **Public newsletter** — email-only signup with explicit confirmation and token-based unsubscribe routes
- **Tailwind CSS v4** + `@tailwindcss/typography` — styling and post body `prose`
- **react-markdown** + **remark-gfm** — render Markdown post bodies
- **rehype-highlight** + **rehype-slug** — syntax-highlighted code and stable heading links

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173; requires the backend on port 8080
```

Other scripts:

```bash
npm run build    # production build into dist/
npm run preview  # serve the production build locally
npm run lint     # eslint
```

## Backend connection

For local development, copy `.env.example` to `.env.local` and configure the Spring Boot API:

```text
VITE_API_BASE_URL=http://localhost:8080/api/v1
```

When `VITE_API_BASE_URL` is absent, the production build uses the same-origin
path `/api/v1`. The account client sends secure session credentials to this API. When the
frontend and API are hosted on different sites, the backend must use a secure
`SameSite=None` session cookie and credential-enabled CORS.

The frontend expects the API contract documented in
[`docs/BACKEND_HANDOFF.md`](docs/BACKEND_HANDOFF.md). Search, tags, pagination,
post detail requests, loading states, retries, and API errors are already wired.

Posts are authored and stored as Markdown source by the backend. The frontend
renders the `content` field using GitHub-flavored Markdown. Programming posts
include syntax highlighting, copyable code blocks, stable heading links, and an
automatic table of contents when at least two section headings are present.

## Project structure

```
src/
  components/
    layout/   Layout, Header, Footer
    blog/     PostCard, PostList, SearchBar, TagFilter
    ui/       ThemeToggle
  pages/      Home, About, PostPage, NotFound
  hooks/      useLocalStorage, useTheme
  api/        Spring Boot API client
  lib/        readingTime and date formatting utilities
  index.css   Tailwind entry + design tokens
```

## Deploy

This is a static single-page app. Production is built into an unprivileged
Nginx container by `Dockerfile`; Nginx serves the assets on port `8080` and
falls back to `index.html` for client-side routes. Caddy terminates HTTPS and
routes `/api/*`, `/feed.xml`, `/sitemap.xml`, and link-preview bots to the
Spring Boot container.

Build and run the frontend container locally:

```bash
docker build -t personal-blog-frontend .
docker run --rm -p 8081:8080 personal-blog-frontend
```

The former Vercel configuration remains in the repository during the migration
rollback window. It can still deploy the SPA if production must be switched
back before the old providers are retired.

**Other static hosts:** import the repo, use build command `npm run build`, and
publish `dist`. Add a SPA rewrite so deep links resolve to `index.html`.

- Netlify: add `public/_redirects` containing `/*  /index.html  200`
- Vercel: `vercel.json` provides the SPA fallback

`vercel.json` also proxies `/feed.xml` and `/sitemap.xml` to the backend and
routes `/blog/:slug` requests from link-preview bots (Telegram, X, LinkedIn,
Slack, …) to the backend's share page, so shared links show a title, summary,
and cover image. Keep the fallback rule last, and update the backend URL there
and the `Sitemap:` line in `public/robots.txt` if either domain changes. These
paths are not proxied by `npm run dev`.

## Project planning

- [Spring Boot backend handoff](docs/BACKEND_HANDOFF.md)
- [Frontend continuation and improvement guide](docs/FRONTEND_CONTINUATION.md)

## License

Personal project — all rights reserved.
