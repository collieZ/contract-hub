import { Module } from '@nestjs/common';
import { HubController } from './hub.controller.js';
import { HubRepository } from './hub.repository.js';
import { HubService } from './hub.service.js';

@Module({
  controllers: [HubController],
  providers: [HubRepository, HubService],
})
export class AppModule {}
