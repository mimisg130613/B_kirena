import { BadRequestException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcrypt';
import { AuthService } from './auth.service';
import { MailService } from './mail.service';

describe('AuthService OTP password reset', () => {
  let service: AuthService;
  let storedUser: { id: number; name: string; email: string; password: string };
  let storedCodes: Array<{
    id: number;
    email: string;
    codeHash: string;
    expiresAt: Date;
    used: boolean;
    attempts: number;
    createdAt: Date;
  }>;
  let sentCode = '';

  const createQueryBuilderMock = (foundUser: () => typeof storedUser | null) => ({
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn(async () => foundUser()),
  });

  beforeEach(async () => {
    storedUser = {
      id: 1,
      name: 'Noemi',
      email: 'noemisg731@gmail.com',
      password: await hash('OldPass123', 4),
    };
    storedCodes = [];
    sentCode = '';

    const userRepository = {
      manager: { query: jest.fn() },
      createQueryBuilder: jest.fn((_alias: string) =>
        createQueryBuilderMock(() => storedUser),
      ),
      save: jest.fn(async (u: typeof storedUser) => {
        storedUser = { ...storedUser, ...u };
        return storedUser;
      }),
    };

    const resetCodeRepository = {
      update: jest.fn(async (criteria: { email: string; used: boolean }, patch: { used: boolean }) => {
        storedCodes.forEach((c) => {
          if (c.email === criteria.email && c.used === criteria.used) {
            c.used = patch.used;
          }
        });
      }),
      save: jest.fn(async (entry: Partial<(typeof storedCodes)[number]>) => {
        if (entry.id) {
          const idx = storedCodes.findIndex((c) => c.id === entry.id);
          if (idx >= 0) {
            storedCodes[idx] = { ...storedCodes[idx], ...entry };
            return storedCodes[idx];
          }
        }
        const created = {
          id: storedCodes.length + 1,
          email: entry.email!,
          codeHash: entry.codeHash!,
          expiresAt: entry.expiresAt!,
          used: entry.used ?? false,
          attempts: entry.attempts ?? 0,
          createdAt: new Date(),
        };
        storedCodes.push(created);
        return created;
      }),
      findOne: jest.fn(async ({ where }: { where: { email: string; used: boolean } }) => {
        const matches = storedCodes.filter(
          (c) => c.email === where.email && c.used === where.used,
        );
        return matches.length ? matches[matches.length - 1] : null;
      }),
    };

    const mailService = {
      sendPasswordResetCode: jest.fn(async (_to: string, code: string) => {
        sentCode = code;
        return { deliveryMode: 'smtp' as const };
      }),
    } as unknown as MailService;

    const jwtService = {
      sign: jest.fn(() => 'mock-jwt'),
    } as unknown as JwtService;

    service = new AuthService(
      jwtService,
      userRepository as never,
      resetCodeRepository as never,
      mailService,
    );
  });

  it('sends a 6-digit single-use code and updates password once, rejecting reuse', async () => {
    const reqRes = await service.requestPasswordResetCode({
      email: 'NoemiSG731@gmail.com',
    });

    expect(reqRes.ok).toBe(true);
    expect(sentCode).toMatch(/^\d{6}$/);
    expect(storedCodes).toHaveLength(1);
    expect(storedCodes[0].used).toBe(false);

    const resetRes = await service.resetPasswordWithCode({
      email: 'noemisg731@gmail.com',
      code: sentCode,
      newPassword: 'NewPassword2026',
    });

    expect(resetRes.ok).toBe(true);
    expect(storedCodes[0].used).toBe(true);
    expect(await compare('NewPassword2026', storedUser.password)).toBe(true);

    await expect(
      service.resetPasswordWithCode({
        email: 'noemisg731@gmail.com',
        code: sentCode,
        newPassword: 'AnotherPassword1',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects unknown email when requesting code', async () => {
    const emptyRepo = {
      manager: { query: jest.fn() },
      createQueryBuilder: jest.fn(() => createQueryBuilderMock(() => null)),
      save: jest.fn(),
    };
    const svc = new AuthService(
      { sign: jest.fn() } as unknown as JwtService,
      emptyRepo as never,
      { update: jest.fn(), save: jest.fn(), findOne: jest.fn() } as never,
      { sendPasswordResetCode: jest.fn() } as unknown as MailService,
    );

    await expect(
      svc.requestPasswordResetCode({ email: 'unknown@example.com' }),
    ).rejects.toThrow(NotFoundException);
  });
});
