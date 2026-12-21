import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { LoginAuthDto } from './dto/login-auth.dto';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity';
import { Repository } from 'typeorm';
import { RegisterAuthDto } from './dto/register-auth.dto';
import { hash, compare } from 'bcrypt';
import { randomInt } from 'crypto';
import { PasswordResetCode } from './entities/password-reset-code.entity';
import { MailService } from './mail.service';
import { RequestResetCodeDto, ResetPasswordWithCodeDto } from './dto/forgot-password.dto';

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    private jwtService: JwtService,
    @InjectRepository(User) private userRepository: Repository<User>,
    @InjectRepository(PasswordResetCode)
    private resetCodeRepository: Repository<PasswordResetCode>,
    private mailService: MailService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.userRepository.manager.query(`
      CREATE TABLE IF NOT EXISTS "password_reset_codes" (
        "id" SERIAL PRIMARY KEY,
        "email" varchar(255) NOT NULL,
        "code_hash" varchar(200) NOT NULL,
        "expires_at" timestamp NOT NULL,
        "used" boolean NOT NULL DEFAULT false,
        "attempts" int NOT NULL DEFAULT 0,
        "created_at" timestamp NOT NULL DEFAULT now()
      )
    `);
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private async findUserByEmailInsensitive(email: string): Promise<User | null> {
    const normalized = this.normalizeEmail(email);
    return this.userRepository
      .createQueryBuilder('u')
      .where('LOWER(TRIM(u.email)) = :email', { email: normalized })
      .getOne();
  }

  async funRegister(objUser: RegisterAuthDto) {
    const normalizedEmail = this.normalizeEmail(objUser.email ?? '');
    const existing = await this.findUserByEmailInsensitive(normalizedEmail);
    if (existing) {
      throw new ConflictException('Ya existe una cuenta registrada con ese correo electrónico.');
    }

    const plainToHash = await hash(objUser.password ?? '', 12);
    const saved = await this.userRepository.save({
      name: objUser.name.trim(),
      email: normalizedEmail,
      password: plainToHash,
    });

    const payload = { email: saved.email, id: saved.id };
    const token = this.jwtService.sign(payload);
    const { password: _, ...safeUser } = saved;
    return {
      user: safeUser,
      token,
      access_token: token,
      message: 'Cuenta creada correctamente.',
    };
  }

  async login(credenciales: LoginAuthDto) {
    const { email, password } = credenciales;
    const user = await this.findUserByEmailInsensitive(email);
    if (!user) {
      throw new HttpException('Usuario no encontrado', 404);
    }

    const verificarPass = await compare(password, user.password);
    if (!verificarPass) {
      throw new HttpException('Password inválido', 401);
    }

    const payload = { email: user.email, id: user.id };
    const token = this.jwtService.sign(payload);
    const { password: _, ...safeUser } = user;
    return { user: safeUser, token, access_token: token };
  }

  async requestPasswordResetCode(dto: RequestResetCodeDto) {
    const normalizedEmail = this.normalizeEmail(dto.email);
    const user = await this.findUserByEmailInsensitive(normalizedEmail);
    if (!user) {
      throw new NotFoundException(
        'No encontramos una cuenta registrada con ese correo electrónico. Puedes crear una cuenta nueva.',
      );
    }

    await this.resetCodeRepository.update(
      { email: this.normalizeEmail(user.email), used: false },
      { used: true },
    );

    const otpCode = randomInt(100000, 1000000).toString();
    const codeHash = await hash(otpCode, 10);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await this.resetCodeRepository.save({
      email: this.normalizeEmail(user.email),
      codeHash,
      expiresAt,
      used: false,
      attempts: 0,
    });

    const mailResult = await this.mailService.sendPasswordResetCode(
      user.email,
      otpCode,
      user.name,
    );

    let message = `Enviamos un código de verificación de un solo uso a ${user.email}.`;
    if (mailResult.deliveryMode === 'ethereal') {
      message = `Código de un solo uso generado para ${user.email} (servidor de pruebas Ethereal, porque SMTP_USER/SMTP_PASS aún no están configurados en .env.development).`;
    } else if (mailResult.deliveryMode === 'console') {
      message = `Código de un solo uso generado en modo desarrollo para ${user.email}. Revisa la terminal del backend NestJS o configura SMTP_USER/SMTP_PASS en .env.development.`;
    }

    return {
      ok: true,
      email: user.email,
      deliveryMode: mailResult.deliveryMode,
      previewUrl: mailResult.previewUrl,
      expiresInMinutes: 10,
      message,
    };
  }

  async resetPasswordWithCode(dto: ResetPasswordWithCodeDto) {
    const normalizedEmail = this.normalizeEmail(dto.email);
    const user = await this.findUserByEmailInsensitive(normalizedEmail);
    if (!user) {
      throw new NotFoundException('No existe una cuenta registrada con ese correo electrónico.');
    }

    const activeRecord = await this.resetCodeRepository.findOne({
      where: {
        email: this.normalizeEmail(user.email),
        used: false,
      },
      order: { createdAt: 'DESC' },
    });

    if (!activeRecord) {
      throw new BadRequestException(
        'No hay ningún código activo para este correo. Solicita un código nuevo.',
      );
    }

    if (activeRecord.expiresAt.getTime() < Date.now()) {
      activeRecord.used = true;
      await this.resetCodeRepository.save(activeRecord);
      throw new BadRequestException(
        'El código de verificación ha expirado. Solicita un código nuevo.',
      );
    }

    const isMatch = await compare(dto.code.trim(), activeRecord.codeHash);
    if (!isMatch) {
      activeRecord.attempts += 1;
      if (activeRecord.attempts >= MAX_OTP_ATTEMPTS) {
        activeRecord.used = true;
      }
      await this.resetCodeRepository.save(activeRecord);
      throw new BadRequestException(
        activeRecord.used
          ? 'Demasiados intentos incorrectos. Solicita un nuevo código.'
          : 'El código de un solo uso es incorrecto.',
      );
    }

    activeRecord.used = true;
    await this.resetCodeRepository.save(activeRecord);

    user.password = await hash(dto.newPassword, 12);
    await this.userRepository.save(user);

    return {
      ok: true,
      message: 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.',
    };
  }
}
