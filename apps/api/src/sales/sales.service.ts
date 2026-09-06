import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Inject,
} from "@nestjs/common";
import { PrismaClient, type SaleStage } from "@prisma/client";
import { can, type RoleCode } from "@atlascall/rbac";
import { assertTenantAccess } from "../common/org-scope.js";
import { FeatureFlagsService } from "../feature-flags/feature-flags.service.js";
import type {
  CreateProductDto,
  CreateSaleDto,
  SaleStage as SaleStageDto,
  UpdateProductDto,
  UpdateSaleDto,
} from "./dto/sales.dto.js";

const prisma = new PrismaClient();

const STAGE_PROBABILITY: Record<SaleStageDto, number> = {
  new: 10,
  contacted: 20,
  qualified: 30,
  interested: 40,
  appointment: 60,
  proposal: 75,
  won: 100,
  lost: 0,
};

@Injectable()
export class SalesService {
  constructor(@Inject(FeatureFlagsService) private readonly flags: FeatureFlagsService) {}

  private requireOrg(userRole: string, userOrgId: string | null): string {
    if (userRole === "PLATFORM_SUPER_ADMIN") {
      if (!userOrgId) {
        throw new BadRequestException({
          code: "NO_ORG",
          message: "organizationId required for platform callers",
        });
      }
      return userOrgId;
    }
    if (!userOrgId) {
      throw new ForbiddenException({ code: "FORBIDDEN", message: "No organization context" });
    }
    return userOrgId;
  }

  private assertRead(userRole: string) {
    const role = userRole as RoleCode;
    if (
      !can(role, "tenant.leads.manage") &&
      !can(role, "agent.desktop") &&
      !can(role, "reports.tenant") &&
      userRole !== "PLATFORM_SUPER_ADMIN"
    ) {
      throw new ForbiddenException({ code: "FORBIDDEN", message: "Insufficient permissions" });
    }
  }

  private assertWriteDeals(userRole: string) {
    const role = userRole as RoleCode;
    if (
      !can(role, "tenant.leads.manage") &&
      !can(role, "agent.desktop") &&
      userRole !== "PLATFORM_SUPER_ADMIN"
    ) {
      throw new ForbiddenException({ code: "FORBIDDEN", message: "Insufficient permissions" });
    }
  }

  private assertManageCatalog(userRole: string) {
    if (!can(userRole as RoleCode, "tenant.leads.manage") && userRole !== "PLATFORM_SUPER_ADMIN") {
      throw new ForbiddenException({ code: "FORBIDDEN", message: "Insufficient permissions" });
    }
  }

  private async assertCrm(orgId: string) {
    await this.flags.assertEnabled("sales_crm", orgId);
  }

  private mapSale(
    sale: {
      id: string;
      leadId: string;
      agentId: string | null;
      productId: string | null;
      amount: number;
      currency: string;
      commissionCents: number;
      stage: SaleStage;
      probability: number;
      notes: string | null;
      createdAt: Date;
      updatedAt: Date;
      lead: { firstName: string; lastName: string; organizationId: string };
    },
    productName: string | null,
    agentName: string | null,
  ) {
    return {
      id: sale.id,
      leadId: sale.leadId,
      leadName: `${sale.lead.firstName} ${sale.lead.lastName}`.trim(),
      agentId: sale.agentId,
      agentName: agentName ?? "—",
      productId: sale.productId,
      product: productName ?? "—",
      amount: sale.amount,
      currency: sale.currency,
      commissionCents: sale.commissionCents,
      stage: sale.stage as SaleStageDto,
      probability: sale.probability,
      notes: sale.notes,
      createdAt: sale.createdAt.toISOString().slice(0, 10),
      updatedAt: sale.updatedAt.toISOString(),
      organizationId: sale.lead.organizationId,
    };
  }

  async listSales(userRole: string, userOrgId: string | null) {
    this.assertRead(userRole);
    const orgId = this.requireOrg(userRole, userOrgId);
    await this.assertCrm(orgId);

    const rows = await prisma.sale.findMany({
      where: { lead: { organizationId: orgId, deletedAt: null } },
      include: {
        lead: { select: { firstName: true, lastName: true, organizationId: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 500,
    });

    const productIds = [...new Set(rows.map((r) => r.productId).filter(Boolean))] as string[];
    const agentIds = [...new Set(rows.map((r) => r.agentId).filter(Boolean))] as string[];
    const [products, agents] = await Promise.all([
      productIds.length
        ? prisma.product.findMany({
            where: { id: { in: productIds }, organizationId: orgId },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
      agentIds.length
        ? prisma.user.findMany({
            where: { id: { in: agentIds }, organizationId: orgId },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
    ]);
    const productMap = new Map(products.map((p) => [p.id, p.name]));
    const agentMap = new Map(agents.map((a) => [a.id, a.name]));

    return rows.map((r) =>
      this.mapSale(
        r,
        r.productId ? productMap.get(r.productId) ?? null : null,
        r.agentId ? agentMap.get(r.agentId) ?? null : null,
      ),
    );
  }

  async createSale(
    userRole: string,
    userOrgId: string | null,
    userId: string,
    dto: CreateSaleDto,
  ) {
    this.assertWriteDeals(userRole);
    const orgId = this.requireOrg(userRole, userOrgId);
    await this.assertCrm(orgId);

    const lead = await prisma.lead.findFirst({
      where: { id: dto.leadId, organizationId: orgId, deletedAt: null },
    });
    if (!lead) {
      throw new NotFoundException({ code: "LEAD_NOT_FOUND", message: "Lead not found in tenant" });
    }
    assertTenantAccess(userRole, userOrgId, lead.organizationId);

    let product: { id: string; name: string; priceCents: number; currency: string; commissionPct: number } | null =
      null;
    if (dto.productId) {
      product = await prisma.product.findFirst({
        where: { id: dto.productId, organizationId: orgId, active: true },
      });
      if (!product) {
        throw new BadRequestException({ code: "PRODUCT_NOT_FOUND", message: "Product not found" });
      }
    }

    const amount = dto.amountCents ?? product?.priceCents;
    if (amount === undefined) {
      throw new BadRequestException({
        code: "AMOUNT_REQUIRED",
        message: "amountCents required when productId is omitted",
      });
    }

    const stage = (dto.stage ?? "new") as SaleStage;
    const probability = dto.probability ?? STAGE_PROBABILITY[stage as SaleStageDto] ?? 0;
    const commissionPct = product?.commissionPct ?? 0;
    const commissionCents = Math.round((amount * commissionPct) / 100);
    const agentId = dto.agentId ?? userId;

    if (agentId) {
      const agent = await prisma.user.findFirst({
        where: { id: agentId, organizationId: orgId, active: true },
      });
      if (!agent) {
        throw new BadRequestException({ code: "AGENT_NOT_FOUND", message: "Agent not found in tenant" });
      }
    }

    const sale = await prisma.sale.create({
      data: {
        leadId: lead.id,
        agentId,
        productId: product?.id ?? null,
        amount,
        currency: dto.currency ?? product?.currency ?? "EUR",
        commissionCents,
        stage,
        probability,
        notes: dto.notes ?? null,
      },
      include: {
        lead: { select: { firstName: true, lastName: true, organizationId: true } },
      },
    });

    try {
      await prisma.auditLog.create({
        data: {
          userId,
          userEmail: "system",
          organizationId: orgId,
          action: "SALE_CREATED",
          entityType: "Sale",
          entityId: sale.id,
          details: { leadId: lead.id, amount, stage },
        },
      });
    } catch {
      /* ignore */
    }

    const agent = await prisma.user.findUnique({ where: { id: agentId }, select: { name: true } });
    return this.mapSale(sale, product?.name ?? null, agent?.name ?? null);
  }

  async updateSale(
    userRole: string,
    userOrgId: string | null,
    userId: string,
    id: string,
    dto: UpdateSaleDto,
  ) {
    this.assertWriteDeals(userRole);
    const orgId = this.requireOrg(userRole, userOrgId);
    await this.assertCrm(orgId);

    const existing = await prisma.sale.findUnique({
      where: { id },
      include: { lead: { select: { organizationId: true, firstName: true, lastName: true } } },
    });
    if (!existing || existing.lead.organizationId !== orgId) {
      throw new NotFoundException({ code: "NOT_FOUND", message: "Sale not found" });
    }
    assertTenantAccess(userRole, userOrgId, existing.lead.organizationId);

    let productId = existing.productId;
    let productName: string | null = null;
    let commissionPct = 0;
    if (dto.productId !== undefined) {
      if (dto.productId === null) {
        productId = null;
      } else {
        const product = await prisma.product.findFirst({
          where: { id: dto.productId, organizationId: orgId },
        });
        if (!product) {
          throw new BadRequestException({ code: "PRODUCT_NOT_FOUND", message: "Product not found" });
        }
        productId = product.id;
        productName = product.name;
        commissionPct = product.commissionPct;
      }
    } else if (productId) {
      const product = await prisma.product.findFirst({
        where: { id: productId, organizationId: orgId },
      });
      productName = product?.name ?? null;
      commissionPct = product?.commissionPct ?? 0;
    }

    if (dto.agentId) {
      const agent = await prisma.user.findFirst({
        where: { id: dto.agentId, organizationId: orgId, active: true },
      });
      if (!agent) {
        throw new BadRequestException({ code: "AGENT_NOT_FOUND", message: "Agent not found in tenant" });
      }
    }

    const stage = (dto.stage ?? existing.stage) as SaleStage;
    const amount = dto.amountCents ?? existing.amount;
    const probability =
      dto.probability ??
      (dto.stage ? STAGE_PROBABILITY[dto.stage] : existing.probability);

    const updated = await prisma.sale.update({
      where: { id },
      data: {
        ...(dto.productId !== undefined ? { productId } : {}),
        ...(dto.amountCents !== undefined ? { amount: dto.amountCents } : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
        ...(dto.stage !== undefined ? { stage: dto.stage } : {}),
        probability,
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.agentId !== undefined ? { agentId: dto.agentId } : {}),
        commissionCents: Math.round((amount * commissionPct) / 100),
      },
      include: {
        lead: { select: { firstName: true, lastName: true, organizationId: true } },
      },
    });

    try {
      await prisma.auditLog.create({
        data: {
          userId,
          userEmail: "system",
          organizationId: orgId,
          action: "SALE_UPDATED",
          entityType: "Sale",
          entityId: id,
          details: { stage: updated.stage, amount: updated.amount },
        },
      });
    } catch {
      /* ignore */
    }

    let agentName: string | null = null;
    if (updated.agentId) {
      const agent = await prisma.user.findUnique({
        where: { id: updated.agentId },
        select: { name: true },
      });
      agentName = agent?.name ?? null;
    }
    if (!productName && updated.productId) {
      const p = await prisma.product.findUnique({
        where: { id: updated.productId },
        select: { name: true },
      });
      productName = p?.name ?? null;
    }

    return this.mapSale(updated, productName, agentName);
  }

  async listProducts(userRole: string, userOrgId: string | null) {
    this.assertRead(userRole);
    const orgId = this.requireOrg(userRole, userOrgId);
    await this.assertCrm(orgId);

    const products = await prisma.product.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
    });

    const openCounts = await prisma.sale.groupBy({
      by: ["productId"],
      where: {
        productId: { in: products.map((p) => p.id) },
        stage: { notIn: ["won", "lost"] },
        lead: { organizationId: orgId },
      },
      _count: { _all: true },
    });
    const countMap = new Map(
      openCounts.filter((c) => c.productId).map((c) => [c.productId as string, c._count._all]),
    );

    return products.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      description: p.description,
      priceCents: p.priceCents,
      currency: p.currency,
      commissionPct: p.commissionPct,
      active: p.active,
      deals: countMap.get(p.id) ?? 0,
      createdAt: p.createdAt.toISOString(),
    }));
  }

  async createProduct(
    userRole: string,
    userOrgId: string | null,
    userId: string,
    dto: CreateProductDto,
  ) {
    this.assertManageCatalog(userRole);
    const orgId = this.requireOrg(userRole, userOrgId);
    await this.assertCrm(orgId);

    const sku = dto.sku.trim().toUpperCase();
    try {
      const product = await prisma.product.create({
        data: {
          organizationId: orgId,
          sku,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
          priceCents: dto.priceCents,
          currency: dto.currency ?? "EUR",
          commissionPct: dto.commissionPct ?? 0,
          active: dto.active ?? true,
        },
      });
      try {
        await prisma.auditLog.create({
          data: {
            userId,
            userEmail: "system",
            organizationId: orgId,
            action: "PRODUCT_CREATED",
            entityType: "Product",
            entityId: product.id,
            details: { sku: product.sku },
          },
        });
      } catch {
        /* ignore */
      }
      return {
        id: product.id,
        sku: product.sku,
        name: product.name,
        description: product.description,
        priceCents: product.priceCents,
        currency: product.currency,
        commissionPct: product.commissionPct,
        active: product.active,
        deals: 0,
        createdAt: product.createdAt.toISOString(),
      };
    } catch {
      throw new BadRequestException({
        code: "SKU_EXISTS",
        message: "A product with this SKU already exists in the tenant",
      });
    }
  }

  async updateProduct(
    userRole: string,
    userOrgId: string | null,
    id: string,
    dto: UpdateProductDto,
  ) {
    this.assertManageCatalog(userRole);
    const orgId = this.requireOrg(userRole, userOrgId);
    await this.assertCrm(orgId);

    const existing = await prisma.product.findFirst({ where: { id, organizationId: orgId } });
    if (!existing) {
      throw new NotFoundException({ code: "NOT_FOUND", message: "Product not found" });
    }

    const product = await prisma.product.update({
      where: { id },
      data: {
        ...(dto.sku !== undefined ? { sku: dto.sku.trim().toUpperCase() } : {}),
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
        ...(dto.priceCents !== undefined ? { priceCents: dto.priceCents } : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
        ...(dto.commissionPct !== undefined ? { commissionPct: dto.commissionPct } : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
      },
    });

    return {
      id: product.id,
      sku: product.sku,
      name: product.name,
      description: product.description,
      priceCents: product.priceCents,
      currency: product.currency,
      commissionPct: product.commissionPct,
      active: product.active,
      deals: 0,
      createdAt: product.createdAt.toISOString(),
    };
  }
}
