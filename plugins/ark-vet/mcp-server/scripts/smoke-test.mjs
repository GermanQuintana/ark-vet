import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const expectedWrites = [
  "ark_crear_articulos_desde_documento",
  "ark_crear_compra",
  "ark_crear_compra_desde_documento",
  "ark_crear_pedido",
  "ark_emitir_pedido",
  "ark_enviar_recordatorios_email",
];

const childEnv = Object.fromEntries(
  Object.entries(process.env).filter((entry) => entry[1] !== undefined),
);
Object.assign(childEnv, {
  ARK_BASE_URL: "https://example.invalid/ark/rest",
  ARK_TENANT: "smoke-test",
  ARK_USERNAME: "smoke-test",
  ARK_PASSWORD: "smoke-test",
});

const enabled = process.env.ARK_SMOKE_CATALOG_WRITES === "true";
Object.assign(childEnv, { ARK_CONFIG_FILE: "", ARK_ENABLE_CATALOG_WRITES: enabled ? "true" : "false", ARK_CATALOG_ALLOWED_TENANTS: enabled ? "smoke-test" : "" });
if (enabled) expectedWrites.push("ark_actualizar_articulo","ark_actualizar_articulos_masivo","ark_actualizar_tarifas","ark_crear_articulo");
const deletion = enabled && process.env.ARK_SMOKE_ARTICLE_DELETE === "true";
Object.assign(childEnv,{ARK_ENABLE_ARTICLE_DELETE:process.env.ARK_SMOKE_ARTICLE_DELETE === "true"?"true":"false",ARK_ARTICLE_DELETE_ALLOWED_TENANTS:process.env.ARK_SMOKE_DELETE_WRONG_TENANT === "true"?"other-tenant":"smoke-test"});
const deleteExpected=deletion && process.env.ARK_SMOKE_DELETE_WRONG_TENANT !== "true";
if(deleteExpected)expectedWrites.push("ark_eliminar_articulo");
expectedWrites.sort();
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [process.env.ARK_SMOKE_SERVER ?? "./dist/index.js"],
  cwd: process.cwd(),
  env: childEnv,
});
const client = new Client({ name: "mcp-ark-smoke-test", version: "1.0.0" });

try {
  await client.connect(transport);
  const { tools } = await client.listTools();
  assert.equal(tools.length, deleteExpected ? 49 : enabled ? 48 : 43, "Número de herramientas según permisos de catálogo");
  assert.ok(tools.some(t => t.name === "ark_ficha_articulo"));
  assert.equal(tools.some(t => t.name === "ark_actualizar_articulo"), enabled);
  assert.equal(tools.some(t=>t.name==="ark_eliminar_articulo"),deleteExpected);
  assert.ok(tools.every((tool) => tool.annotations), "Todas deben tener anotaciones MCP");

  const writes = tools
    .filter((tool) => tool.annotations?.readOnlyHint === false)
    .map((tool) => tool.name)
    .sort();
  assert.deepEqual(writes, expectedWrites);
  console.log(JSON.stringify({ total: tools.length, writes, allAnnotated: true }, null, 2));
} finally {
  await client.close();
}
