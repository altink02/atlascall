import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import {
  ChangePasswordSchema,
  LoginSchema,
  RefreshSchema,
  RegisterSchema,
  UpdateProfileSchema,
} from './dto/auth.dto.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type { FastifyRequest } from 'fastify';
import { RateLimit } from '../common/rate-limit.decorator.js';

function parseOrThrow<T>(schema: { safeParse: (v: unknown) => { success: boolean; data?: T; error?: { errors: { message: string }[] } } }, body: unknown): T {
  const result = schema.safeParse(body ?? {});
  if (!result.success) {
    const message = result.error?.errors.map((e) => e.message).join('; ') ?? 'Invalid request';
    throw new BadRequestException({ code: 'VALIDATION_ERROR', message });
  }
  return result.data as T;
}

@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ limit: 20, windowMs: 60_000 })
  async login(@Body() body: unknown, @Req() req: FastifyRequest) {
    const dto = parseOrThrow(LoginSchema, body);
    const ip = req.ip ?? req.socket?.remoteAddress ?? 'unknown';
    const userAgent = req.headers['user-agent'] ?? 'unknown';
    return { success: true, data: await this.auth.login(dto, ip, userAgent), error: null };
  }

  @Post('register')
  @RateLimit({ limit: 10, windowMs: 60_000 })
  async register(@Body() body: unknown) {
    const dto = parseOrThrow(RegisterSchema, body);
    return { success: true, data: await this.auth.register(dto), error: null };
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  async logout(@CurrentUser('sub') userId: string, @Body() body: { refreshToken?: string }) {
    return { success: true, data: await this.auth.logout(userId, body?.refreshToken), error: null };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ limit: 30, windowMs: 60_000 })
  async refresh(@Body() body: unknown) {
    const dto = parseOrThrow(RefreshSchema, body);
    return { success: true, data: await this.auth.refreshAccessToken(dto.refreshToken), error: null };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: { sub: string; impersonatorId?: string }) {
    const data = await this.auth.getMe(user.sub);
    return {
      success: true,
      data: {
        ...data,
        ...(user.impersonatorId ? { impersonatorId: user.impersonatorId } : {}),
      },
      error: null,
    };
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  async changePassword(@CurrentUser('sub') userId: string, @Body() body: unknown) {
    const dto = parseOrThrow(ChangePasswordSchema, body);
    return {
      success: true,
      data: await this.auth.changePassword(userId, dto.currentPassword, dto.newPassword),
      error: null,
    };
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  async updateMe(@CurrentUser('sub') userId: string, @Body() body: unknown) {
    const dto = parseOrThrow(UpdateProfileSchema, body);
    return {
      success: true,
      data: await this.auth.updateProfile(userId, dto),
      error: null,
    };
  }
}
