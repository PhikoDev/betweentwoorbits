interface Mail {
  to: string
  subject: string
  text: string
  html: string
}

/** Sends through Resend. Without an API key (development) the mail is printed instead. */
export async function sendMail(mail: Mail): Promise<void> {
  const { resendApiKey, emailFrom } = useRuntimeConfig()
  if (!resendApiKey) {
    console.info(`[mail, not sent: no NUXT_RESEND_API_KEY]\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}`)
    return
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${resendApiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: emailFrom, to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html }),
  })
  if (!res.ok) throw new Error(`Resend answered ${res.status}: ${await res.text()}`)
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export function downloadMail(to: string, link: string, caption: string, days: number): Mail {
  const text = [
    'Your drawing is ready.',
    '',
    caption,
    '',
    `Download the print file (PNG and PDF): ${link}`,
    '',
    `The link works for ${days} days. After that we delete the files and your birthday from our records.`,
    '',
    'between two orbits',
  ].join('\n')
  const html = `<!doctype html><html><body style="margin:0;padding:32px 20px;background:#faf8ff;color:#3a2f5c;font-family:Georgia,serif">
<div style="max-width:520px;margin:0 auto">
<p style="font-size:22px;margin:0 0 16px">Your drawing is ready.</p>
<p style="font-size:16px;color:#6f6596;margin:0 0 28px">${esc(caption)}</p>
<p style="margin:0 0 28px"><a href="${esc(link)}" style="display:inline-block;background:#4b3a78;color:#faf8ff;padding:12px 22px;border-radius:999px;text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-size:15px">Download your print file</a></p>
<p style="font-size:14px;color:#6f6596;font-family:Helvetica,Arial,sans-serif">The link works for ${days} days. After that we delete the files and your birthday from our records.</p>
<p style="font-size:14px;color:#6f6596;font-style:italic;margin-top:32px">between two orbits</p>
</div></body></html>`
  return { to, subject: 'Your drawing is ready', text, html }
}
