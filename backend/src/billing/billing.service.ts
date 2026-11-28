import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

const DEFAULT_PLANS = [
  {
    name: 'Explorador Free',
    price: 0,
    features: {
      tier: 'free',
      billingPeriod: 'forever',
      tagline: 'IDE gratuito para comenzar a programar microcontroladores',
      items: [
        'IDE Desarrollo de Proyectos (Bloques, Esquemáticos, Simulador base)',
        'Conexión USB Web Serial y Bluetooth BLE',
        '1.ª lección gratis de cada curso didáctico',
        '10 consultas diarias con MagIA Tutor',
        'Buscador geolocalizado de materiales y servicios 3D',
      ],
    },
  },
  {
    name: 'Academia Pro',
    price: 9.99,
    features: {
      tier: 'student_pro',
      billingPeriod: 'monthly',
      annualPrice: 89,
      tagline: 'Para estudiantes y familias: domina electrónica, robótica y 3D',
      popular: true,
      items: [
        'Acceso ilimitado a todos los Cursos Didácticos estilo Duolingo',
        'Encuesta adaptativa, rachas, XP y certificados verificables',
        'MagIA Modo Tutor 24/7 ilimitado',
        'Proyectos privados en la nube',
        'Reportes semanales de progreso para padres',
      ],
    },
  },
  {
    name: 'Plan Familiar',
    price: 16.99,
    features: {
      tier: 'family',
      billingPeriod: 'monthly',
      annualPrice: 149,
      tagline: 'Hasta 4 perfiles de estudiantes bajo un mismo techo',
      items: [
        'Todo lo de Academia Pro para hasta 4 estudiantes',
        'Panel de Padres con progreso y metas semanales',
        'Portafolio descargable para ferias de ciencias',
        'Soporte prioritario',
      ],
    },
  },
  {
    name: 'Ingeniero / Maker Pro',
    price: 14.99,
    features: {
      tier: 'maker_pro',
      billingPeriod: 'monthly',
      annualPrice: 139,
      tagline: 'Desbloquea herramientas especializadas y MagIA Modo Agente',
      items: [
        'Todo lo de Academia Pro + rutas de Electromedicina y Automatización',
        'Asistente MagIA Modo Agente ilimitado (generación y depuración)',
        'Puente Hardware Legado LPT (Extensión Chrome + App Host Windows/Linux)',
        'Exportación profesional BOM, SVG/PNG alta resolución y guías KiCad',
        'Proyectos privados ilimitados',
      ],
    },
  },
  {
    name: 'Colegio Plan Aula',
    price: 590,
    features: {
      tier: 'school_classroom',
      billingPeriod: 'yearly',
      seats: 40,
      tagline: 'Licencia anual B2B hasta 40 alumnos + 2 docentes',
      items: [
        '40 licencias estudiantiles anuales + 2 cuentas Docentes',
        'Apartado Docentes: guías por grado y rúbricas de evaluación',
        'Corre en cualquier navegador sin instalar software',
        'Cero desgaste de hardware físico gracias a simuladores integrados',
      ],
    },
  },
  {
    name: 'Colegio Plan Institucional',
    price: 1990,
    features: {
      tier: 'school_institution',
      billingPeriod: 'yearly',
      seats: 250,
      tagline: 'Licencia anual integral hasta 250 alumnos + 10 docentes',
      items: [
        '250 licencias estudiantiles anuales + 10 docentes',
        'Certificados con logotipo del colegio',
        'Capacitación docente inicial + soporte prioritario',
        'Panel de seguimiento para Dirección y Padres',
      ],
    },
  },
];

@Injectable()
export class BillingService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    try {
      await this.ensureDefaultPlans();
    } catch {
      // Permite levantar incluso antes de prisma db push
    }
  }

  async ensureDefaultPlans() {
    for (const plan of DEFAULT_PLANS) {
      await this.prisma.plan.upsert({
        where: { name: plan.name },
        update: {},
        create: {
          name: plan.name,
          price: plan.price,
          features: plan.features,
        },
      });
    }
  }

  async getPlans() {
    const existing = await this.prisma.plan.findMany({
      orderBy: { price: 'asc' },
    });
    if (existing.length === 0) {
      await this.ensureDefaultPlans();
      return this.prisma.plan.findMany({ orderBy: { price: 'asc' } });
    }
    return existing;
  }

  async getUserBilling(userId: string) {
    const [subscription, payments] = await Promise.all([
      this.prisma.subscription.findFirst({
        where: { userId, status: 'active' },
        include: { plan: true },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.payment.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    const isPremium = Boolean(subscription && subscription.plan.price > 0);
    return {
      isPremium,
      planName: subscription?.plan?.name || 'Explorador Free',
      subscription,
      payments,
    };
  }

  async createCheckoutSession(
    userId: string,
    userEmail: string,
    planId: string,
    billingCycle: 'monthly' | 'yearly' = 'monthly',
  ) {
    const plan = await this.prisma.plan.findUnique({ where: { id: planId } });
    if (!plan) {
      throw new NotFoundException('Plan no encontrado');
    }

    const features: any = plan.features || {};
    const finalPrice =
      billingCycle === 'yearly' && features.annualPrice
        ? Number(features.annualPrice)
        : plan.price;

    const stripeKey = this.configService.get<string>('STRIPE_SECRET_KEY');
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') || 'http://localhost:5173';

    // Si hay clave real de Stripe y stripePriceId, crear sesión real de Stripe Checkout
    if (
      stripeKey &&
      stripeKey.startsWith('sk_') &&
      !stripeKey.includes('your_') &&
      plan.stripePriceId
    ) {
      const form = new URLSearchParams();
      form.append('mode', 'subscription');
      form.append('customer_email', userEmail);
      form.append('line_items[0][price]', plan.stripePriceId);
      form.append('line_items[0][quantity]', '1');
      form.append('success_url', `${frontendUrl}/pricing?status=success`);
      form.append('cancel_url', `${frontendUrl}/pricing?status=cancelled`);
      form.append('metadata[userId]', userId);
      form.append('metadata[planId]', plan.id);

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });

      if (stripeRes.ok) {
        const session: any = await stripeRes.json();
        return {
          mode: 'stripe',
          checkoutUrl: session.url,
          sessionId: session.id,
        };
      }
    }

    // Modo Sandbox Local: activa la suscripción y registra el pago en PostgreSQL para pruebas inmediatas
    await this.prisma.subscription.updateMany({
      where: { userId, status: 'active' },
      data: { status: 'replaced' },
    });

    const periodEnd = new Date();
    periodEnd.setDate(periodEnd.getDate() + (billingCycle === 'yearly' ? 365 : 30));

    const subscription = await this.prisma.subscription.create({
      data: {
        userId,
        planId: plan.id,
        stripeSubscriptionId: `sub_sandbox_${Date.now()}`,
        status: 'active',
        currentPeriodEnd: periodEnd,
      },
      include: { plan: true },
    });

    if (finalPrice > 0) {
      await this.prisma.payment.create({
        data: {
          userId,
          amount: finalPrice,
          currency: 'USD',
          stripePaymentIntentId: `pi_sandbox_${Date.now()}`,
          status: 'completed',
        },
      });
    }

    return {
      mode: 'sandbox',
      message: `Plan "${plan.name}" activado en modo pruebas local.`,
      subscription,
    };
  }

  verifyStripeSignature(
    rawBody: Buffer | undefined,
    signatureHeader: string | undefined,
  ): boolean {
    const secret = this.configService.get<string>('STRIPE_WEBHOOK_SECRET');
    // En desarrollo sin secreto real configurado, permite pruebas sandbox locales
    if (!secret || secret.includes('your_') || secret.length < 16) {
      return true;
    }
    if (!rawBody || !signatureHeader) {
      return false;
    }

    const parts = Object.fromEntries(
      signatureHeader.split(',').map((kv) => {
        const [k, v] = kv.split('=');
        return [k?.trim(), v?.trim()];
      }),
    );
    const timestamp = parts['t'];
    const expectedSig = parts['v1'];
    if (!timestamp || !expectedSig) {
      return false;
    }

    // Protección anti-replay (ventana de 5 minutos)
    const ageSec = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
    if (!Number.isFinite(ageSec) || ageSec > 300) {
      return false;
    }

    const payload = `${timestamp}.${rawBody.toString('utf8')}`;
    const computed = createHmac('sha256', secret).update(payload, 'utf8').digest('hex');

    const a = Buffer.from(computed, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }

  async handleStripeWebhook(event: any) {
    const type = event?.type;
    const obj = event?.data?.object;

    if (type === 'checkout.session.completed' && obj?.metadata?.userId && obj?.metadata?.planId) {
      const periodEnd = new Date();
      periodEnd.setDate(periodEnd.getDate() + 30);

      await this.prisma.subscription.create({
        data: {
          userId: obj.metadata.userId,
          planId: obj.metadata.planId,
          stripeSubscriptionId: obj.subscription || `sub_${Date.now()}`,
          status: 'active',
          currentPeriodEnd: periodEnd,
        },
      });
    } else if (type === 'invoice.paid' && obj?.subscription) {
      const sub = await this.prisma.subscription.findFirst({
        where: { stripeSubscriptionId: obj.subscription },
      });
      if (sub) {
        await this.prisma.payment.create({
          data: {
            userId: sub.userId,
            amount: (obj.amount_paid || 0) / 100,
            currency: (obj.currency || 'usd').toUpperCase(),
            stripePaymentIntentId: obj.payment_intent || null,
            status: 'completed',
          },
        });
      }
    } else if (type === 'customer.subscription.deleted' && obj?.id) {
      await this.prisma.subscription.updateMany({
        where: { stripeSubscriptionId: obj.id },
        data: { status: 'cancelled' },
      });
    }

    return { received: true, type };
  }

  async verifyLegacyBridgeLicense(userId: string, role: string) {
    if (role === 'admin') {
      return {
        valid: true,
        plan: 'Admin / Enterprise',
        features: ['lpt_parallel_port', 'websocket_bridge', 'unlimited_pins'],
      };
    }

    const billing = await this.getUserBilling(userId);
    return {
      valid: billing.isPremium,
      plan: billing.planName,
      features: billing.isPremium
        ? ['lpt_parallel_port', 'websocket_bridge']
        : [],
    };
  }
}
