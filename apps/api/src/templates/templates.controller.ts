import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import {
  CreateTemplateDto,
  TemplateDto,
  UpdateTemplateDto,
  createTemplateSchema,
  updateTemplateSchema,
} from '@autoemail/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { TemplatesService } from './templates.service';

@Controller('templates')
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Get()
  findAll(): Promise<TemplateDto[]> {
    return this.templatesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string): Promise<TemplateDto> {
    return this.templatesService.findOne(id);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createTemplateSchema)) dto: CreateTemplateDto,
  ): Promise<TemplateDto> {
    return this.templatesService.create(dto);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateTemplateSchema)) dto: UpdateTemplateDto,
  ): Promise<TemplateDto> {
    return this.templatesService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string): Promise<{ deleted: true; id: string }> {
    return this.templatesService.remove(id);
  }
}
