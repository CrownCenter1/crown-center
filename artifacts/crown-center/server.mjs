import { createServer } from "http";
import { createReadStream, existsSync, statSync } from "fs";
import { join, extname, resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST = resolve(__dirname, "dist/public");
const PORT = Number(process.env.PORT) || 3000;

const MIME = {
  ".html":  "text/html; charset=utf-8",
  ".js":    "application/javascript; charset=utf-8",
  ".mjs":   "application/javascript; charset=utf-8",
  ".css":   "text/css; charset=utf-8",
  ".json":  "application/json",
  ".png":   "image/png",
  ".jpg":   "image/jpeg",
  ".jpeg":  "image/jpeg",
  ".webp":  "image/webp",
  ".svg":   "image/svg+xml",
  ".ico":   "image/x-icon",
  ".woff":  "font/woff",
  ".woff2": "font/woff2",
  ".txt":   "text/plain; charset=utf-8",
  ".xml":   "application/xml",
  ".webmanifest": "application/manifest+json",
};

const SPA_EXTENSIONS = new Set([".html", ""]);

function isAssetRequest(urlPath) {
  const ext = extname(urlPath).toLowerCase();
  return ext !== "" && !SPA_EXTENSIONS.has(ext);
}

function serveFile(filePath, res, statusCode = 200) {
  const ext = extname(filePath).toLowerCase();
  const isHtml = SPA_EXTENSIONS.has(ext);
  res.setHeader("X-Robots-Tag", "index, follow");
  res.setHeader("Content-Type", MIME[ext] ?? "application/octet-stream");
  res.setHeader(
    "Cache-Control",
    isHtml ? "no-cache, no-store, must-revalidate" : "public, max-age=31536000, immutable"
  );
  res.statusCode = statusCode;
  createReadStream(filePath).pipe(res);
}

const server = createServer((req, res) => {
  const url = (req.url ?? "/").split("?")[0];
  const filePath = join(DIST, url === "/" ? "index.html" : url);

  const fileExists = existsSync(filePath) && statSync(filePath).isFile();

  if (fileExists) {
    serveFile(filePath, res);
    return;
  }

  if (isAssetRequest(url)) {
    res.setHeader("X-Robots-Tag", "index, follow");
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
    return;
  }

  const indexPath = join(DIST, "index.html");
  if (existsSync(indexPath)) {
    serveFile(indexPath, res);
  } else {
    res.setHeader("X-Robots-Tag", "index, follow");
    res.writeHead(503, { "Content-Type": "text/plain" });
    res.end("App not built");
  }
});

server.listen(PORT, () => {
  console.log(`Crown Center serving on port ${PORT} from ${DIST}`);
});
