import nodemailer from 'nodemailer';

function readJsonBody(req: any): Promise<any> {
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(req.body);
  }
  if (typeof req.body === 'string') {
    return Promise.resolve(req.body ? JSON.parse(req.body) : {});
  }
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: any) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: any, statusCode: number, payload: any) {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode).json(payload);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function createTransporter() {
  const gmailUser = (process.env.GMAIL_USER || process.env.SMTP_USER || '').trim();
  const gmailPass = (process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS || '').trim();

  if (gmailUser && gmailPass) {
    if (process.env.SMTP_HOST) {
      return {
        fromUser: gmailUser,
        transporter: nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT) || 587,
          secure: process.env.SMTP_SECURE === 'true',
          auth: { user: gmailUser, pass: gmailPass },
        }),
      };
    }
    return {
      fromUser: gmailUser,
      transporter: nodemailer.createTransport({
        service: 'gmail',
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: { user: gmailUser, pass: gmailPass },
      }),
    };
  }
  return null;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default async function handler(req: any, res: any) {
  const origin = req.headers?.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const name = String(body?.name || '').trim();
    const businessName = String(body?.businessName || '').trim();
    const phone = String(body?.phone || '').trim();
    const email = String(body?.email || '').trim();
    const city = String(body?.city || '').trim();
    const plan = String(body?.plan || 'Mobile + Web Cloud').trim();
    const message = String(body?.message || '').trim();
    const source = String(body?.source || 'App').trim();
    const honeypot = String(body?.website || '').trim();

    if (honeypot) {
      sendJson(res, 200, { ok: true });
      return;
    }

    if (!name || !businessName || (!phone && !email)) {
      sendJson(res, 400, { error: 'Please fill in your Name, Business Name, and Phone or Email.' });
      return;
    }

    const toEmail = (process.env.CONTACT_EMAIL_TO || 'pratikmak2542@gmail.com').trim();
    const smtp = createTransporter();

    if (!smtp) {
      sendJson(res, 503, {
        error: 'Email service is not configured on the server yet. Please use the direct email option below.',
        fallbackAvailable: true,
      });
      return;
    }

    const subject = `[Universal Billing Inquiry] ${businessName} - ${name}`;
    const textBody = [
      'New Software Setup / Access Request',
      '--------------------------------------',
      `Name: ${name}`,
      `Business Name: ${businessName}`,
      `Phone / WhatsApp: ${phone || 'Not provided'}`,
      `Email: ${email || 'Not provided'}`,
      `City: ${city || 'Not provided'}`,
      `Interested Plan: ${plan}`,
      `Source: ${source}`,
      `Message: ${message || 'No additional message'}`,
      `Submitted: ${new Date().toISOString()}`,
    ].join('\n');

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background: #dc2626; color: #ffffff; padding: 16px 20px;">
          <h2 style="margin: 0; font-size: 18px;">New Software Access Inquiry</h2>
          <p style="margin: 4px 0 0; font-size: 12px; opacity: 0.9;">Universal Billing System (${escapeHtml(source)})</p>
        </div>
        <div style="padding: 20px; background: #ffffff; color: #1e293b; font-size: 14px;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="padding: 6px 0; color: #64748b; width: 140px;"><strong>Contact Name:</strong></td><td style="padding: 6px 0;">${escapeHtml(name)}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Business Name:</strong></td><td style="padding: 6px 0;"><strong>${escapeHtml(businessName)}</strong></td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Phone / WhatsApp:</strong></td><td style="padding: 6px 0;">${escapeHtml(phone || 'Not provided')}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Email:</strong></td><td style="padding: 6px 0;">${escapeHtml(email || 'Not provided')}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>City / Location:</strong></td><td style="padding: 6px 0;">${escapeHtml(city || 'Not provided')}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Preferred Edition:</strong></td><td style="padding: 6px 0;">${escapeHtml(plan)}</td></tr>
          </table>
          ${message ? `<div style="margin-top: 14px; padding: 12px; background: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0;"><strong style="font-size: 12px; color: #475569; text-transform: uppercase;">Message:</strong><p style="margin: 6px 0 0; white-space: pre-wrap;">${escapeHtml(message)}</p></div>` : ''}
        </div>
      </div>
    `;

    await smtp.transporter.sendMail({
      from: `"Universal Billing Inquiries" <${smtp.fromUser}>`,
      to: toEmail,
      ...(email ? { replyTo: email } : {}),
      subject,
      text: textBody,
      html: htmlBody,
    });

    sendJson(res, 200, { ok: true });
  } catch (err: any) {
    console.error('[api/contact] Error:', err);
    sendJson(res, 500, {
      error: 'Unable to send inquiry right now. You can email pratikmak2542@gmail.com directly below.',
      fallbackAvailable: true,
    });
  }
}
