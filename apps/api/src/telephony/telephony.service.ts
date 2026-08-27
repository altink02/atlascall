import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import {
  MockTelephonyProvider,
  type TelephonyProvider,
} from "@atlascall/telephony";

@Injectable()
export class TelephonyService implements OnModuleInit, OnModuleDestroy {
  readonly provider: TelephonyProvider;

  constructor() {
    const kind = process.env.TELEPHONY_PROVIDER ?? "mock";
    if (kind !== "mock") {
      console.warn(
        `TELEPHONY_PROVIDER=${kind} not implemented yet; using mock for foundation`,
      );
    }
    this.provider = new MockTelephonyProvider();
  }

  async onModuleInit(): Promise<void> {
    await this.provider.connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.provider.disconnect();
  }
}
