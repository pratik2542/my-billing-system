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
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeHeader(req: any, key: string): string {
  const val = req.headers?.[key];
  if (Array.isArray(val)) return String(val[0] || '');
  return String(val || '');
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
    const demoEmail = String(body?.demoEmail || 'demo@xlogik.net').trim();
    const device = String(body?.device || 'Unknown Device').trim();
    const browser = String(body?.browser || 'Unknown Browser').trim();
    const platform = String(body?.platform || 'Unknown').trim();
    const language = String(body?.language || 'Unknown').trim();
    const screen = String(body?.screen || 'Unknown').trim();
    const clientTimezone = String(body?.timezone || 'Unknown').trim();
    const referrer = String(body?.referrer || 'Direct').trim();
    const pageUrl = String(body?.pageUrl || 'https://billing.xlogik.net/').trim();
    const userAgent = String(body?.userAgent || safeHeader(req, 'user-agent') || 'Unknown').trim();

    // Server-side IP & Geo headers (populated by Vercel Edge / Reverse Proxy)
    const forwardedFor = safeHeader(req, 'x-forwarded-for');
    const ip = (forwardedFor.split(',')[0] || safeHeader(req, 'x-real-ip') || 'Unknown').trim();

    // Support lightweight IP lookup mode before/during demo login check
    if (body?.action === 'getIp') {
      sendJson(res, 200, { ok: true, ip });
      return;
    }
    const city = decodeURIComponent(safeHeader(req, 'x-vercel-ip-city') || '') || 'Unknown';
    const region = safeHeader(req, 'x-vercel-ip-country-region') || 'Unknown';
    const country = safeHeader(req, 'x-vercel-ip-country') || 'Unknown';
    const latitude = safeHeader(req, 'x-vercel-ip-latitude') || '';
    const longitude = safeHeader(req, 'x-vercel-ip-longitude') || '';
    const serverTimezone = safeHeader(req, 'x-vercel-ip-timezone') || '';

    const locationParts = [city, region, country].filter(p => p && p !== 'Unknown');
    const locationStr = locationParts.length > 0 ? locationParts.join(', ') : 'Unknown';
    const coordsStr = latitude && longitude ? `${latitude}, ${longitude}` : 'Not available';
    const loginTime = new Date().toISOString();

    const toEmail = (process.env.CONTACT_EMAIL_TO || 'pratikmak2542@gmail.com').trim();
    const smtp = createTransporter();

    if (!smtp) {
      sendJson(res, 200, { ok: false, skipped: 'SMTP not configured' });
      return;
    }

    const subject = `[Demo Login] ${locationStr} (${ip}) — Universal Billing System`;
    const textBody = [
      'New Visitor Logged Into Demo Account',
      '------------------------------------',
      `Demo Account: ${demoEmail}`,
      `Login Time (UTC): ${loginTime}`,
      `IP Address: ${ip}`,
      `Location: ${locationStr}`,
      `Coordinates: ${coordsStr}`,
      `Timezone: ${serverTimezone || clientTimezone}`,
      `Device / OS: ${device}`,
      `Browser: ${browser}`,
      `Platform: ${platform}`,
      `Screen: ${screen}`,
      `Language: ${language}`,
      `Referrer: ${referrer}`,
      `Page URL: ${pageUrl}`,
      `User-Agent: ${userAgent}`,
    ].join('\n');

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background: #1e293b; color: #ffffff; padding: 16px 20px;">
          <h2 style="margin: 0; font-size: 17px;">New Demo Account Login</h2>
          <p style="margin: 4px 0 0; font-size: 12px; color: #cbd5e1;">Universal Billing System &bull; ${escapeHtml(demoEmail)}</p>
        </div>
        <div style="padding: 20px; background: #ffffff; color: #1e293b; font-size: 13px;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="padding: 6px 0; color: #64748b; width: 150px;"><strong>IP Address:</strong></td><td style="padding: 6px 0;"><code>${escapeHtml(ip)}</code></td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Location:</strong></td><td style="padding: 6px 0;"><strong>${escapeHtml(locationStr)}</strong></td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Coordinates:</strong></td><td style="padding: 6px 0;">${escapeHtml(coordsStr)}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Timezone:</strong></td><td style="padding: 6px 0;">${escapeHtml(serverTimezone || clientTimezone)}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Device / OS:</strong></td><td style="padding: 6px 0;">${escapeHtml(device)} (${escapeHtml(platform)})</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Browser:</strong></td><td style="padding: 6px 0;">${escapeHtml(browser)}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Screen:</strong></td><td style="padding: 6px 0;">${escapeHtml(screen)}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Language:</strong></td><td style="padding: 6px 0;">${escapeHtml(language)}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Referrer:</strong></td><td style="padding: 6px 0;">${escapeHtml(referrer)}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Page URL:</strong></td><td style="padding: 6px 0;">${escapeHtml(pageUrl)}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Login Time (UTC):</strong></td><td style="padding: 6px 0;">${escapeHtml(loginTime)}</td></tr>
          </table>
          <div style="margin-top: 12px; padding: 10px; background: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 11px; color: #475569; word-break: break-all;">
            <strong>User-Agent:</strong> ${escapeHtml(userAgent)}
          </div>
        </div>
      </div>
    `;

    await smtp.transporter.sendMail({
      from: `"Universal Billing Demo" <${smtp.fromUser}>`,
      to: toEmail,
      subject,
      text: textBody,
      html: htmlBody,
    });

    sendJson(res, 200, { ok: true });
  } catch (err: any) {
    console.error('[api/demo-login-notify] Error:', err);
    sendJson(res, 500, { ok: false, error: err?.message || 'Failed to send demo notification' });
  }
}
