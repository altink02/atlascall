import { Module, forwardRef } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EmailModule } from '../email/email.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { PermissionsGuard } from './permissions.guard.js';

@Module({
  imports: [forwardRef(() => EmailModule)],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, PermissionsGuard, Reflector],
  exports: [AuthService, JwtAuthGuard, PermissionsGuard],
})
export class AuthModule {}
