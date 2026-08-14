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

function resolveStaticPath(urlPath, staticDir = STATIC_DIR) {
  if (urlPath === "/") return path.join(staticDir, "html", "index.html");

  const cleanPath = urlPath.replace(/^\/+/, "");
  const parsed = path.parse(cleanPath);

  if (parsed.ext === ".html" && HTML_ROUTES.has(parsed.name) && !parsed.dir) {
    return path.join(staticDir, "html", `${parsed.name}.html`);
  }

  if (!parsed.ext && HTML_ROUTES.has(cleanPath)) {
    return path.join(staticDir, "html", `${cleanPath}.html`);
  }

  return path.join(staticDir, cleanPath);
}

function createPasswordManagerServer({ staticDir = STATIC_DIR, dataFile = DATA_FILE } = {}) {
  return http.createServer(async (req, res) => {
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

      fs.writeFileSync(dataFile, JSON.stringify(data, null, 2) + "\n", "utf-8");

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, total: data.total }));
      return;
    }

    const urlPath = req.url.split("?")[0];
    if (urlPath === "/json/data.json") {
      serveStatic(res, dataFile);
      return;
    }
    serveStatic(res, resolveStaticPath(urlPath, staticDir));
  });
}

function startServer({ port = PORT, host = "127.0.0.1", staticDir = STATIC_DIR, dataFile = DATA_FILE } = {}) {
  const server = createPasswordManagerServer({ staticDir, dataFile });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.removeListener("error", reject);
      const address = server.address();
      resolve({ server, url: `http://${host}:${address.port}` });
    });
  });
}

if (require.main === module) {
  startServer()
    .then(({ url }) => console.log(`Password Manager running at ${url}`))
    .catch(error => {
      console.error(error);
      process.exitCode = 1;
    });
}

module.exports = { createPasswordManagerServer, startServer };
