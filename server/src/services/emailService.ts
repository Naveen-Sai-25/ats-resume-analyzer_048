export interface ContactEmailPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface EmailSendResult {
  delivered: boolean;
  mode: 'resend' | 'unconfigured' | 'failed';
  warning?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isContactEmailConfigured(): boolean {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const receiver = (process.env.CONTACT_RECEIVER_EMAIL || '').trim();
  return apiKey.length > 8 && receiver.includes('@');
}

export async function sendContactEmail(payload: ContactEmailPayload): Promise<EmailSendResult> {
  if (!isContactEmailConfigured()) {
    console.warn(
      '[email] Contact form email delivery is not configured. Set RESEND_API_KEY, CONTACT_RECEIVER_EMAIL, and optionally EMAIL_FROM in your backend environment.'
    );
    return {
      delivered: false,
      mode: 'unconfigured',
      warning: 'Your message was saved safely, but direct email delivery is not configured on the server yet.',
    };
  }

  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const toEmail = (process.env.CONTACT_RECEIVER_EMAIL || '').trim();
  const fromEmail =
    (process.env.EMAIL_FROM || '').trim() || 'ATS Resume Analyzer <onboarding@resend.dev>';

  const html = `
    <div style="font-family: Arial, sans-serif; color: #1e293b; line-height: 1.6; max-width: 600px;">
      <h2 style="margin: 0 0 12px; color: #1d4ed8;">New Contact Form Message</h2>
      <p style="margin: 4px 0;"><strong>Name:</strong> ${escapeHtml(payload.name)}</p>
      <p style="margin: 4px 0;"><strong>Email:</strong> ${escapeHtml(payload.email)}</p>
      <p style="margin: 4px 0;"><strong>Subject:</strong> ${escapeHtml(payload.subject)}</p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 16px 0;" />
      <p style="white-space: pre-wrap; margin: 0;">${escapeHtml(payload.message)}</p>
    </div>
  `;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: payload.email,
        subject: `[ATS Resume Analyzer] ${payload.subject}`,
        html,
        text: `From: ${payload.name} <${payload.email}>\nSubject: ${payload.subject}\n\n${payload.message}`,
      }),
    });
    clearTimeout(timer);

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      console.error('[email] Resend API rejected contact email:', resp.status, errText.slice(0, 300));
      return {
        delivered: false,
        mode: 'failed',
        warning: 'Your message was saved, though email forwarding failed temporarily.',
      };
    }

    return { delivered: true, mode: 'resend' };
  } catch (err) {
    console.error('[email] Error sending contact email:', err instanceof Error ? err.message : err);
    return {
      delivered: false,
      mode: 'failed',
      warning: 'Your message was saved, though email forwarding encountered a network error.',
    };
  }
}
