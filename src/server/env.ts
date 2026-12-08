import { loadEnvConfig } from "@next/env";

export const isProd = process.argv.includes("--prod");
if (isProd) (process.env as Record<string, string>).NODE_ENV = "production";

loadEnvConfig(process.cwd(), !isProd);
