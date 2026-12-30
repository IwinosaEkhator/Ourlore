import { mkdir, writeFile } from 'node:fs/promises';

const folder = new URL('../supabase/email-templates/', import.meta.url);
const link = '{{ .ConfirmationURL }}';
const specs = {
  confirmation: ['Confirm your email address', 'One last step.', 'Confirm your email address to join your friends in OurLore.', 'Confirm my email', link, 'If you did not create an account, you can ignore this email.'],
  recovery: ['Reset your password', 'Find your way back.', 'Choose a new password for your OurLore account.', 'Reset my password', link, 'If you did not request this, you can ignore this email. Your password has not changed.'],
  invite: ['You are invited to OurLore', 'There is a place for you.', 'Someone invited you to share their stories on OurLore.', 'Accept invitation', link, 'If you were not expecting this invitation, you can ignore this email.'],
  magic_link: ['Your OurLore sign-in link', 'Come on in.', 'Use this link to sign in to OurLore.', 'Sign in', link, 'If you did not request this, you can ignore this email.'],
  email_change: ['Confirm your new email address', 'A new address for our stories.', 'Confirm {{ .NewEmail }} as the new email address for your OurLore account.', 'Confirm new email', link, 'If you did not request this change, you can ignore this email.'],
  reauthentication: ['Your OurLore verification code', 'Just checking it is you.', 'Enter this code to confirm a sensitive account change.', null, null, 'Never share this code with anyone.'],
  password_changed_notification: ['Your password was changed', 'Your password changed.', 'The password for your OurLore account was recently changed.', null, null, 'If this was not you, reset your password and secure your email account.'],
  email_changed_notification: ['Your email address was changed', 'Your email changed.', 'The email address for your OurLore account changed from {{ .OldEmail }} to {{ .Email }}.', null, null, 'If this was not you, secure your account and contact the group owner.'],
  phone_changed_notification: ['Your phone number was changed', 'Your phone number changed.', 'The phone number on your account changed from {{ .OldPhone }} to {{ .Phone }}.', null, null, 'If this was not you, secure your account and contact the group owner.'],
  mfa_factor_enrolled_notification: ['A verification method was added', 'A new security step.', 'A {{ .FactorType }} verification method was added to your OurLore account.', null, null, 'If this was not you, secure your account and contact the group owner.'],
  mfa_factor_unenrolled_notification: ['A verification method was removed', 'A security step was removed.', 'A {{ .FactorType }} verification method was removed from your OurLore account.', null, null, 'If this was not you, secure your account and contact the group owner.'],
  identity_linked_notification: ['A sign-in method was linked', 'A new way to sign in.', 'A {{ .Provider }} sign-in method was linked to your OurLore account.', null, null, 'If this was not you, secure your account and contact the group owner.'],
  identity_unlinked_notification: ['A sign-in method was removed', 'A sign-in method changed.', 'A {{ .Provider }} sign-in method was removed from your OurLore account.', null, null, 'If this was not you, secure your account and contact the group owner.'],
};

function html([, title, description, button, url, note], name) {
  const callToAction = button && url
    ? `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#a35d41" style="border-radius:5px"><a href="${url}" style="display:inline-block;padding:16px 25px;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;text-decoration:none">${button}</a></td></tr></table><p style="margin:28px 0 8px;color:#625f57;font-size:13px;line-height:1.6">If the button does not work, copy this link:</p><p style="margin:0;overflow-wrap:anywhere;word-break:break-all;font-size:12px;line-height:1.6"><a href="${url}" style="color:#a35d41">${url}</a></p>`
    : name === 'reauthentication'
      ? '<p style="display:inline-block;margin:4px 0 0;padding:15px 22px;background:#f7f2e9;border:1px solid #e6dccc;border-radius:5px;font-family:Arial,Helvetica,sans-serif;font-size:28px;letter-spacing:6px;font-weight:bold">{{ .Token }}</p>'
      : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | OurLore</title></head>
<body style="margin:0;padding:0;background:#f7f2e9;color:#172321;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${description}</div>
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:#f7f2e9"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px">
<tr><td style="padding:0 4px 20px;font-family:Georgia,serif;font-size:30px;font-weight:bold;letter-spacing:-2px">ourlore<span style="color:#a35d41">.</span></td></tr>
<tr><td style="background:#172b22;padding:44px 36px;color:#fffaf1;border-radius:8px 8px 0 0"><p style="margin:0 0 18px;color:#e2ad8b;font-size:11px;font-weight:bold;letter-spacing:3px">THE GOOD DAYS ARE BETTER TOGETHER</p><h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:40px;font-weight:normal;line-height:1.13">${title}</h1></td></tr>
<tr><td style="padding:36px;background:#fffaf1;border:1px solid #e6dccc;border-top:0;border-radius:0 0 8px 8px"><p style="margin:0 0 28px;color:#444a43;font-size:16px;line-height:1.65">${description}</p>${callToAction}<p style="margin:28px 0 0;color:#625f57;font-size:13px;line-height:1.6">${note}</p></td></tr>
<tr><td style="padding:24px 4px;color:#6a7067;font-size:12px;line-height:1.6">Life happens. Memories stay.<br>OurLore</td></tr>
</table></td></tr></table></body></html>
`;
}

await mkdir(folder, { recursive: true });
for (const [name, spec] of Object.entries(specs)) {
  await writeFile(new URL(`${name}.html`, folder), html(spec, name));
}
await writeFile(new URL('subjects.json', folder), JSON.stringify(Object.fromEntries(Object.entries(specs).map(([key, value]) => [key, value[0]])), null, 2) + '\n');
