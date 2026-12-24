import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { orderSimulator } from "@twiggy/commerce";
import { buildApp } from "./app.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

async function main() {
  const app = await buildApp();
  const port = Number(process.env.PORT ?? "4000");
  const host = process.env.HOST ?? "0.0.0.0";

  await app.listen({ port, host });
  orderSimulator.start();
  console.log(`Twiggy Genie API & MCP server listening on http://${host}:${port} (MCP: /mcp)`);

  const shutdown = async () => {
    orderSimulator.stop();
    await app.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Failed to start API server:", err);
  process.exit(1);
});
