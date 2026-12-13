# 1Oak Portal v2

The next version of the 1Oak portal: one record behind every loan, every partner and every borrower, with four views (1Oak team, Partners, Clients and Affiliates).

**This is a demo build.** It runs entirely in the browser on fictional example data. It has no backend, stores nothing, and resets on reload. It is separate from the live portal and does not connect to it.

- What's in it: [CHANGELOG.md](CHANGELOG.md)
- Demo link: published to GitHub Pages on every push to `main` (see the repo's About section for the URL)

## Run it locally

Requires Node 22 or later.

```bash
npm install
npm run dev      # http://localhost:5181
npm run build    # type-checks, then builds to dist/
```

## Where it's served from

The app is a static single-page site, so any static host can serve `dist/`. The build reads one setting, `BASE_PATH`, the path the site lives under:

| Where | BASE_PATH |
| --- | --- |
| GitHub Pages demo (`https://1oak-edt.github.io/1oak-portal-v2/`) | `/1oak-portal-v2/` (set in `.github/workflows/deploy.yml`) |
| Its own domain, such as `portal.1oaklending.com` | `/` (the default) |

## Moving this to portal.1oaklending.com

When v2 becomes the live portal:

1. **Connect real data.** Replace the in-memory example store (`src/store.tsx`, `src/data/seed.ts`, and the API shim in `src/orig/api.ts`) with the production backend and real authentication. File uploads also need real, secure storage; the demo only lists file names.
2. **Pick the host.**
   - *GitHub Pages:* add a `public/CNAME` file containing `portal.1oaklending.com`, change `BASE_PATH` in the workflow to `/`, set the custom domain under Settings → Pages, and point a DNS CNAME record for `portal` at `1oak-edt.github.io`.
   - *Firebase Hosting (where the current portal runs):* build with the default `BASE_PATH` and deploy `dist/` to the existing Firebase project, replacing the current site.
3. **Remove the demo markings:** the "Demo data" badges, the demo sign-in screen, and the `-demo` suffix on the version in `package.json`.
4. **Consider making the repository private** before it holds production code or configuration.

Until then the live portal stays where it is, untouched.
