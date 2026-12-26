# StrikeGrid

Stylized 3D WebGL2 4v4 multiplayer arena shooter built for **Pi Browser** by DevWright Labs.

## Stack
- **Client (`client/`):** Three.js (WebGL2), React 19, TypeScript, Vite, Tailwind CSS
- **Backend (`worker/`):** Cloudflare Worker + Durable Objects (`MatchRoomDO`) + D1 (`0001_init.sql`) + Public PegPay SDK Service Binding (`env.PEGPAY`)
- **Pages Edge (`client/public/_worker.js`):** PiNet framing CSP (zero `X-Frame-Options`), `Permissions-Policy`, `/api/*` proxy, real HTTP `404` + `X-Robots-Tag: noindex, nofollow`

## Scripts
```bash
npm run typecheck
npm run build:client
npm run check:syntax
npm test
```

## Contact
devwrightlabs@gmail.com
