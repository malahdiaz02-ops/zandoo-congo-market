import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { storeCoverPath } from "@/lib/boutiques";

const headers = { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" };
export const Route = createFileRoute("/api/public/store-cover/$id")({
  server: { handlers: { GET: async ({ params }) => {
    if (!z.string().uuid().safeParse(params.id).success) return new Response(null, { status: 404, headers });
    // Authorize the specific active shop and its dedicated cover path before accessing storage.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("stores").select("id, owner_id, is_active, cover_image_url").eq("id", params.id).maybeSingle();
    if (error) return new Response(null, { status: 503, headers });
    const path = storeCoverPath(data);
    if (!path) return new Response(null, { status: 404, headers });
    const file = await supabaseAdmin.storage.from("product-images").download(path);
    if (file.error || !file.data || !["image/jpeg", "image/png", "image/webp"].includes(file.data.type)) return new Response(null, { status: 404, headers });
    return new Response(file.data, { headers: { ...headers, "Content-Type": file.data.type } });
  } } },
});