/** WhatsApp del administrador (opcional): NEXT_PUBLIC_SUPPORT_WHATSAPP=5491122334455 */
export const supportWhatsapp = (process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || '').replace(/\D/g, '');

export function supportLink(message: string) {
  return supportWhatsapp ? `https://wa.me/${supportWhatsapp}?text=${encodeURIComponent(message)}` : null;
}
