import { Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../database/prisma.service';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

@Injectable()
export class ReferralCodeService {
  private readonly logger = new Logger(ReferralCodeService.name);

  constructor(private readonly prisma: PrismaService) {}

  generate(length = 8): string {
    const bytes = randomBytes(length);
    return Array.from(bytes)
      .map((b) => ALPHABET[b % ALPHABET.length])
      .join('');
  }

  async generateUnique(): Promise<string> {
    for (let i = 0; i < 10; i++) {
      const code = this.generate();
      const existing = await this.prisma.user.findUnique({ where: { referralCode: code } });
      if (!existing) return code;
    }
    throw new Error('Failed to generate unique referral code after 10 attempts');
  }

  async ensureUserHasCode(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, referralCode: true },
    });
    if (!user) throw new Error(`User ${userId} not found`);
    if (user.referralCode) return user.referralCode;
    const code = await this.generateUnique();
    await this.prisma.user.update({ where: { id: userId }, data: { referralCode: code } });
    this.logger.log(`Generated referral code ${code} for user ${userId}`);
    return code;
  }

  async findUserByCode(code: string) {
    return this.prisma.user.findUnique({ where: { referralCode: code } });
  }
}
