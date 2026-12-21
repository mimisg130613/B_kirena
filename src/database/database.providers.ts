import { ConfigService } from 'src/config/config.service';
import { DataSource } from 'typeorm';

export const databaseProvider = [
  {
    provide: 'DATABASE_CONNECTION',
    inject: [ConfigService],
    useFactory: (config: ConfigService) => {
      const port = Number(config.get('PORT_DB') || config.get('PORT') || 5432);
      const dataSource = new DataSource({
        type: 'postgres',
        host: config.get('HOST') || 'localhost',
        port: Number.isFinite(port) && port > 0 ? port : 5432,
        username: config.get('USERNAME') || 'postgres',
        password: String(config.get('PASSWORD') || ''),
        database: config.get('DATABASE') || 'back_nest_angular',
        entities: [__dirname + '/../**/*.entity{.ts,.js}'],
      });

      return dataSource.initialize();
    },
  },
];
