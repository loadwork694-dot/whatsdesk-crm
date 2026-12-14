import axios from 'axios';

const configured = () => Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);

export async function sendWhatsAppText(to, body) {
  if (!configured()) {
    console.info(`[WhatsDesk mock] Queued message for ${to} (${body.length} characters)`);
    return { status: 'mocked', messageId: `mock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` };
  }

  const version = process.env.WHATSAPP_API_VERSION || 'v21.0';
  const url = `https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  try {
    const response = await axios.post(url, {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'text',
      text: { body }
    }, {
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}` },
      timeout: 15000
    });
    return { status: 'sent', messageId: response.data.messages?.[0]?.id || '' };
  } catch (error) {
    const detail = error.response?.data?.error?.message || error.message;
    throw new Error(`WhatsApp send failed: ${detail}`);
  }
}
