import { createClient } from "npm:@supabase/supabase-js@2.118.0";

const hostEmail = "doorvi.s.sahu@gmail.com";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: cors });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const token = /^Bearer (\S+)$/i.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (!token) return json({ error: "Sign in to report an issue." }, 401);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await db.auth.getUser(token);
  if (authError || !user || user.is_anonymous) return json({ error: "Sign in to report an issue." }, 401);

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : "";
  const message = typeof body?.description === "string" ? body.description.trim() : "";
  if (!uuid.test(id) || !message || message.length > 2000) {
    return json({ error: "Enter an issue description of up to 2,000 characters." }, 400);
  }

  const { data: saved, error: saveError } = await db.rpc("save_profile_issue", {
    report_id: id, reporter_id: user.id, message,
  });
  if (saveError) return json({ error: "The report could not be saved. Please try again." }, 500);
  if (!saved) return json({ error: "You can submit up to five reports an hour. Please try again later." }, 429);

  const key = Deno.env.get("RESEND_API_KEY");
  const sender = Deno.env.get("ISSUE_REPORT_FROM_EMAIL");
  if (!key || !sender) return json({ id, emailSent: false }, 201);

  try {
    const { data: stored, error: lookupError } = await db.from("profile_issue_reports")
      .select("notified_at").eq("id", id).eq("user_id", user.id).single();
    if (lookupError) throw lookupError;
    if (stored.notified_at) return json({ id, emailSent: true });

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key": "aorta-profile-issue/" + id,
      },
      body: JSON.stringify({
        from: sender,
        to: [hostEmail],
        subject: "New AORTA issue report",
        text: "Report ID: " + id + "\n\n" + message,
      }),
    });
    if (!response.ok) {
      console.error("Issue report email rejected with HTTP status", response.status);
      return json({ id, emailSent: false }, 201);
    }
    const { error: updateError } = await db.from("profile_issue_reports")
      .update({ notified_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id);
    if (updateError) console.error("Could not update the issue notification timestamp.");
    return json({ id, emailSent: true }, 201);
  } catch {
    console.error("Issue report email could not be completed.");
    return json({ id, emailSent: false }, 201);
  }
});
