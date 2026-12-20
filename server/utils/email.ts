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

/** Tells the shop owner about something that needs a person (NUXT_ADMIN_EMAIL). */
export async function notifyAdmin(subject: string, text: string): Promise<void> {
  const { adminEmail } = useRuntimeConfig()
  console.warn(`[admin] ${subject}\n${text}`)
  if (adminEmail) await sendMail({ to: adminEmail, subject: `[betweentwoorbits] ${subject}`, text, html: `<pre>${esc(text)}</pre>` }).catch(() => {})
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** One simple, quiet layout for every customer mail. */
function layout(lines: string[], caption: string, button?: { href: string; text: string }, fine?: string): string {
  return `<!doctype html><html><body style="margin:0;padding:32px 20px;background:#faf8ff;color:#3a2f5c;font-family:Georgia,serif">
<div style="max-width:520px;margin:0 auto">
${lines.map((l, i) => `<p style="font-size:${i ? 16 : 22}px;margin:0 0 16px">${esc(l)}</p>`).join('\n')}
<p style="font-size:16px;color:#6f6596;margin:0 0 28px">${esc(caption)}</p>
${button ? `<p style="margin:0 0 28px"><a href="${esc(button.href)}" style="display:inline-block;background:#4b3a78;color:#faf8ff;padding:12px 22px;border-radius:999px;text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-size:15px">${esc(button.text)}</a></p>` : ''}
${fine ? `<p style="font-size:14px;color:#6f6596;font-family:Helvetica,Arial,sans-serif">${esc(fine)}</p>` : ''}
<p style="font-size:14px;color:#6f6596;font-style:italic;margin-top:32px">between two orbits</p>
</div></body></html>`
}

export function downloadMail(to: string, link: string, caption: string, days: number): Mail {
  const fine = `The link works for ${days} days. After that we delete the files and your birthday from our records.`
  return {
    to,
    subject: 'Your drawing is ready',
    text: ['Your drawing is ready.', '', caption, '', `Download the print file (PNG and PDF): ${link}`, '', fine, '', 'between two orbits'].join('\n'),
    html: layout(['Your drawing is ready.'], caption, { href: link, text: 'Download your print file' }, fine),
  }
}

export function printOrderedMail(to: string, what: string, caption: string, days: [number, number]): Mail {
  const lines = ['Your print is being made.', `${what}. It is printed for you and usually arrives in ${days[0]} to ${days[1]} working days.`]
  const fine = 'We email you again with tracking when it ships.'
  return {
    to,
    subject: 'Your print is being made',
    text: [...lines, '', caption, '', fine, '', 'between two orbits'].join('\n'),
    html: layout(lines, caption, undefined, fine),
  }
}

export function printShippedMail(to: string, caption: string, tracking: { url?: string; number?: string; carrier?: string }): Mail {
  const via = tracking.carrier ? ` with ${tracking.carrier}` : ''
  const lines = ['Your print is on its way.', `It left the printer today${via}.${tracking.number ? ` Tracking number: ${tracking.number}.` : ''}`]
  return {
    to,
    subject: 'Your print is on its way',
    text: [...lines, '', caption, '', tracking.url ? `Track it: ${tracking.url}` : '', '', 'between two orbits'].join('\n'),
    html: layout(lines, caption, tracking.url ? { href: tracking.url, text: 'Track your print' } : undefined),
  }
}
