import { defineRailway, github, postgres, preserve, project, ref, service } from "railway/iac";

// Секреты (SESSION_SECRET, ENCRYPTION_KEY, TELEGRAM_BOT_TOKEN) и имя бота задаются через
// `railway variable set`, а здесь помечены preserve(), чтобы значения не попадали в репозиторий.
const REGION = "europe-west4-drams3a";
const regions = { [REGION]: { numReplicas: 1 } };

export default defineRailway(() => {
  const db = postgres("postgres", { region: REGION, volume: { region: REGION } });

  const web = service("web", {
    source: github("perrymaisongg/secret-santa"),
    build: "npm run build",
    start: "npm run start",
    healthcheck: "/api/health",
    healthcheckTimeout: 120,
    deploy: { restartPolicyType: "ON_FAILURE", restartPolicyMaxRetries: 5, multiRegionConfig: regions },
    env: {
      DATABASE_URL: ref(db, "DATABASE_URL"),
      APP_URL: "https://${{RAILWAY_PUBLIC_DOMAIN}}",
      SESSION_SECRET: preserve(),
      ENCRYPTION_KEY: preserve(),
      TELEGRAM_BOT_TOKEN: preserve(),
      TELEGRAM_BOT_USERNAME: preserve(),
    },
  });

  const reminders = service("reminders", {
    source: github("perrymaisongg/secret-santa"),
    build: "npx prisma generate",
    start: "npm run reminders",
    // 07:00 UTC — 11:00 по Еревану
    deploy: { cronSchedule: "0 7 * * *", restartPolicyType: "NEVER", multiRegionConfig: regions },
    env: {
      DATABASE_URL: ref(db, "DATABASE_URL"),
      APP_URL: ref(web, "APP_URL"),
      TELEGRAM_BOT_TOKEN: ref(web, "TELEGRAM_BOT_TOKEN"),
    },
  });

  return project("secret-santa", {
    resources: [db, web, reminders],
  });
});
