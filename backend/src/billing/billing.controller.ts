import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PremiumGuard } from './premium.guard';
import { BillingService } from './billing.service';

class CheckoutDto {
  @IsString()
  @IsNotEmpty()
  planId: string;

  @IsOptional()
  @IsIn(['monthly', 'yearly'])
  billingCycle?: 'monthly' | 'yearly';
}

@Controller('billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get('plans')
  getPlans() {
    return this.billingService.getPlans();
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  getMyBilling(@Req() req: any) {
    return this.billingService.getUserBilling(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('checkout')
  createCheckout(@Req() req: any, @Body() dto: CheckoutDto) {
    return this.billingService.createCheckoutSession(
      req.user.id,
      req.user.email,
      dto.planId,
      dto.billingCycle || 'monthly',
    );
  }

  @Post('webhook')
  stripeWebhook(
    @Req() req: any,
    @Headers('stripe-signature') signature: string | undefined,
    @Body() event: any,
  ) {
    const rawBody: Buffer | undefined = req.rawBody;
    const verified = this.billingService.verifyStripeSignature(rawBody, signature);
    if (!verified) {
      throw new BadRequestException('Firma criptográfica de Stripe Webhook inválida');
    }
    return this.billingService.handleStripeWebhook(event);
  }

  @UseGuards(JwtAuthGuard)
  @Get('license/verify')
  verifyLicense(@Req() req: any) {
    return this.billingService.verifyLegacyBridgeLicense(
      req.user.id,
      req.user.role,
    );
  }

  // Endpoint protegido estrictamente por PremiumGuard para validación directa de puente LPT
  @UseGuards(JwtAuthGuard, PremiumGuard)
  @Get('lpt/authorize')
  authorizeLptBridge(@Req() req: any) {
    return {
      authorized: true,
      userId: req.user.id,
      ports: ['0x378', '0x278', '0x3BC'],
    };
  }
}
