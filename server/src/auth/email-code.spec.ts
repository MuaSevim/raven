import { BadRequestException } from '@nestjs/common';

const updateUser = jest.fn().mockResolvedValue({});
jest.mock('./firebase-admin', () => ({
  initializeFirebase: jest.fn(),
  getFirebaseAdmin: () => ({ auth: () => ({ updateUser }) }),
}));

import { AuthService } from './auth.service';

/** Minimal in-memory stand-ins for Prisma and Mail. */
function setup() {
  let rows: { email: string; code: string; expiresAt: Date; createdAt: Date }[] = [];
  const prisma: any = {
    user: { findUnique: jest.fn().mockResolvedValue({ email: 'Ada@Example.com' }) },
    verificationCode: {
      findFirst: jest.fn(async () => [...rows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] ?? null),
      deleteMany: jest.fn(async () => { rows = []; }),
      create: jest.fn(async ({ data }: any) => { rows.push({ ...data, createdAt: new Date() }); }),
    },
  };
  let lastCode = '';
  const mail: any = { verificationCode: jest.fn(async (_to: string, code: string) => { lastCode = code; return true; }) };
  const service = new AuthService(prisma, mail);
  return { service, rows: () => rows, code: () => lastCode };
}

describe('email code', () => {
  beforeEach(() => updateUser.mockClear());

  it('accepts the emailed code once and marks the Firebase account verified', async () => {
    const { service, code } = setup();
    await service.sendEmailCode('u1');
    expect(code()).toMatch(/^\d{6}$/);
    await expect(service.verifyEmailCode('u1', code())).resolves.toEqual({ verified: true });
    expect(updateUser).toHaveBeenCalledWith('u1', { emailVerified: true });
    await expect(service.verifyEmailCode('u1', code())).rejects.toThrow(BadRequestException); // single use
  });

  it('stores only a hash, never the code', async () => {
    const { service, rows, code } = setup();
    await service.sendEmailCode('u1');
    expect(rows()[0].code).not.toContain(code());
  });

  it('rejects a wrong code and does not verify', async () => {
    const { service, code } = setup();
    await service.sendEmailCode('u1');
    const wrong = code() === '000000' ? '111111' : '000000';
    await expect(service.verifyEmailCode('u1', wrong)).rejects.toThrow('not right');
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('locks the code after 5 wrong attempts, even if the 6th is right', async () => {
    const { service, code } = setup();
    await service.sendEmailCode('u1');
    const wrong = code() === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await expect(service.verifyEmailCode('u1', wrong)).rejects.toThrow();
    await expect(service.verifyEmailCode('u1', code())).rejects.toThrow('Too many');
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('rejects an expired code', async () => {
    const { service, rows, code } = setup();
    await service.sendEmailCode('u1');
    rows()[0].expiresAt = new Date(Date.now() - 1000);
    await expect(service.verifyEmailCode('u1', code())).rejects.toThrow('expired');
  });

  it('limits resending to once per 30 seconds', async () => {
    const { service } = setup();
    await service.sendEmailCode('u1');
    await expect(service.sendEmailCode('u1')).rejects.toThrow('Please wait');
  });
});
