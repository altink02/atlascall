import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import { assertOutboundCliAllowed } from "@atlascall/numbers";
import { NumbersService } from "./numbers.service.js";

@Controller("numbers")
export class NumbersController {
  constructor(@Inject(NumbersService) private readonly numbers: NumbersService) {}

  @Get("catalog")
  async catalog(
    @Query("country") country = "FR",
    @Query("contains") contains?: string,
  ) {
    return this.numbers.catalog(country, contains);
  }

  @Get("assigned")
  async assigned(@Query("organizationId") organizationId?: string) {
    const org = organizationId ?? this.numbers.defaultOrgId();
    return this.numbers.assigned(org);
  }

  @Get("providers")
  providers() {
    return { items: this.numbers.providerReadiness() };
  }

  @Get("health")
  async health() {
    return this.numbers.health();
  }

  @Post("purchase")
  async purchase(
    @Body() body: { providerNumberId?: string; organizationId?: string },
  ) {
    if (!body.providerNumberId) {
      throw new BadRequestException("providerNumberId required");
    }
    const org = body.organizationId ?? this.numbers.defaultOrgId();
    const result = await this.numbers.purchase(body.providerNumberId, org);
    try {
      assertOutboundCliAllowed(result.did);
    } catch (e) {
      throw new BadRequestException(String((e as Error).message));
    }
    return result;
  }

  @Post(":id/release")
  async release(@Param("id") id: string) {
    await this.numbers.release(id);
    return { ok: true, id };
  }
}
