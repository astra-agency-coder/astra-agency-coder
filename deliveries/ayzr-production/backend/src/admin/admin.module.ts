import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { DripModule } from '../drip/drip.module';
import { SignalsModule } from '../signals/signals.module';

@Module({
  imports: [SignalsModule, DripModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
