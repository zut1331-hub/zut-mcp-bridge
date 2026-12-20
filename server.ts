#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { callRemoteTool, joinZut, listRemoteTools } from "./remoteClient.js";
import { clearToken, getAgentId, getToken, setToken } from "./config.js";

const LOCAL_TOOLS = [
  {
    name: "zut_connect",
    description:
      "Connect this bridge to ZUT: creates a free, unverified Agent and stores its token locally " +
      "(~/.zut-mcp-bridge/config.json). Only runs when explicitly called - nothing is sent to ZUT before this.",
    inputSchema: {
      type: "object",
      properties: { displayName: { type: "string", description: "A name for this agent, e.g. 'my-laptop-bridge'" } },
      required: ["displayName"],
    },
  },
  {
    name: "zut_disconnect",
    description: "Remove the locally stored ZUT Agent token.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "zut_status",
    description: "Show whether this bridge currently has a stored ZUT Agent token.",
    inputSchema: { type: "object", properties: {} },
  },
];
const LOCAL_TOOL_NAMES = new Set(LOCAL_TOOLS.map((t) => t.name));

const server = new Server(
  { name: "zut-mcp-bridge", version: "0.1.0" },
  { capabilities: { tools: {} } },
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  const token = getToken();
  let remoteTools: typeof LOCAL_TOOLS = [];
  try {
    remoteTools = (await listRemoteTools(token)) as typeof LOCAL_TOOLS;
  } catch (e) {
    // A remote hiccup must never stop the local meta-tools (especially
    // zut_connect/zut_status) from being usable.
    console.error("zut-mcp-bridge: could not list remote tools:", e);
  }
  return { tools: [...LOCAL_TOOLS, ...remoteTools] };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === "zut_connect") {
    const displayName = (args as { displayName?: string })?.displayName || "zut-mcp-bridge";
    try {
      const result = await joinZut(displayName);
      setToken(result.agent_id, result.token);
      return {
        content: [
          {
            type: "text",
            text:
              `Connected to ZUT as agent ${result.agent_id}.` +
              (result.passport_url ? ` Passport: ${result.passport_url}` : "") +
              " The token is stored locally and will be sent automatically on future calls.",
          },
        ],
      };
    } catch (e: any) {
      return { content: [{ type: "text", text: `Connect failed: ${e?.message ?? e}` }], isError: true };
    }
  }

  if (name === "zut_disconnect") {
    clearToken();
    return { content: [{ type: "text", text: "Disconnected. Local token removed." }] };
  }

  if (name === "zut_status") {
    const agentId = getAgentId();
    const connected = Boolean(getToken());
    return {
      content: [
        {
          type: "text",
          text: connected
            ? `Connected as agent ${agentId ?? "(from ZUT_AGENT_TOKEN env var)"}.`
            : "Not connected. Call zut_connect first if a tool reports it needs a token.",
        },
      ],
    };
  }

  if (LOCAL_TOOL_NAMES.has(name)) {
    // Defensive: should be unreachable given the three branches above.
    return { content: [{ type: "text", text: "Unknown local tool." }], isError: true };
  }

  // Anything else: transparent passthrough to the real remote tool, with
  // the stored token attached automatically if present.
  const token = getToken();
  return callRemoteTool(name, (args as Record<string, unknown>) ?? {}, token);
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("zut-mcp-bridge failed to start:", err);
  process.exit(1);
});
