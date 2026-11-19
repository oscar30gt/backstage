-- Supabase Storage bucket for every picture of the app (profile pictures, post banners...).
-- Run once, as postgres. Used by the frontend through `ImageStorage` (frontend/lib/supabase/images.ts).
--
-- Each user has a folder named after its auth id, holding its pictures as WebP:
--   images/<auth id>/<random UUID>.webp
-- Anyone can see and list every folder. Only the owner can add, change or delete what is in its own.

-- Public: pictures are served by URL without a token. Only WebP is accepted, converted by the frontend
INSERT INTO storage.buckets (id, name, public, allowed_mime_types)
VALUES ('images', 'images', true, ARRAY['image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "images: anyone can list"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'images');

CREATE POLICY "images: owners add to their folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "images: owners change their files"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)
WITH CHECK (bucket_id = 'images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "images: owners delete their files"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
