import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Inject } from '@nestjs/common';
import { ScriptsService } from './scripts.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { CreateScriptSchema, UpdateScriptSchema } from './dto/scripts.dto.js';

@Controller('scripts')
@UseGuards(JwtAuthGuard)
export class ScriptsController {
  constructor(@Inject(ScriptsService) private readonly scripts: ScriptsService) {}

  @Get()
  async list(@CurrentUser() user: { role: string; orgId?: string | null }) {
    return {
      success: true,
      data: await this.scripts.list(user.role, user.orgId ?? null),
      error: null,
    };
  }

  @Get('active')
  async active(@CurrentUser() user: { role: string; orgId?: string | null }) {
    return {
      success: true,
      data: await this.scripts.getActive(user.role, user.orgId ?? null),
      error: null,
    };
  }

  @Get(':id')
  async getOne(@Param('id') id: string, @CurrentUser() user: { role: string; orgId?: string | null }) {
    return {
      success: true,
      data: await this.scripts.getById(user.role, user.orgId ?? null, id),
      error: null,
    };
  }

  @Post()
  async create(
    @CurrentUser() user: { role: string; orgId?: string | null; sub: string },
    @Body() body: unknown,
  ) {
    const dto = CreateScriptSchema.parse(body);
    return {
      success: true,
      data: await this.scripts.create(user.role, user.orgId ?? null, user.sub, dto),
      error: null,
    };
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @CurrentUser() user: { role: string; orgId?: string | null },
    @Body() body: unknown,
  ) {
    const dto = UpdateScriptSchema.parse(body);
    return {
      success: true,
      data: await this.scripts.update(user.role, user.orgId ?? null, id, dto),
      error: null,
    };
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @CurrentUser() user: { role: string; orgId?: string | null }) {
    return {
      success: true,
      data: await this.scripts.remove(user.role, user.orgId ?? null, id),
      error: null,
    };
  }
}
