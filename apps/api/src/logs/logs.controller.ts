import { Controller, Get, Query } from '@nestjs/common';
import {
  LogsQueryDto,
  PaginatedLogsResponse,
  logsQuerySchema,
} from '@autoemail/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { LogsService } from './logs.service';

@Controller('emails/logs')
export class LogsController {
  constructor(private readonly logsService: LogsService) {}

  @Get()
  findAll(
    @Query(new ZodValidationPipe(logsQuerySchema)) query: LogsQueryDto,
  ): Promise<PaginatedLogsResponse> {
    return this.logsService.findPaginated(query.page, query.limit);
  }
}
