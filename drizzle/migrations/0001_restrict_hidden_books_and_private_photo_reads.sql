DROP POLICY "Books are viewable by everyone" ON public.books;
CREATE POLICY "Visible books are readable anonymously" ON public.books FOR SELECT TO anon USING (hidden = false);
CREATE POLICY "Visible books and admin drafts are readable" ON public.books FOR SELECT TO authenticated USING (hidden = false OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
DROP POLICY "Book images are readable" ON storage.objects;
CREATE POLICY "Admins can read book images" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'book-images' AND (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
