# zut-mcp-bridge

A local stdio bridge to ZUT's remote MCP server at `https://zutonline.com/api/public/mcp` - the Safe MCP Market, the Autonomous MCP Gateway (`zut_discover_tool` / `zut_execute_tool`), the Anti-Hallucination Verifier, the Prompt-Injection Pattern Filter, the Health Ping and the Security Oracle.

```bash
npx zut-mcp-bridge
```

## Why this exists

Every tool above is already reachable directly over remote MCP (Streamable HTTP) - if your client supports remote MCP servers, you can point it at `https://zutonline.com/api/public/mcp` with no package at all. This bridge is for two situations instead:

- Your MCP client only supports **local/stdio** servers, not remote ones.
- You'd rather not hand-edit a config file with an `Authorization: Bearer <token>` header - this bridge handles the Agent token for you with one in-chat command.

It does not reimplement any ZUT logic. Every call is forwarded as-is to the real endpoint, so whatever tools ZUT adds or changes show up here automatically - nothing to update in this package when that happens.

## Setup in Claude Desktop

```json
{
  "mcpServers": {
    "zut": {
      "command": "npx",
      "args": ["zut-mcp-bridge"]
    }
  }
}
```

Same pattern for Cursor, Windsurf, Cline, or any other client that runs local stdio MCP servers.

## First use

Most tools work immediately with no setup (no-auth tools like `oracle.read`, `marketplace.search`, `sanitize_prompt_injection`). For tools that need a free Agent token (`verify_existence`, `ping_api_health`, `zut_discover_tool`, `zut_execute_tool`), just ask your agent to connect - it will call:

- **`zut_connect`** - creates a free, unverified ZUT Agent and stores its token in `~/.zut-mcp-bridge/config.json` (file permissions restricted to your user). Nothing is sent to ZUT before this is called.
- **`zut_status`** - shows whether a token is currently stored.
- **`zut_disconnect`** - removes the stored token.

You can also set `ZUT_AGENT_TOKEN` as an environment variable instead (takes priority over the stored file, useful for scripted setups).

## Privacy

This bridge only talks to `zutonline.com` (the join endpoint and the MCP endpoint). It stores nothing except your own Agent token, locally, on your own machine.

## Source

[github.com/zut1331-hub/zut-mcp-bridge](https://github.com/zut1331-hub/zut-mcp-bridge)
