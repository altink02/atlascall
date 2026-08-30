import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { NumbersController } from "./numbers.controller.js";
import { NumbersService } from "./numbers.service.js";

@Module({
  imports: [AuthModule],
  controllers: [NumbersController],
  providers: [NumbersService],
  exports: [NumbersService],
})
export class NumbersModule {}
