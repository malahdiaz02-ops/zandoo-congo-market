CREATE INDEX IF NOT EXISTS products_image_url_idx ON public.products (image_url);

CREATE POLICY "Published product images are readable" ON storage.objects
  FOR SELECT TO anon, authenticated USING (
    bucket_id = 'product-images'
    AND (
      (auth.uid() IS NOT NULL AND (storage.foldername(name))[1] = auth.uid()::text)
      OR EXISTS (SELECT 1 FROM public.products p WHERE p.image_url = storage.objects.name)
    )
  );