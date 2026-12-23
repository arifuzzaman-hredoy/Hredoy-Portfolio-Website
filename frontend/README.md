# Portfolio Frontend

Next.js app that renders the public portfolio and proxies the CMS API to the Go backend.

## Local development

```bash
npm ci
npm run dev
```

Set `PORTFOLIO_BACKEND_URL` to the backend origin when not using `http://localhost:8080`.

## Production deployment (Cloudflare Workers)

The production frontend runs on Cloudflare Workers (free plan) through
[`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare). It serves both
`oxytumzone.com` and `www.oxytumzone.com`; the Go backend remains on Render.

- Worker: `oxytum-portfolio-web` (configured in `wrangler.jsonc`)
- Build-time/static CMS data cache: Workers KV binding `NEXT_INC_CACHE_KV`
- On-demand revalidation tag cache: D1 binding `NEXT_TAG_CACHE_D1`
- Time-based ISR queue: Durable Object `DOQueueHandler`

```bash
npm run build:cloudflare    # Next.js build + OpenNext Worker bundle
npm run preview:cloudflare  # build and preview locally in workerd
npm run deploy:cloudflare   # build, populate KV/D1 cache, and deploy
```

On Windows, run the build/deploy commands from WSL (OpenNext's Windows support is
experimental).

Production secrets/vars:

- `REVALIDATE_TOKEN` is a Worker secret and must match the Render backend value:
  `npx wrangler secret put REVALIDATE_TOKEN`
- `PORTFOLIO_BACKEND_URL=https://hredoy-portfolio-backend.onrender.com` and
  `SITE_URL=https://oxytumzone.com` are non-secret vars in `wrangler.jsonc`.
- The backend `REVALIDATE_URL` points to `https://oxytumzone.com/api/revalidate`.

`npm run build` remains the standard standalone Next.js build for local/Docker use.
