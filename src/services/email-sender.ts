export function formatEmailSender(value: string) {
  const sender = value.trim();
  return sender.includes('<') ? sender : `OurLore <${sender}>`;
}
