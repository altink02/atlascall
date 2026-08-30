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

  @Get(':id/agent-copy')
  async agentCopy(
    @Param('id') scriptId: string,
    @CurrentUser() user: { sub: string; orgId?: string | null },
  ) {
    return {
      success: true,
      data: await this.scripts.getAgentCopy(user.sub, user.orgId ?? null, scriptId),
      error: null,
    };
  }

  @Patch('agent-copy/:copyId')
  async updateAgentCopy(
    @Param('copyId') copyId: string,
    @CurrentUser() user: { sub: string; orgId?: string | null },
    @Body() body: { bodyText?: string; sections?: unknown[]; notes?: string },
  ) {
    return {
      success: true,
      data: await this.scripts.updateAgentCopy(user.sub, user.orgId ?? null, copyId, body),
      error: null,
    };
  }

  @Post('agent-copy/:copyId/reset')
  async resetAgentCopy(
    @Param('copyId') copyId: string,
    @CurrentUser() user: { role: string; orgId?: string | null },
  ) {
    return {
      success: true,
      data: await this.scripts.resetAgentCopy(copyId, user.role, user.orgId ?? null),
      error: null,
    };
  }
}
