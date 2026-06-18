import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import type { IncomingMessage } from "node:http"
import { defineConfig } from "vite"

const target = "http://127.0.0.1:8000"

// Several API prefixes (/live, /shorts, /dashboard, /profile) are also SPA page
// routes. A full browser navigation (refresh, new tab, target=_blank) sends an
// `Accept: text/html` request which must be served by the SPA, NOT proxied to
// the backend. XHR/fetch (Accept: */*) and WebSocket upgrades still proxy.
const bypass = (req: IncomingMessage): string | undefined =>
  req.headers.accept?.includes("text/html") ? "/index.html" : undefined

const apiProxy = { target, bypass }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/auth": apiProxy,
      "/videos": apiProxy,
      "/channels": apiProxy,
      "/shorts": apiProxy,
      "/media": apiProxy,
      "/health": apiProxy,
      "/profile": apiProxy,
      "/dashboard": apiProxy,
      "/live": {
        target,
        ws: true,
        bypass,
      },
    },
  },
})
