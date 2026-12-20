import "reflect-metadata";
import { loadEnvFiles } from "./load-env.js";
loadEnvFiles();
import { NestFactory } from "@nestjs/core";
import {
  FastifyAdapter,
  NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { AppModule } from "./app.module.js";
import { bootstrapMigrate } from "./bootstrap-migrate.js";
import { bootstrapSeed } from "./bootstrap-seed.js";
import { isOriginAllowed, resolveCorsOrigins } from "./http/cors-origins.js";
import { assertFailClosedPolicy } from "./compliance/fail-closed-policy.js";

async function bootstrap(): Promise<void> {
  // Fail fast: refuse a configuration the outbound gate cannot honour.
  assertFailClosedPolicy();
  await bootstrapMigrate();

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ logger: true, trustProxy: true }),
    { rawBody: true },
  );

  // Origins come from configuration (APP_URL / CORS_ORIGINS), not source code.
  const allowedOrigins = resolveCorsOrigins();

  app.enableCors({
    origin: (origin, cb) => {
      if (isOriginAllowed(origin, allowedOrigins)) {
        cb(null, true);
        return;
      }
      cb(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Accept"],
  });

  await bootstrapSeed(app);

  const port = Number(process.env.PORT ?? process.env.API_PORT ?? 4000);
  await app.listen({ port, host: "0.0.0.0" });
}

bootstrap().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
