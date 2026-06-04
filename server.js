const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 3000;
const STATIC_DIR = path.join(__dirname, "src");
const DATA_FILE = path.join(STATIC_DIR, "json", "data.json");
const HTML_ROUTES = new Set(["index", "search", "new", "details"]);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function mimeType(filePath) {
  return MIME[path.extname(filePath)] || "application/octet-stream";
}

function serveStatic(res, filePath) {
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  const content = fs.readFileSync(filePath);
  res.writeHead(200, { "Content-Type": mimeType(filePath) });
  res.end(content);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        resolve(null);
      }
    });
    req.on("error", reject);
  });
}

function resolveStaticPath(urlPath) {
  if (urlPath === "/") return path.join(STATIC_DIR, "html", "index.html");

  const cleanPath = urlPath.replace(/^\/+/, "");
  const parsed = path.parse(cleanPath);

  if (parsed.ext === ".html" && HTML_ROUTES.has(parsed.name) && !parsed.dir) {
    return path.join(STATIC_DIR, "html", `${parsed.name}.html`);
  }

  if (!parsed.ext && HTML_ROUTES.has(cleanPath)) {
    return path.join(STATIC_DIR, "html", `${cleanPath}.html`);
  }

  return path.join(STATIC_DIR, cleanPath);
}

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === "POST" && req.url === "/api/accounts") {
    const data = await parseBody(req);
    if (!data || typeof data.total !== "number" || !Array.isArray(data.accounts)) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Invalid payload. Expected { total, accounts }." }));
      return;
    }

    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2) + "\n", "utf-8");

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, total: data.total }));
    return;
  }

  const urlPath = req.url.split("?")[0];
  serveStatic(res, resolveStaticPath(urlPath));
});

server.listen(PORT, () => {
  console.log(`Password Manager running at http://localhost:${PORT}`);
});
