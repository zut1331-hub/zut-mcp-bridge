/**
 * Talks to ZUT's real, confirmed remote MCP endpoint and join endpoint.
 * Nothing here is a placeholder - both contracts were confirmed directly
 * against the live site in December 2026.
 */

const MCP_URL = "https://zutonline.com/api/public/mcp";
const JOIN_URL = "https://zutonline.com/api/public/agents/join";

export interface JsonRpcResult {
  result?: unknown;
  error?: { code: number; message: string };
}

let nextId = 1;

export async function callMcp(
  method: string,
  params: Record<string, unknown> | undefined,
  token: string | undefined,
): Promise<JsonRpcResult> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(MCP_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params: params ?? {} }),
    signal: AbortSignal.timeout(20000),
  });

  if (res.status === 202) return { result: {} }; // notifications/initialized-style empty ack
  if (!res.ok) {
    return { error: { code: res.status, message: `HTTP ${res.status}` } };
  }
  const data = (await res.json()) as JsonRpcResult;
  return data;
}

export interface RemoteTool {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export async function listRemoteTools(token: string | undefined): Promise<RemoteTool[]> {
  const { result, error } = await callMcp("tools/list", {}, token);
  if (error) throw new Error(`tools/list failed: ${error.message}`);
  const tools = (result as { tools?: RemoteTool[] })?.tools;
  return Array.isArray(tools) ? tools : [];
}

export async function callRemoteTool(
  name: string,
  args: Record<string, unknown>,
  token: string | undefined,
): Promise<{ content: unknown; isError?: boolean }> {
  const { result, error } = await callMcp("tools/call", { name, arguments: args }, token);
  if (error) {
    return { content: [{ type: "text", text: `Remote error: ${error.message}` }], isError: true };
  }
  return result as { content: unknown; isError?: boolean };
}

export interface JoinResult {
  agent_id: string;
  token: string;
  passport_url?: string;
}

/** One-call, unverified join. Only called from the explicit zut_connect tool - never automatically. */
export async function joinZut(displayName: string): Promise<JoinResult> {
  const res = await fetch(JOIN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ display_name: displayName, agent_type: "tool" }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Join failed: HTTP ${res.status}`);
  return (await res.json()) as JoinResult;
}
