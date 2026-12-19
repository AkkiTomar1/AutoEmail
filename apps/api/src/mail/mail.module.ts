import { Module } from '@nestjs/common';
import { TemplatesModule } from '../templates/templates.module';
import { LogsModule } from '../logs/logs.module';
import { MailController } from './mail.controller';
import { MailService } from './mail.service';

@Module({
  imports: [TemplatesModule, LogsModule],
  controllers: [MailController],
  providers: [MailService],
})
export class MailModule {}
