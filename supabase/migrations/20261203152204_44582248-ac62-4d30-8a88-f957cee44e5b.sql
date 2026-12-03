DROP POLICY "Published product images are readable" ON storage.objects;

CREATE POLICY "Sellers read own product images" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );