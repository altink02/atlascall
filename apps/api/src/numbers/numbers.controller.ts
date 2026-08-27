import { Controller, Get, Query } from "@nestjs/common";
import { MockNumberProvider } from "@atlascall/numbers";

@Controller("numbers")
export class NumbersController {
  private readonly provider = new MockNumberProvider();

  @Get("catalog")
  async catalog(
    @Query("country") country = "FR",
    @Query("contains") contains?: string,
  ) {
    const health = await this.provider.healthCheck();
    const numbers = await this.provider.search({
      country,
      kind: "geographic",
      limit: 50,
      ...(contains ? { contains } : {}),
    });
    return {
      provider: this.provider.name,
      health,
      numbers,
    };
  }
}
