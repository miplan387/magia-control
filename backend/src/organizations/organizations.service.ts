import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateOrganizationInput {
  name: string;
  type?: string;
  country?: string;
  city?: string;
  contactName: string;
  contactEmail: string;
  planName?: string;
  maxSeats?: number;
  usedSeats?: number;
  annualPrice?: number;
  status?: string;
  expiresAt?: string;
}

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async createInquiry(input: CreateOrganizationInput) {
    const expires = new Date();
    expires.setDate(expires.getDate() + 30);

    return this.prisma.organization.create({
      data: {
        name: input.name.trim(),
        type: input.type || 'Colegio Privado',
        country: input.country || 'Venezuela',
        city: input.city?.trim() || null,
        contactName: input.contactName.trim(),
        contactEmail: input.contactEmail.trim().toLowerCase(),
        planName: input.planName || 'Colegio Plan Aula',
        maxSeats: input.maxSeats || 40,
        usedSeats: 0,
        annualPrice: input.annualPrice || 590,
        status: 'trial',
        expiresAt: expires,
      },
    });
  }

  async findAll() {
    return this.prisma.organization.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { users: true } },
      },
    });
  }

  async create(input: CreateOrganizationInput) {
    const expires = input.expiresAt
      ? new Date(input.expiresAt)
      : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

    return this.prisma.organization.create({
      data: {
        name: input.name.trim(),
        type: input.type || 'Colegio Privado',
        country: input.country || 'Venezuela',
        city: input.city?.trim() || null,
        contactName: input.contactName.trim(),
        contactEmail: input.contactEmail.trim().toLowerCase(),
        planName: input.planName || 'Colegio Plan Aula',
        maxSeats: input.maxSeats ?? 40,
        usedSeats: input.usedSeats ?? 0,
        annualPrice: input.annualPrice ?? 590,
        status: input.status || 'active',
        expiresAt: expires,
      },
    });
  }

  async update(id: string, input: Partial<CreateOrganizationInput>) {
    const exists = await this.prisma.organization.findUnique({ where: { id } });
    if (!exists) {
      throw new NotFoundException('Cliente/Institución no encontrada');
    }

    return this.prisma.organization.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.country !== undefined ? { country: input.country } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.contactName !== undefined ? { contactName: input.contactName.trim() } : {}),
        ...(input.contactEmail !== undefined
          ? { contactEmail: input.contactEmail.trim().toLowerCase() }
          : {}),
        ...(input.planName !== undefined ? { planName: input.planName } : {}),
        ...(input.maxSeats !== undefined ? { maxSeats: input.maxSeats } : {}),
        ...(input.usedSeats !== undefined ? { usedSeats: input.usedSeats } : {}),
        ...(input.annualPrice !== undefined ? { annualPrice: input.annualPrice } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.expiresAt !== undefined ? { expiresAt: new Date(input.expiresAt) } : {}),
      },
    });
  }

  async remove(id: string) {
    const exists = await this.prisma.organization.findUnique({ where: { id } });
    if (!exists) {
      throw new NotFoundException('Cliente/Institución no encontrada');
    }
    await this.prisma.organization.delete({ where: { id } });
    return { deleted: true, id };
  }

  async getAdminSubscriptions() {
    return this.prisma.subscription.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
        plan: { select: { id: true, name: true, price: true } },
      },
    });
  }

  async getAdminOverview() {
    const [
      totalUsers,
      totalProjects,
      organizations,
      activeSubscriptions,
      completedPayments,
      completedLessons,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.project.count(),
      this.prisma.organization.findMany(),
      this.prisma.subscription.findMany({
        where: { status: 'active' },
        include: { plan: true },
      }),
      this.prisma.payment.aggregate({
        where: { status: 'completed' },
        _sum: { amount: true },
      }),
      this.prisma.courseProgress.count({ where: { completed: true } }),
    ]);

    const activeOrgs = organizations.filter((o) => o.status === 'active');
    const b2bAnnualRevenue = activeOrgs.reduce((acc, o) => acc + o.annualPrice, 0);
    const b2cMonthlyRevenue = activeSubscriptions.reduce(
      (acc, s) => acc + (s.plan.price < 100 ? s.plan.price : s.plan.price / 12),
      0,
    );
    const totalSeats = activeOrgs.reduce((acc, o) => acc + o.maxSeats, 0);
    const usedSeats = activeOrgs.reduce((acc, o) => acc + o.usedSeats, 0);

    return {
      totalUsers,
      totalProjects,
      totalOrganizations: organizations.length,
      activeOrganizations: activeOrgs.length,
      activeSubscriptions: activeSubscriptions.length,
      completedLessons,
      totalSeats,
      usedSeats,
      estimatedMrr: Number((b2cMonthlyRevenue + b2bAnnualRevenue / 12).toFixed(2)),
      estimatedArr: Number((b2cMonthlyRevenue * 12 + b2bAnnualRevenue).toFixed(2)),
      totalPaymentsVolume: Number((completedPayments._sum.amount || 0).toFixed(2)),
    };
  }
}
