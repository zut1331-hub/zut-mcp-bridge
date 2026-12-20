import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const CONFIG_DIR = path.join(os.homedir(), ".zut-mcp-bridge");
const CONFIG_FILE = path.join(CONFIG_DIR, "config.json");

interface LocalConfig {
  agentId?: string;
  token?: string;
}

function ensureDir(): void {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  }
}

function readConfig(): LocalConfig {
  ensureDir();
  if (!fs.existsSync(CONFIG_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  } catch {
    return {};
  }
}

function writeConfig(cfg: LocalConfig): void {
  ensureDir();
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), { mode: 0o600 });
}

/** Env var takes priority, for scripted/CI setups - never written back to disk. */
export function getToken(): string | undefined {
  return process.env.ZUT_AGENT_TOKEN || readConfig().token;
}

export function setToken(agentId: string, token: string): void {
  writeConfig({ agentId, token });
}

export function clearToken(): void {
  writeConfig({});
}

export function getAgentId(): string | undefined {
  return readConfig().agentId;
}
