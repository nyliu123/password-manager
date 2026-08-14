const { app, BrowserWindow, shell } = require("electron");
const fs = require("fs");
const path = require("path");
const { startServer } = require("../server");

let appServer = null;
let appUrl = null;

app.setName("Password Manager");
if (process.platform === "win32") app.setAppUserModelId("com.local.passwordmanager");

function initializeVaultFile() {
  const bundledDataFile = path.join(__dirname, "..", "src", "json", "default-data.json");
  const vaultDirectory = path.join(app.getPath("userData"), "vault");
  const vaultFile = path.join(vaultDirectory, "data.json");

  fs.mkdirSync(vaultDirectory, { recursive: true });
  if (!fs.existsSync(vaultFile)) {
    fs.copyFileSync(bundledDataFile, vaultFile);
  }

  return vaultFile;
}

async function ensureAppServer() {
  if (appServer) return;

  const result = await startServer({
    port: 0,
    staticDir: path.join(__dirname, "..", "src"),
    dataFile: initializeVaultFile()
  });
  appServer = result.server;
  appUrl = result.url;
}

async function createWindow() {
  await ensureAppServer();

  const window = new BrowserWindow({
    width: 1180,
    height: 800,
    minWidth: 760,
    minHeight: 600,
    icon: path.join(__dirname, "..", "src", "assets", "logo.png"),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      void shell.openExternal(url);
    }
    return { action: "deny" };
  });

  await window.loadURL(appUrl);
}

app.whenReady()
  .then(createWindow)
  .catch(error => {
    console.error(error);
    app.quit();
  });

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow().catch(error => console.error(error));
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  if (appServer) appServer.close();
});
