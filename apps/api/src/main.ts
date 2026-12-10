/**
 * API entry point
 *
 * The first file that runs. It creates the NestJS app, sets the browser rules,
 * then starts listening for requests.
 */

import 'dotenv/config';            // load .env before anything else reads a setting
import 'reflect-metadata';         // required by NestJS for decorators
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);

    // Browser rules. These must be set BEFORE the server starts accepting requests,
    // otherwise a browser call arriving in that moment is refused.
    // origin: only the web app (WEB_ORIGIN from .env) may call this API from a browser.
    // credentials: true lets the browser send the session token with the request.
    app.enableCors({ origin: process.env.WEB_ORIGIN, credentials: true });

    // Only now start listening. PORT comes from .env; 3000 is the default.
    await app.listen(process.env.PORT ?? 3000);
}

bootstrap();