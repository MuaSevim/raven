import { Injectable, Logger } from '@nestjs/common';

const escapeHtml = (v: string) =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Transactional email through Resend's HTTP API (no SDK needed).
 * Sending is best effort: a mail failure is logged and never fails the request that triggered it.
 * Without RESEND_API_KEY (e.g. local dev) emails are skipped.
 */
@Injectable()
export class MailService {
  private readonly log = new Logger(MailService.name);

  private get from() {
    return process.env.MAIL_FROM ?? 'Raven <noreply@send.rastos.com.tr>';
  }

  /** Sends one email and reports whether Resend accepted it. Never throws. */
  async sendAndWait(to: string | null | undefined, subject: string, bodyHtml: string): Promise<boolean> {
    const key = process.env.RESEND_API_KEY;
    if (!key || !to) return false;
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: this.from, to, subject, html: this.layout(subject, bodyHtml) }),
      });
      if (!res.ok) this.log.warn(`Resend rejected email "${subject}": ${res.status} ${await res.text()}`);
      return res.ok;
    } catch (err: any) {
      this.log.warn(`Email "${subject}" failed: ${err?.message ?? err}`);
      return false;
    }
  }

  /** Fire-and-forget. */
  send(to: string | null | undefined, subject: string, bodyHtml: string): void {
    void this.sendAndWait(to, subject, bodyHtml);
  }

  /** The 6-digit sign-up code. Awaited, because without it the user cannot continue. */
  verificationCode(to: string, code: string): Promise<boolean> {
    return this.sendAndWait(
      to,
      `${code} is your Raven code`,
      `<p>Your Raven verification code is</p>
       <p style="font-size:34px;font-weight:700;letter-spacing:8px;margin:16px 0">${escapeHtml(code)}</p>
       <p>It expires in 10 minutes. If you did not create a Raven account, you can ignore this email.</p>`,
    );
  }

  welcome(to: string, firstName?: string | null) {
    const name = escapeHtml(firstName?.trim() || 'there');
    this.send(
      to,
      'Welcome to Raven',
      `<p>Hi ${name},</p>
       <p>Your Raven account is ready. Send a package with someone already travelling that way, or earn on your next trip.</p>
       <p>Before you can post or carry a delivery, verify your identity in the app: <b>Settings → Identity verification</b>.</p>`,
    );
  }

  offerReceived(to: string | null | undefined, courierName: string, route: string) {
    this.send(
      to,
      'Someone offered to carry your package',
      `<p><b>${escapeHtml(courierName)}</b> offered to carry your package <b>${escapeHtml(route)}</b>.</p>
       <p>Open Raven to read the message and accept the offer.</p>`,
    );
  }

  offerAccepted(to: string | null | undefined, senderName: string, route: string) {
    this.send(
      to,
      'Your offer was accepted',
      `<p><b>${escapeHtml(senderName)}</b> accepted your offer to carry the package <b>${escapeHtml(route)}</b>.</p>
       <p>Open the chat in Raven to agree on the handover. Remember to pay each other directly; Raven takes no fee.</p>`,
    );
  }

  private layout(title: string, body: string) {
    return `<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111">
<div style="max-width:480px;margin:0 auto;padding:24px">
  <div style="font-size:20px;font-weight:700;letter-spacing:1px;margin-bottom:16px">Raven</div>
  <div style="background:#fff;border-radius:12px;padding:24px;line-height:1.5;font-size:15px">
    <h2 style="margin:0 0 12px;font-size:18px">${escapeHtml(title)}</h2>
    ${body}
  </div>
  <div style="color:#888;font-size:12px;margin-top:16px">Raven · Questions? Write to info@rastos.com.tr</div>
</div></body></html>`;
  }
}
