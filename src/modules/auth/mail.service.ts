import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { ConfigService } from '../../config/config.service';

export interface SendResetCodeResult {
  deliveryMode: 'smtp' | 'ethereal' | 'console';
  previewUrl?: string;
}

@Injectable()
export class MailService {
  constructor(private readonly configService: ConfigService) {}

  async sendPasswordResetCode(
    toEmail: string,
    code: string,
    userName?: string,
  ): Promise<SendResetCodeResult> {
    const smtpUser = this.configService.get('SMTP_USER').trim();
    const smtpPass = this.configService.get('SMTP_PASS').trim();
    const smtpHost = this.configService.get('SMTP_HOST').trim() || 'smtp.gmail.com';
    const smtpPort = Number(this.configService.get('SMTP_PORT') || 587);
    const smtpSecure = this.configService.get('SMTP_SECURE').toLowerCase() === 'true';
    const fromAddress =
      this.configService.get('SMTP_FROM').trim() ||
      (smtpUser ? `Kirena Studio <${smtpUser}>` : 'Kirena Studio <no-reply@kirena.local>');

    const greeting = userName ? `Hola ${userName},` : 'Hola,';
    const textBody = [
      greeting,
      '',
      'Recibimos una solicitud para restablecer tu contraseña en Kirena Studio.',
      `Tu código de verificación de un solo uso es: ${code}`,
      '',
      'Este código vence en 10 minutos y solo puede usarse una vez.',
      'Si no solicitaste este cambio, puedes ignorar este mensaje.',
    ].join('\n');

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #fffcfd; border: 1px solid #f0d3df; border-radius: 18px;">
        <div style="text-align: center; margin-bottom: 18px;">
          <div style="display: inline-block; padding: 6px 14px; border-radius: 999px; background: #fae6ee; color: #7d4961; font-size: 12px; font-weight: 700;">
            KIRENA STUDIO
          </div>
          <h2 style="color: #3f2d38; margin: 12px 0 4px;">Código de recuperación de contraseña</h2>
        </div>
        <p style="color: #574852; font-size: 14px; line-height: 1.5;">${greeting}</p>
        <p style="color: #574852; font-size: 14px; line-height: 1.5;">
          Usa el siguiente código de <strong>un solo uso</strong> para actualizar tu contraseña:
        </p>
        <div style="margin: 22px 0; text-align: center;">
          <span style="display: inline-block; letter-spacing: 8px; font-size: 28px; font-weight: 700; color: #c96f91; background: #fdf2f6; border: 1px dashed #e2a4bc; padding: 14px 22px; border-radius: 14px;">
            ${code}
          </span>
        </div>
        <p style="color: #6b5d66; font-size: 13px; line-height: 1.5;">
          Este código expira en <strong>10 minutos</strong> y se invalida automáticamente después de usarse.
        </p>
      </div>
    `;

    if (smtpUser && smtpPass) {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number.isFinite(smtpPort) && smtpPort > 0 ? smtpPort : 587,
        secure: smtpSecure,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      await transporter.sendMail({
        from: fromAddress,
        to: toEmail,
        subject: 'Kirena Studio - Código de un solo uso para restablecer tu contraseña',
        text: textBody,
        html: htmlBody,
      });

      return { deliveryMode: 'smtp' };
    }

    try {
      const testAccount = await nodemailer.createTestAccount();
      const testTransporter = nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });

      const info = await testTransporter.sendMail({
        from: 'Kirena Studio <no-reply@ethereal.email>',
        to: toEmail,
        subject: 'Kirena Studio - Código de un solo uso para restablecer tu contraseña',
        text: textBody,
        html: htmlBody,
      });

      const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
      console.log(`[Kirena Mail - Ethereal] Código OTP para ${toEmail}: ${code}`);
      if (previewUrl) {
        console.log(`[Kirena Mail - Vista previa]: ${previewUrl}`);
      }
      return { deliveryMode: 'ethereal', previewUrl };
    } catch (error) {
      if ((process.env.NODE_ENV || 'development') !== 'production') {
        console.warn(
          `[Kirena Mail - Modo consola] No hay SMTP configurado ni acceso a Ethereal. Código OTP para ${toEmail}: ${code}`,
        );
        return { deliveryMode: 'console' };
      }

      throw new ServiceUnavailableException(
        `No se pudo enviar el correo de verificación (${error instanceof Error ? error.message : 'SMTP no configurado'}). Configura SMTP_USER y SMTP_PASS.`,
      );
    }
  }
}
