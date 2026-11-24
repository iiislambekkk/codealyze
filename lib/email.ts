import "server-only";

export async function sendEmail(to: string, subject: string, text: string) {
  const key = process.env.BREVO_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!key || !from) throw new Error("Brevo is not configured");
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { email: from, name: "Codalyze" }, to: [{ email: to }], subject, textContent: text }),
  });
  if (!response.ok) throw new Error(`Brevo rejected email (${response.status})`);
}
