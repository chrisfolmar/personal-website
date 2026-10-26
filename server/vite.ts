import express, { type Express, type Request, type Response, type NextFunction } from "express";
import fs from "fs";
import path from "path";
import { pathToFileURL } from "node:url";
import { createServer as createViteServer, createLogger } from "vite";
import { type Server } from "http";
import viteConfig from "../vite.config";
import { nanoid } from "nanoid";
import { resolvePageMetadata, resolvePageRoute } from "../client/src/lib/metadata/routes";
import { renderSsrHead } from "../client/src/lib/metadata/renderHead";

const SSR_HEAD_PLACEHOLDER = "<!--ssr-head-->";
const SSR_BODY_PLACEHOLDER = "<!--ssr-body-->";
type PageRenderer = (url: string) => string;

export function injectSsrBody(template: string, body: string): string {
  if (!template.includes(SSR_BODY_PLACEHOLDER)) {
    throw new Error("HTML template is missing the SSR body placeholder");
  }
  // A replacement callback preserves literal $ sequences in article text.
  return template.replace(SSR_BODY_PLACEHOLDER, () => body);
}

export function injectSsrHead(template: string, url: string, nonce?: string): string {
  const pathname = url.split("?")[0].split("#")[0] || "/";
  const metadata = resolvePageMetadata(pathname);
  const head = renderSsrHead(metadata, nonce);
  return template.includes(SSR_HEAD_PLACEHOLDER)
    ? template.replace(SSR_HEAD_PLACEHOLDER, head)
    : template.replace("</head>", `    ${head}\n  </head>`);
}

const viteLogger = createLogger();

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

export async function setupVite(app: Express, server: Server) {
  // `allowedHosts: true` is the documented way to disable host-header
  // checking in Vite's dev middleware mode (we run behind Replit's proxy,
  // so the host header is not predictable). The published TypeScript
  // signature from this Vite version refuses the literal `true`, hence
  // the cast. Revisit when Vite's types accept `boolean` directly.
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  } as const;

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      },
    },
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(import.meta.dirname, "..", "client", "index.html");

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(`src="/src/main.tsx"`, `src="/src/main.tsx?v=${nanoid()}"`);
      template = injectSsrHead(template, url, res.locals.cspNonce);
      const transformed = await vite.transformIndexHtml(url, template);
      const { render } = await vite.ssrLoadModule("/src/entry-server.tsx");
      const page = injectSsrBody(transformed, render(url));
      res.status(resolvePageRoute(url).status).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(
  app: Express,
  distPath = path.resolve(import.meta.dirname, "public"),
  renderPage?: PageRenderer,
) {
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  // All HTML responses must flow through the catch-all for route-specific
  // metadata and the same public content that React hydrates in the browser.
  app.use(express.static(distPath, { index: false }));

  const indexPath = path.resolve(distPath, "index.html");
  let cachedTemplate: string | null = null;
  const getTemplate = () => {
    if (cachedTemplate === null) {
      cachedTemplate = fs.readFileSync(indexPath, "utf-8");
    }
    return cachedTemplate;
  };

  // Load once, inside the request error boundary, so a missing/broken server
  // bundle produces an explicit error rather than an unhandled rejection.
  let renderer: Promise<PageRenderer> | undefined;
  const getRenderer = () =>
    (renderer ??= renderPage
      ? Promise.resolve(renderPage)
      : import(pathToFileURL(path.resolve(import.meta.dirname, "ssr/entry-server.js")).href).then(
          (module) => module.render as PageRenderer,
        ));

  app.use("*", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const template = getTemplate();
      const url = req.originalUrl || req.url;
      const render = await getRenderer();
      const html = injectSsrBody(injectSsrHead(template, url, res.locals.cspNonce), render(url));
      res.status(resolvePageRoute(url).status).set({ "Content-Type": "text/html" }).end(html);
    } catch (err) {
      next(err);
    }
  });
}
