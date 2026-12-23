import type { EnquiryRow } from '../db/types';

export function formatWhatsAppEnquiryMessage(enquiry: Pick<
  EnquiryRow,
  'name' | 'phone' | 'email' | 'project_type' | 'message' | 'created_at'
>): string {
  const dateStr =
    typeof enquiry.created_at === 'string'
      ? enquiry.created_at.slice(0, 10)
      : new Date().toISOString().slice(0, 10);

  return [
    '🏗️ SHREE DATTA CONSTRUCTIONS',
    '📩 NEW PROJECT ENQUIRY',
    '',
    '━━━━━━━━━━━━━━',
    '',
    `👤 Name: ${enquiry.name || 'N/A'}`,
    `📞 Phone: ${enquiry.phone || 'N/A'}`,
    `📧 Email: ${enquiry.email || 'N/A'}`,
    `🏠 Project Type: ${enquiry.project_type || 'N/A'}`,
    '',
    '💬 Message:',
    enquiry.message || 'N/A',
    '',
    '📅 Date:',
    dateStr,
    '',
    '━━━━━━━━━━━━━━',
  ].join('\n');
}

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildClientWhatsAppReplyUrl(name: string, phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const recipient = digits.length === 10 ? `91${digits}` : digits;
  const text = `Hello ${name}, thank you for contacting Shree Datta Constructions.`;
  return `https://wa.me/${recipient}?text=${encodeURIComponent(text)}`;
}
