import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { loadServerEnv } from '../../config/env.js';
import { PrismaClient } from '../../generated/prisma/client.js';

const defaultDatabaseUrl = 'postgresql://contract_hub:contract_hub_dev@localhost:15432/contract_hub?schema=public';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    loadServerEnv();
    super({
      adapter: new PrismaPg({
        connectionString: process.env.DATABASE_URL ?? defaultDatabaseUrl,
      }),
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
