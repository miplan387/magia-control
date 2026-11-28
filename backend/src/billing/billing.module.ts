import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BillingService } from './billing.service';
import { BillingController } from './billing.controller';
import { PremiumGuard } from './premium.guard';

@Module({
  imports: [AuthModule],
  controllers: [BillingController],
  providers: [BillingService, PremiumGuard],
  exports: [BillingService, PremiumGuard],
})
export class BillingModule {}
