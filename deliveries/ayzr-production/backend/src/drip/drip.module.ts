import { Module } from '@nestjs/common';
import { DripService } from './drip.service';

@Module({
  providers: [DripService],
  exports: [DripService],
})
export class DripModule {}
