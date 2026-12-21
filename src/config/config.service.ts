import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import { join } from 'path';
import { parse } from 'dotenv';

@Injectable()
export class ConfigService {
  private readonly envConfig: { [key: string]: string };

  constructor() {
    const env = process.env.NODE_ENV || 'development';
    const candidates = [
      join(process.cwd(), `.env.${env}`),
      join(__dirname, '..', '..', `.env.${env}`),
      join(process.cwd(), '.env.development'),
      join(__dirname, '..', '..', '.env.development'),
      join(process.cwd(), '.env'),
      join(__dirname, '..', '..', '.env'),
    ];

    const envFilePath = candidates.find((candidate) => fs.existsSync(candidate));
    if (!envFilePath) {
      console.warn(
        `[ConfigService] No se encontró archivo .env.${env}; usando variables de entorno del sistema.`,
      );
      this.envConfig = {};
      return;
    }

    this.envConfig = parse(fs.readFileSync(envFilePath));
  }

  get(key: string): string {
    // Prefer .env values to avoid collisions with OS env vars (e.g. Windows USERNAME)
    return this.envConfig[key] ?? process.env[key] ?? '';
  }
}
