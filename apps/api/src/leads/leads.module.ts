import { Module } from '@nestjs/common';
import { LeadsController } from './leads.controller.js';
import { LeadsService } from './leads.service.js';
import { CsvImportService } from './csv-import.service.js';

@Module({
  controllers: [LeadsController],
  providers: [LeadsService, CsvImportService],
  exports: [LeadsService],
})
export class LeadsModule {}
