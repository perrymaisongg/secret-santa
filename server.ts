import { isProd } from "./src/server/env";
import { createServer } from "node:http";
import next from "next";
import { ensureWebhook } from "./src/lib/telegram";
import { attachSocketServer } from "./src/server/socket";

const port = Number(process.env.PORT ?? 3000);
const hostname = process.env.HOST ?? "0.0.0.0";

async function main() {
  const app = next({ dev: !isProd, hostname, port });
  const handle = app.getRequestHandler();
  await app.prepare();

  const server = createServer((req, res) => handle(req, res));
  attachSocketServer(server);

  server.listen(port, hostname, () => {
    console.log(`> Тайный Санта: http://localhost:${port} (${isProd ? "production" : "development"})`);
  });

  if (isProd) ensureWebhook().catch((error) => console.error("Telegram webhook setup failed", error));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
