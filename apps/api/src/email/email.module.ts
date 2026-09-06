import { Module, forwardRef } from "@nestjs/common";
import { IntegrationsModule } from "../integrations/integrations.module.js";
import { EmailService } from "./email.service.js";

@Module({
  imports: [forwardRef(() => IntegrationsModule)],
  providers: [EmailService],
  exports: [EmailService],
})
export class EmailModule {}
