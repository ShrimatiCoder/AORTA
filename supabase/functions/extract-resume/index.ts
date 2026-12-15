// Edge Function: extract-resume
// POST { resume_id } with the signed-in user's JWT. Downloads the user's file from the
// private `resumes` bucket, extracts text (no OCR), and updates the `resumes` row.
// Runs entirely as the caller (RLS applies); no service-role key is used.
import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import { ExtractionError, extractResumeText, wordCount } from "./extract.ts";

const MAX_BYTES = 5 * 1024 * 1024;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "Authentication required." }, 401);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } },
  );

  const { data: userData, error: userError } = await supabase.auth.getUser(
    authHeader.slice("Bearer ".length),
  );
  if (userError || !userData?.user) return json({ error: "Invalid or expired session." }, 401);

  let resumeId = "";
  try {
    resumeId = String((await req.json())?.resume_id ?? "");
  } catch { /* fall through */ }
  if (!UUID.test(resumeId)) return json({ error: "A valid resume_id is required." }, 400);

  // RLS guarantees the row belongs to the caller; the explicit filter is defence in depth.
  const { data: row, error: rowError } = await supabase
    .from("resumes")
    .select("id, user_id, storage_path, file_type")
    .eq("id", resumeId)
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (rowError) return json({ error: "Failed to load resume." }, 500);
  if (!row) return json({ error: "Resume not found." }, 404);

  const fail = async (message: string, status: number) => {
    await supabase.from("resumes").update({
      processing_status: "failed",
      extraction_status: "failed",
      error_message: message,
    }).eq("id", row.id);
    return json({ status: "failed", error: message }, status);
  };

  const { data: blob, error: dlError } = await supabase.storage.from("resumes").download(row.storage_path);
  if (dlError || !blob) return await fail("Could not read the uploaded file.", 500);
  if (blob.size > MAX_BYTES) return await fail("File exceeds 5 MB size limit.", 400);

  try {
    const text = await extractResumeText(new Uint8Array(await blob.arrayBuffer()), row.file_type);
    const { error: updError } = await supabase.from("resumes").update({
      extracted_text: text,
      extracted_snippet: text.slice(0, 200),
      word_count: wordCount(text),
      processing_status: "completed",
      extraction_status: text ? "completed" : "empty",
      error_message: text ? null : "No selectable text found (scanned PDFs are not supported yet).",
    }).eq("id", row.id);
    if (updError) return await fail("Failed to save extracted text.", 500);
    return json({ status: text ? "completed" : "empty", word_count: wordCount(text) });
  } catch (e) {
    if (e instanceof ExtractionError) return await fail(e.message, 400);
    console.error("extract-resume unexpected error:", (e as Error)?.message);
    return await fail("Unexpected error while extracting text.", 500);
  }
});
