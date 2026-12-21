import { IsEmail, IsNotEmpty, IsString, Length, MaxLength, MinLength } from 'class-validator';

export class RequestResetCodeDto {
  @IsNotEmpty({ message: 'El correo electrónico es obligatorio.' })
  @IsEmail({}, { message: 'Ingresa un correo electrónico válido.' })
  email!: string;
}

export class ResetPasswordWithCodeDto {
  @IsNotEmpty({ message: 'El correo electrónico es obligatorio.' })
  @IsEmail({}, { message: 'Ingresa un correo electrónico válido.' })
  email!: string;

  @IsNotEmpty({ message: 'El código de verificación es obligatorio.' })
  @IsString()
  @Length(6, 6, { message: 'El código de verificación debe tener exactamente 6 dígitos.' })
  code!: string;

  @IsNotEmpty({ message: 'La nueva contraseña es obligatoria.' })
  @IsString()
  @MinLength(6, { message: 'La nueva contraseña debe tener al menos 6 caracteres.' })
  @MaxLength(25, { message: 'La nueva contraseña no puede superar los 25 caracteres.' })
  newPassword!: string;
}
