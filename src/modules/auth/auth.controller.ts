import { Body, Controller, Patch, Post } from '@nestjs/common';
import { RegisterAuthDto } from './dto/register-auth.dto';
import { LoginAuthDto } from './dto/login-auth.dto';
import { RequestResetCodeDto, ResetPasswordWithCodeDto } from './dto/forgot-password.dto';
import { AuthService } from './auth.service';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  registerUser(@Body() userObj: RegisterAuthDto) {
    return this.authService.funRegister(userObj);
  }

  @Post('login')
  login(@Body() credenciales: LoginAuthDto) {
    return this.authService.login(credenciales);
  }

  @Post('forgot-password/request-code')
  requestPasswordResetCode(@Body() dto: RequestResetCodeDto) {
    return this.authService.requestPasswordResetCode(dto);
  }

  @Post('forgot-password/reset')
  resetPasswordWithCode(@Body() dto: ResetPasswordWithCodeDto) {
    return this.authService.resetPasswordWithCode(dto);
  }

  @Post('forgot-password')
  forgotPassword(@Body() dto: ResetPasswordWithCodeDto) {
    return this.authService.resetPasswordWithCode(dto);
  }

  @Patch('reset-password')
  patchResetPassword(@Body() dto: ResetPasswordWithCodeDto) {
    return this.authService.resetPasswordWithCode(dto);
  }
}
