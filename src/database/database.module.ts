import { Module } from '@nestjs/common';
import { databaseProvider } from './database.providers';
import { ConfigService } from 'src/config/config.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from 'src/config/config.module';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const port = Number(config.get('PORT_DB') || config.get('PORT') || 5432);
        return {
          type: 'postgres',
          host: config.get('HOST') || 'localhost',
          port: Number.isFinite(port) && port > 0 ? port : 5432,
          username: config.get('USERNAME') || 'postgres',
          password: String(config.get('PASSWORD') || ''),
          database: config.get('DATABASE') || 'back_nest_angular',
          entities: [__dirname + '/../**/*.entity{.ts,.js}'],
        };
      },
    }),
  ],
  providers: [...databaseProvider, ConfigService],
  exports: [...databaseProvider],
})
export class DatabaseModule {}
