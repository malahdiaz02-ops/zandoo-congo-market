-- Run inside a rolled-back transaction with two existing profile ids and a product id.
-- Replace the three UUIDs for another environment; do not modify auth/users or products.
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"259ab7bf-5c20-4404-95d2-4f9fc1376e3b","role":"authenticated"}', true);
DO $$
BEGIN
  INSERT INTO public.favorites(user_id, product_id) VALUES(auth.uid(), 'fc6f0526-fd02-473b-987d-df67976c5e39');
  BEGIN
    INSERT INTO public.favorites(user_id, product_id) VALUES(auth.uid(), 'fc6f0526-fd02-473b-987d-df67976c5e39');
    RAISE EXCEPTION 'Duplicate was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  IF (SELECT count(*) FROM public.favorites) <> 1 THEN RAISE EXCEPTION 'A must see one favorite'; END IF;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"cf691f6e-faf4-4c62-9bbd-854eecb4e783","role":"authenticated"}', true);
DO $$
DECLARE affected integer;
BEGIN
  IF (SELECT count(*) FROM public.favorites) <> 0 THEN RAISE EXCEPTION 'B saw A favorites'; END IF;
  BEGIN
    INSERT INTO public.favorites(user_id, product_id) VALUES('259ab7bf-5c20-4404-95d2-4f9fc1376e3b', 'fc6f0526-fd02-473b-987d-df67976c5e39');
    RAISE EXCEPTION 'B wrote for A';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  DELETE FROM public.favorites WHERE user_id='259ab7bf-5c20-4404-95d2-4f9fc1376e3b';
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected <> 0 THEN RAISE EXCEPTION 'B removed A favorites'; END IF;
  INSERT INTO public.favorites(user_id, product_id) VALUES(auth.uid(), 'fc6f0526-fd02-473b-987d-df67976c5e39');
  IF (SELECT count(*) FROM public.favorites) <> 1 THEN RAISE EXCEPTION 'B must see one favorite'; END IF;
  BEGIN
    UPDATE public.favorites SET user_id='259ab7bf-5c20-4404-95d2-4f9fc1376e3b';
    RAISE EXCEPTION 'UPDATE was allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
SELECT set_config('request.jwt.claims', '{"sub":"259ab7bf-5c20-4404-95d2-4f9fc1376e3b","role":"authenticated"}', true);
DO $$
BEGIN
  IF (SELECT count(*) FROM public.favorites) <> 1 THEN RAISE EXCEPTION 'A saw B favorites'; END IF;
  DELETE FROM public.favorites WHERE user_id=auth.uid();
  IF (SELECT count(*) FROM public.favorites) <> 0 THEN RAISE EXCEPTION 'A removal failed'; END IF;
END $$;
RESET ROLE;
SELECT count(*) = 1 AS only_b_test_favorite_remains FROM public.favorites;
ROLLBACK;