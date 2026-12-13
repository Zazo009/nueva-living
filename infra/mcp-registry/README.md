# Official MCP Registry listing

`server.json` lists https://nuevaliving.com/mcp in the official MCP Registry
(registry.modelcontextprotocol.io) as `com.nuevaliving/developments`. The remote is
Streamable HTTP, stateless JSON (netlify/functions/nueva-mcp.js).

The namespace `com.nuevaliving` is proved by HTTP: `scripts/build_dist.mjs` copies
`mcp-registry-auth` (an Ed25519 public key, not a secret) to `/.well-known/mcp-registry-auth`,
and the audit fails if it is missing or malformed. The private key is **not** in the repo; it
lives on the owner's Mac at `~/.config/nueva-mcp-registry/key.pem` (mode 600).

Publishing a new version (bump `version` here first; the registry refuses a version it has):

```
brew install mcp-publisher
cd infra/mcp-registry
MCP_PRIVATE_KEY="$(openssl pkey -in ~/.config/nueva-mcp-registry/key.pem -noout -text | sed -n '/priv:/,/pub:/p' | sed '1d;$d' | tr -d ' :\n')" \
  mcp-publisher login http --domain nuevaliving.com
mcp-publisher publish
```

Rotating the key: add the new record as a second line of `mcp-registry-auth`, deploy, log in
with the new key, then remove the old line.
