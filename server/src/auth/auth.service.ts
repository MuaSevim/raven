import { Injectable, OnModuleInit, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { createHash, randomInt, timingSafeEqual } from 'crypto';
import { initializeFirebase, getFirebaseAdmin } from './firebase-admin';
import { CreateUserDto, SyncUserDto, UpdateUserDto } from './dto/auth.dto';


@Injectable()
export class AuthService implements OnModuleInit {
  constructor(private prisma: PrismaService, private mail: MailService) { }

  private readonly CODE_TTL_MS = 10 * 60 * 1000;
  private readonly RESEND_AFTER_MS = 30 * 1000;
  private readonly MAX_ATTEMPTS = 5;
  /** Wrong guesses per email for the current code. In memory is enough: a restart only gives a fresh allowance. */
  private readonly attempts = new Map<string, number>();

  private hashCode(email: string, code: string) {
    return createHash('sha256').update(`${email}:${code}`).digest('hex');
  }

  /** Emails a fresh 6-digit code to the signed-in user. Rate limited to one per 30 seconds. */
  async sendEmailCode(uid: string) {
    const user = await this.prisma.user.findUnique({ where: { id: uid }, select: { email: true } });
    if (!user) throw new BadRequestException('User not found');
    const email = user.email.toLowerCase();

    const latest = await this.prisma.verificationCode.findFirst({ where: { email }, orderBy: { createdAt: 'desc' } });
    if (latest && Date.now() - latest.createdAt.getTime() < this.RESEND_AFTER_MS) {
      const wait = Math.ceil((this.RESEND_AFTER_MS - (Date.now() - latest.createdAt.getTime())) / 1000);
      throw new BadRequestException(`Please wait ${wait}s before asking for another code.`);
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.prisma.verificationCode.deleteMany({ where: { email } });
    await this.prisma.verificationCode.create({
      data: { email, code: this.hashCode(email, code), expiresAt: new Date(Date.now() + this.CODE_TTL_MS) },
    });
    this.attempts.delete(email);

    const sent = await this.mail.verificationCode(email, code);
    if (!sent) {
      if (process.env.NODE_ENV !== 'production') console.log(`[dev] email code for ${email}: ${code}`);
      else throw new BadRequestException('We could not send the email. Please try again in a moment.');
    }
    return { sent: true };
  }

  /** Checks the code and marks the Firebase account's email as verified. */
  async verifyEmailCode(uid: string, code: string) {
    const user = await this.prisma.user.findUnique({ where: { id: uid }, select: { email: true } });
    if (!user) throw new BadRequestException('User not found');
    const email = user.email.toLowerCase();

    const record = await this.prisma.verificationCode.findFirst({ where: { email }, orderBy: { createdAt: 'desc' } });
    if (!record || record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('This code has expired. Please request a new one.');
    }
    const tries = (this.attempts.get(email) ?? 0) + 1;
    if (tries > this.MAX_ATTEMPTS) {
      await this.prisma.verificationCode.deleteMany({ where: { email } });
      this.attempts.delete(email);
      throw new BadRequestException('Too many wrong attempts. Please request a new code.');
    }
    const given = Buffer.from(this.hashCode(email, code.trim()));
    const stored = Buffer.from(record.code);
    if (given.length !== stored.length || !timingSafeEqual(given, stored)) {
      this.attempts.set(email, tries);
      throw new BadRequestException('That code is not right. Please check it and try again.');
    }

    await this.prisma.verificationCode.deleteMany({ where: { email } });
    this.attempts.delete(email);
    await getFirebaseAdmin().auth().updateUser(uid, { emailVerified: true });
    return { verified: true };
  }

  private buildDateOfBirth(day?: number, month?: number, year?: number): Date | undefined {
    if (day == null || month == null || year == null) {
      return undefined;
    }

    const dateOfBirth = new Date(year, month - 1, day);
    const isValidDate =
      !Number.isNaN(dateOfBirth.getTime()) &&
      dateOfBirth.getFullYear() === year &&
      dateOfBirth.getMonth() === month - 1 &&
      dateOfBirth.getDate() === day;

    if (!isValidDate) {
      throw new BadRequestException('Invalid birth date provided');
    }

    return dateOfBirth;
  }

  private mapUserForClient<T extends { dateOfBirth?: Date | null }>(user: T | null): (Omit<T, 'dateOfBirth'> & {
    birthDay: number | null;
    birthMonth: number | null;
    birthYear: number | null;
  }) | null {
    if (!user) {
      return null;
    }

    // Identity documents never leave the server
    const { dateOfBirth, passport: _passport, documentUrl: _documentUrl, ...rest } = user as any;
    const birthDate = dateOfBirth ? new Date(dateOfBirth) : null;

    return {
      ...rest,
      birthDay: birthDate ? birthDate.getDate() : null,
      birthMonth: birthDate ? birthDate.getMonth() + 1 : null,
      birthYear: birthDate ? birthDate.getFullYear() : null,
    };
  }

  private normalizeAvatarUrl(avatar?: string | null): string | null {
    if (!avatar) {
      return null;
    }

    if (
      avatar.startsWith('data:') ||
      avatar.startsWith('file://') ||
      avatar.startsWith('content://') ||
      avatar.startsWith('ph://')
    ) {
      return null;
    }

    return avatar;
  }

  onModuleInit() {
    // Initialize Firebase Admin when the module starts
    initializeFirebase();
  }

  /**
   * Register a new user with email/password via Firebase Auth
   */
  async registerUser(dto: CreateUserDto) {
    const firebaseAdmin = getFirebaseAdmin();
    const normalizedEmail = dto.email.toLowerCase().trim();

    // Check if email already exists in our database
    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      throw new BadRequestException('Email already registered');
    }

    let firebaseUser;

    try {
      // Create user in Firebase Auth
      firebaseUser = await firebaseAdmin.auth().createUser({
        email: normalizedEmail,
        password: dto.password,
        displayName: `${dto.firstName} ${dto.lastName}`,
      });
    } catch (error) {
      // Handle Firebase-specific errors
      if (error.errorInfo?.code) {
        if (error.errorInfo.code === 'auth/email-already-exists') {
          // If user exists in Firebase but not in our DB (which we checked above),
          // we should proceed with creating the DB entry instead of failing.
          try {
            firebaseUser = await firebaseAdmin.auth().getUserByEmail(normalizedEmail);
            if (process.env.NODE_ENV !== 'production') {
              console.log(`User ${normalizedEmail} exists in Firebase but not in DB. Syncing...`);
            }
          } catch (innerError) {
            throw new BadRequestException('This email address is already registered. Please sign in instead.');
          }
        } else {
          switch (error.errorInfo.code) {
            case 'auth/invalid-email':
              throw new BadRequestException('Invalid email address format.');
            case 'auth/invalid-password':
              throw new BadRequestException('Password must be at least 6 characters long.');
            case 'auth/weak-password':
              throw new BadRequestException('Password is too weak. Please use a stronger password.');
            default:
              throw new BadRequestException(`Registration failed: ${error.errorInfo.message}`);
          }
        }
      } else {
        // Re-throw if it's not a Firebase error
        throw new BadRequestException('Failed to create user account. Please try again.');
      }
    }

    // Create user in our database
    const user = await this.prisma.user.create({
      data: {
        id: firebaseUser.uid,
        email: normalizedEmail,
        firstName: dto.firstName,
        lastName: dto.lastName,
        dateOfBirth: this.buildDateOfBirth(dto.birthDay, dto.birthMonth, dto.birthYear),
        country: dto.country || null,
        countryCode: dto.countryCode || null,
        city: dto.city || null,
        verificationStatus: 'unverified',
      },
    });

    this.mail.welcome(user.email, user.firstName);
    return this.mapUserForClient(user)!;
  }

  /**
   * Sync user from Firebase Auth (for social logins or existing Firebase users)
   */
  async syncUser(dto: SyncUserDto) {
    const firebaseAdmin = getFirebaseAdmin();

    let decodedToken;
    try {
      decodedToken = await firebaseAdmin.auth().verifyIdToken(dto.idToken);
    } catch (error) {
      // Handle Firebase token verification errors
      if (error.errorInfo?.code) {
        switch (error.errorInfo.code) {
          case 'auth/id-token-expired':
            throw new BadRequestException('Authentication token has expired. Please sign in again.');
          case 'auth/invalid-id-token':
            throw new BadRequestException('Invalid authentication token.');
          case 'auth/user-disabled':
            throw new BadRequestException('This account has been disabled.');
          default:
            throw new BadRequestException(`Authentication failed: ${error.errorInfo.message}`);
        }
      }
      throw new BadRequestException('Failed to verify authentication. Please try again.');
    }

    const { uid, email, name, picture } = decodedToken;

    // Parse name into firstName/lastName if available
    const nameParts = name?.split(' ') || [];
    const firstName = dto.firstName || nameParts[0] || null;
    const lastName = dto.lastName || nameParts.slice(1).join(' ') || null;

    const dateOfBirth = this.buildDateOfBirth(dto.birthDay, dto.birthMonth, dto.birthYear);

    // Upsert user in database
    const user = await this.prisma.user.upsert({
      where: { id: uid },
      update: {
        firstName: firstName,
        lastName: lastName,
        avatar: this.normalizeAvatarUrl(picture || null),
        ...(dateOfBirth !== undefined ? { dateOfBirth } : {}),
        country: dto.country,
        countryCode: dto.countryCode,
        city: dto.city,
      },
      create: {
        id: uid,
        email: email || '',
        firstName: firstName,
        lastName: lastName,
        avatar: this.normalizeAvatarUrl(picture || null),
        dateOfBirth,
        country: dto.country,
        countryCode: dto.countryCode,
        city: dto.city,
        verificationStatus: 'verified', // Social login users are pre-verified
      },
    });

    return this.mapUserForClient(user)!;
  }


  /**
   * Check if email is already registered
   */
  async checkEmailExists(email: string): Promise<boolean> {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    return !!user;
  }

  /**
   * Get user by Firebase UID
   */
  async getUserById(uid: string) {
    let user = await this.prisma.user.findUnique({
      where: { id: uid },
    });

    // Optional demo mode: approve a pending submission after N seconds (AUTO_VERIFY_SECONDS).
    // Unset by default, so real approvals stay manual.
    const wait = Number(process.env.AUTO_VERIFY_SECONDS);
    if (user && user.verificationStatus === 'pending' && Number.isFinite(wait) && wait > 0) {
      if (Date.now() - user.updatedAt.getTime() >= wait * 1000) {
        user = await this.prisma.user.update({ where: { id: uid }, data: { verificationStatus: 'verified' } });
      }
    }

    return this.mapUserForClient(user)!;
  }

  /**
   * Submit the passport for review: unverified/rejected -> pending.
   * Pending and verified accounts are returned unchanged.
   */
  async submitVerification(uid: string, passport: string) {
    const existing = await this.prisma.user.findUnique({ where: { id: uid }, select: { verificationStatus: true } });
    if (!existing) throw new BadRequestException('User not found');
    if (existing.verificationStatus === 'suspended') {
      throw new BadRequestException('Your account is suspended. Please contact support.');
    }
    if (existing.verificationStatus === 'pending' || existing.verificationStatus === 'verified') {
      return this.getUserById(uid);
    }
    const user = await this.prisma.user.update({
      where: { id: uid },
      data: { passport, verificationStatus: 'pending' },
    });
    return this.mapUserForClient(user)!;
  }

  /**
   * Get user by email
   */
  async getUserByEmail(email: string) {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    return this.mapUserForClient(user);
  }

  /**
   * Update user profile
   */
  async updateUser(uid: string, dto: UpdateUserDto) {
    const { birthDay, birthMonth, birthYear, avatar, ...rest } = dto;
    const dateOfBirth = this.buildDateOfBirth(birthDay, birthMonth, birthYear);

    const existingUser = await this.prisma.user.findUnique({
      where: { id: uid },
      select: { avatar: true },
    });

    if (!existingUser) {
      throw new BadRequestException('User not found');
    }

    if (rest.email) {
      const normalizedEmail = rest.email.toLowerCase().trim();
      const existingUser = await this.prisma.user.findUnique({
        where: { email: normalizedEmail },
      });
      if (existingUser && existingUser.id !== uid) {
        throw new BadRequestException('Email already registered');
      }
      rest.email = normalizedEmail;
    }

    const nextAvatar = avatar !== undefined ? this.normalizeAvatarUrl(avatar) : existingUser.avatar;

    const user = await this.prisma.user.update({
      where: { id: uid },
      data: {
        ...rest,
        ...(avatar !== undefined ? { avatar: nextAvatar } : {}),
        ...(dateOfBirth !== undefined ? { dateOfBirth } : {}),
      },
    });

    return this.mapUserForClient(user);
  }

}
