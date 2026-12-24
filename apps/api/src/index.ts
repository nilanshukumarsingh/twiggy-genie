import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import type { FastifyInstance } from "fastify";
import { orderSimulator } from "@twiggy/commerce";
import { buildApp } from "./app.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

let appPromise: Promise<FastifyInstance> | null = null;

async function getApp(): Promise<FastifyInstance> {
  if (!appPromise) {
    appPromise = buildApp().then(async (instance) => {
      await instance.ready();
      return instance;
    });
  }
  return appPromise;
}

/**
 * Default handler export for serverless runtimes (e.g., Vercel Services).
 */
export default async function handler(req: any, res: any) {
  const app = await getApp();
  app.server.emit("request", req, res);
}

/**
 * Standalone HTTP server entrypoint for local dev and persistent Node hosts.
 */
if (!process.env.VERCEL) {
  (async () => {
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
  })().catch((err) => {
    console.error("Failed to start API server:", err);
    process.exit(1);
  });
}
