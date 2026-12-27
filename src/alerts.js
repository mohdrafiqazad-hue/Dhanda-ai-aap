// Phone par alert (Telegram bot ke zariye, free).
export const alertsReady = () => Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);

export async function sendAlert(text) {
  if (!alertsReady()) throw new Error("Telegram set nahi hai. README ke 'Phone par alert' steps dekhein.");
  let res;
  try {
    res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // parse_mode jaan-boojh kar nahi: review ka text customer likhta hai, use sirf saada text rakhna hai
      body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: text.slice(0, 4000), link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error("Telegram tak nahi pahunch paaye, internet check karein."); // asli error me token wala URL aa sakta hai
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(`Telegram error ${res.status}: ${data.description || "message nahi gaya"}`);
  }
}
