import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  SendEmailDto,
  SendEmailResponse,
  sendEmailSchema,
} from '@autoemail/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { MailService } from './mail.service';

@Controller('emails')
export class MailController {
  constructor(private readonly mailService: MailService) {}

  @Post('send')
  @HttpCode(HttpStatus.OK)
  send(
    @Body(new ZodValidationPipe(sendEmailSchema)) dto: SendEmailDto,
  ): Promise<SendEmailResponse> {
    return this.mailService.sendEmails(dto);
  }
}
