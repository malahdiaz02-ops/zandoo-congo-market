import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { publishedImagePath } from "@/lib/product-image";

const PRIVATE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function emptyResponse(status: number): Response {
  return new Response(null, { status, headers: PRIVATE_HEADERS });
}

export const Route = createFileRoute("/api/public/product-image/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const parsed = z.string().uuid().safeParse(params.id);
        if (!parsed.success) return emptyResponse(404);

        // The product id, never a caller-supplied storage path, selects the file.
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: product, error } = await supabaseAdmin
          .from("products")
          .select("image_url, is_active, stores!inner(is_active)")
          .eq("id", parsed.data)
          .maybeSingle();
        if (error) {
          console.error("product image lookup", error);
          return emptyResponse(503);
        }

        const path = publishedImagePath(product);
        if (!path) return emptyResponse(404);

        const { data: file, error: downloadError } = await supabaseAdmin.storage
          .from("product-images")
          .download(path);
        if (downloadError || !file || !IMAGE_TYPES.has(file.type)) return emptyResponse(404);

        return new Response(file, {
          status: 200,
          headers: {
            ...PRIVATE_HEADERS,
            "Content-Type": file.type,
            "Content-Length": String(file.size),
          },
        });
      },
    },
  },
});
