import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { RequirePermissions } from "../auth/rbac.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";
import {
  CreateProductSchema,
  CreateSaleSchema,
  UpdateProductSchema,
  UpdateSaleSchema,
} from "./dto/sales.dto.js";
import { SalesService } from "./sales.service.js";

@Controller("sales")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class SalesController {
  constructor(@Inject(SalesService) private readonly sales: SalesService) {}

  @Get()
  @RequirePermissions("tenant.leads.manage", "agent.desktop", "reports.tenant")
  async listSales(@CurrentUser() user: { role: string; orgId?: string | null }) {
    return {
      success: true,
      data: await this.sales.listSales(user.role, user.orgId ?? null),
      error: null,
    };
  }

  @Get("products")
  @RequirePermissions("tenant.leads.manage", "agent.desktop", "reports.tenant")
  async listProducts(@CurrentUser() user: { role: string; orgId?: string | null }) {
    return {
      success: true,
      data: await this.sales.listProducts(user.role, user.orgId ?? null),
      error: null,
    };
  }

  @Post("products")
  @RequirePermissions("tenant.leads.manage")
  async createProduct(
    @CurrentUser() user: { role: string; orgId?: string | null; sub: string },
    @Body() body: unknown,
  ) {
    const dto = CreateProductSchema.parse(body);
    return {
      success: true,
      data: await this.sales.createProduct(user.role, user.orgId ?? null, user.sub, dto),
      error: null,
    };
  }

  @Patch("products/:id")
  @RequirePermissions("tenant.leads.manage")
  async updateProduct(
    @Param("id") id: string,
    @CurrentUser() user: { role: string; orgId?: string | null },
    @Body() body: unknown,
  ) {
    const dto = UpdateProductSchema.parse(body);
    return {
      success: true,
      data: await this.sales.updateProduct(user.role, user.orgId ?? null, id, dto),
      error: null,
    };
  }

  @Post()
  @RequirePermissions("tenant.leads.manage", "agent.desktop")
  async createSale(
    @CurrentUser() user: { role: string; orgId?: string | null; sub: string },
    @Body() body: unknown,
  ) {
    const dto = CreateSaleSchema.parse(body);
    return {
      success: true,
      data: await this.sales.createSale(user.role, user.orgId ?? null, user.sub, dto),
      error: null,
    };
  }

  @Patch(":id")
  @RequirePermissions("tenant.leads.manage", "agent.desktop")
  async updateSale(
    @Param("id") id: string,
    @CurrentUser() user: { role: string; orgId?: string | null; sub: string },
    @Body() body: unknown,
  ) {
    const dto = UpdateSaleSchema.parse(body);
    return {
      success: true,
      data: await this.sales.updateSale(user.role, user.orgId ?? null, user.sub, id, dto),
      error: null,
    };
  }
}
