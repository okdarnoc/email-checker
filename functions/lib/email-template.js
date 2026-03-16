/**
 * Styled HTML email template for daily test emails.
 */

export function buildEmailHTML({ accountName, accountEmail, recipientEmail, dateString }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Daily Email Test - ${accountName}</title>
</head>
<body style="margin:0;padding:0;background-color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0f172a;">
    <tr>
      <td align="center" style="padding:24px 16px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

          <!-- Hero Banner -->
          <tr>
            <td style="background:linear-gradient(135deg,#1e3a5f 0%,#2d1b69 100%);border-radius:12px 12px 0 0;padding:32px 40px;text-align:center;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <div style="width:56px;height:56px;background:rgba(59,130,246,0.2);border-radius:50%;display:inline-block;line-height:56px;font-size:28px;">
                      &#9993;
                    </div>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-top:16px;">
                    <h1 style="margin:0;color:#f8fafc;font-size:22px;font-weight:700;letter-spacing:-0.5px;">
                      Tech IT Easy
                    </h1>
                    <p style="margin:4px 0 0;color:#94a3b8;font-size:13px;text-transform:uppercase;letter-spacing:1.5px;">
                      Email Delivery Test
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Status Badge -->
          <tr>
            <td style="background-color:#1e293b;padding:24px 40px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <span style="display:inline-block;background-color:#14532d;color:#4ade80;padding:6px 16px;border-radius:20px;font-size:13px;font-weight:600;">
                      &#10003; DELIVERED SUCCESSFULLY
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="background-color:#1e293b;padding:24px 40px;">
              <p style="margin:0 0 20px;color:#e2e8f0;font-size:15px;line-height:1.6;">
                This is an automated daily email delivery test confirming that
                <strong style="color:#60a5fa;">${accountEmail}</strong>
                can successfully send emails.
              </p>

              <!-- Info Card -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0f172a;border-radius:8px;border:1px solid #334155;">
                <tr>
                  <td style="padding:20px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding:8px 0;border-bottom:1px solid #1e293b;">
                          <span style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:1px;">Sender Account</span><br>
                          <span style="color:#f1f5f9;font-size:14px;font-weight:500;">${accountName}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:8px 0;border-bottom:1px solid #1e293b;">
                          <span style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:1px;">From</span><br>
                          <span style="color:#f1f5f9;font-size:14px;font-weight:500;">${accountEmail}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:8px 0;border-bottom:1px solid #1e293b;">
                          <span style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:1px;">To</span><br>
                          <span style="color:#f1f5f9;font-size:14px;font-weight:500;">${recipientEmail}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:8px 0;border-bottom:1px solid #1e293b;">
                          <span style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:1px;">Timestamp (GMT+8)</span><br>
                          <span style="color:#f1f5f9;font-size:14px;font-weight:500;">${dateString}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:8px 0;">
                          <span style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:1px;">Timezone</span><br>
                          <span style="color:#f1f5f9;font-size:14px;font-weight:500;">Asia/Hong_Kong (GMT+8)</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#1e293b;padding:20px 40px 28px;border-radius:0 0 12px 12px;border-top:1px solid #334155;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <p style="margin:0;color:#475569;font-size:12px;line-height:1.5;">
                      This is an automated test email from
                      <strong style="color:#64748b;">Tech IT Easy Email Checker</strong>
                    </p>
                    <p style="margin:4px 0 0;color:#334155;font-size:11px;">
                      Powered by Cloudflare Pages &bull; Gmail API &bull; D1
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
