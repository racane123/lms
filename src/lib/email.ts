import "server-only";

export async function sendEmail(msg: { to: string; subject: string; text: string }) {
  console.log(`[email → ${msg.to}] ${msg.subject}\n${msg.text}`);
}
