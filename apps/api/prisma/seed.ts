import { PrismaClient } from '@prisma/client';
import { extractTemplateVariables } from '@autoemail/shared';

const prisma = new PrismaClient();

const wrapLayout = (accentColor: string, badge: string, content: string): string => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${badge}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6f9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;box-shadow:0 4px 12px rgba(0,0,0,0.04);">
          <tr>
            <td style="background-color:${accentColor};padding:24px 32px;">
              <span style="display:inline-block;background-color:rgba(255,255,255,0.2);color:#ffffff;font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;padding:4px 10px;border-radius:999px;">
                ${badge}
              </span>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${content}
            </td>
          </tr>
          <tr>
            <td style="background-color:#f9fafb;padding:20px 32px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;text-align:center;">
              Sent via AutoEmail &middot; Please reply if you have any questions.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

const templates = [
  {
    name: 'Welcome',
    subject: 'Welcome to {{company}}, {{name}}!',
    htmlBody: wrapLayout(
      '#2563eb',
      'Welcome',
      `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.3;color:#111827;">Hi {{name}}, welcome aboard!</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
  We're thrilled to have you join <strong>{{company}}</strong>. {{message}}
</p>
<table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0;">
  <tr>
    <td style="border-radius:8px;background-color:#2563eb;">
      <a href="{{actionUrl}}" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
        Get Started
      </a>
    </td>
  </tr>
</table>
<p style="margin:0;font-size:14px;color:#6b7280;">
  Cheers,<br />The {{company}} Team
</p>`,
    ),
  },
  {
    name: 'Announcement',
    subject: '{{title}}',
    htmlBody: wrapLayout(
      '#7c3aed',
      'Announcement',
      `<h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:#111827;">{{title}}</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">Hi {{name}},</p>
<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#374151;">{{message}}</p>
<div style="background-color:#f5f3ff;border-left:4px solid #7c3aed;padding:14px 16px;border-radius:6px;margin-bottom:20px;">
  <p style="margin:0;font-size:14px;color:#4c1d95;">
    <strong>Effective date:</strong> {{date}}
  </p>
</div>
<p style="margin:0;font-size:14px;color:#6b7280;">Thanks for staying in the loop!</p>`,
    ),
  },
  {
    name: 'Reminder',
    subject: 'Reminder: {{event}} on {{dueDate}}',
    htmlBody: wrapLayout(
      '#d97706',
      'Reminder',
      `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.3;color:#111827;">Friendly reminder, {{name}}</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
  This is a quick reminder about <strong>{{event}}</strong>.
</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#fffbeb;border:1px solid #fde68a;border-radius:8px;margin-bottom:20px;">
  <tr>
    <td style="padding:16px 20px;font-size:14px;color:#92400e;">
      <strong>Date / Deadline:</strong> {{dueDate}}
    </td>
  </tr>
</table>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">{{message}}</p>
<p style="margin:0;font-size:14px;color:#6b7280;">Reach out if you need to reschedule or have questions.</p>`,
    ),
  },
  {
    name: 'Invoice',
    subject: 'Invoice {{invoiceNumber}} — {{amount}} due {{dueDate}}',
    htmlBody: wrapLayout(
      '#059669',
      'Invoice',
      `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.3;color:#111827;">Invoice {{invoiceNumber}}</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#374151;">
  Hi {{name}}, please find the summary of your invoice below.
</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5e7eb;border-radius:8px;border-collapse:collapse;margin-bottom:20px;">
  <tr style="background-color:#f9fafb;">
    <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#6b7280;border-bottom:1px solid #e5e7eb;">Invoice Number</td>
    <td style="padding:12px 16px;font-size:14px;font-weight:600;color:#111827;text-align:right;border-bottom:1px solid #e5e7eb;">{{invoiceNumber}}</td>
  </tr>
  <tr>
    <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#6b7280;border-bottom:1px solid #e5e7eb;">Due Date</td>
    <td style="padding:12px 16px;font-size:14px;color:#111827;text-align:right;border-bottom:1px solid #e5e7eb;">{{dueDate}}</td>
  </tr>
  <tr style="background-color:#ecfdf5;">
    <td style="padding:14px 16px;font-size:14px;font-weight:700;color:#065f46;">Amount Due</td>
    <td style="padding:14px 16px;font-size:18px;font-weight:700;color:#065f46;text-align:right;">{{amount}}</td>
  </tr>
</table>
<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">{{message}}</p>
<p style="margin:0;font-size:14px;color:#6b7280;">Thank you for your business!</p>`,
    ),
  },
  {
    name: 'Simple Plain Text',
    subject: '{{subject}}',
    htmlBody: `Hi {{name}},

{{message}}

Best regards,
{{senderName}}`,
  },
];

async function main(): Promise<void> {
  for (const tpl of templates) {
    const variables = extractTemplateVariables(tpl.subject, tpl.htmlBody);
    await prisma.template.upsert({
      where: { name: tpl.name },
      update: {
        subject: tpl.subject,
        htmlBody: tpl.htmlBody,
        variables: JSON.stringify(variables),
      },
      create: {
        name: tpl.name,
        subject: tpl.subject,
        htmlBody: tpl.htmlBody,
        variables: JSON.stringify(variables),
      },
    });
    console.log(`Seeded template: ${tpl.name} (vars: ${variables.join(', ')})`);
  }
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
