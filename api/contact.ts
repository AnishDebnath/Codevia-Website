function escapeHtml(str: string) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ponytail: zero-dependency Vercel serverless function calling Resend REST API directly via env vars
export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON body.' });
    }
  }

  const { name, email, message } = body || {};
  if (!name?.trim() || !email?.trim() || !message?.trim()) {
    return res.status(400).json({ error: 'Name, email, and message are required.' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.CONTACT_TO_EMAIL;
  const fromEmail = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !toEmail || !fromEmail) {
    return res.status(500).json({ error: 'Server email configuration is missing.' });
  }

  const cleanName = name.trim();
  const cleanEmail = email.trim();
  const cleanMessage = message.trim();

  const html = `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f6fa;padding:32px 16px;color:#111827;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e9e5ff;box-shadow:0 8px 24px rgba(0,5,52,0.06);">
      <div style="height:4px;background:linear-gradient(90deg,#0127F2,#6E0CF8,#FF0485,#FD4918,#FFC802);"></div>
      <div style="padding:28px 28px 24px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#6E0CF8;">Codevia Contact Form</p>
        <h2 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#000534;">New Project Enquiry</h2>

        <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:14px;">
          <tr>
            <td style="padding:8px 0;color:#6b7280;width:80px;vertical-align:top;">Name</td>
            <td style="padding:8px 0;font-weight:600;color:#000534;">${escapeHtml(cleanName)}</td>
          </tr>
          <tr>
            <td style="padding:8px 0;color:#6b7280;vertical-align:top;">Email</td>
            <td style="padding:8px 0;"><a href="mailto:${escapeHtml(cleanEmail)}" style="color:#0127F2;text-decoration:none;font-weight:600;">${escapeHtml(cleanEmail)}</a></td>
          </tr>
        </table>

        <div style="background:#f8f7ff;border:1px solid #ede9fe;border-radius:12px;padding:16px;margin-bottom:24px;">
          <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#6b7280;">Message</p>
          <p style="margin:0;font-size:14px;line-height:1.6;color:#1f2937;white-space:pre-wrap;">${escapeHtml(cleanMessage)}</p>
        </div>

        <a href="mailto:${escapeHtml(cleanEmail)}?subject=${encodeURIComponent(`Re: Your Project Enquiry with Codevia`)}" style="display:inline-block;background:#1F232B;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;padding:11px 22px;border-radius:999px;">Reply to ${escapeHtml(cleanName)}</a>
      </div>
    </div>
  </div>`;

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      reply_to: cleanEmail,
      subject: `New Project Enquiry from ${cleanName}`,
      html,
      text: `Name: ${cleanName}\nEmail: ${cleanEmail}\n\nMessage:\n${cleanMessage}`,
    }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => null);
    return res.status(502).json({
      error: errData?.message || 'Failed to send email.',
    });
  }

  return res.status(200).json({ ok: true });
}
