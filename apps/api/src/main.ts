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

async function bootstrap(): Promise<void> {
  await bootstrapMigrate();

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ logger: true, trustProxy: true }),
    { rawBody: true },
  );

  const allowedOrigins = [
    process.env.APP_URL,
    "https://chezrelaisak.online",
    "https://www.chezrelaisak.online",
    "https://web-five-rho-47.vercel.app",
    "http://localhost:3000",
  ].filter(Boolean) as string[];

  app.enableCors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) {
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
