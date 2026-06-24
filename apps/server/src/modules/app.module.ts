import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module.js';
import { HubController } from './hub.controller.js';
import { HubRepository } from './hub.repository.js';
import { HubService } from './hub.service.js';

@Module({
  imports: [DatabaseModule],
  controllers: [HubController],
  providers: [HubRepository, HubService],
})
export class AppModule {}
