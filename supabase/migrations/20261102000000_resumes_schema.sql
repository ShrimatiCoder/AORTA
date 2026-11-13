-- =====================================================================
-- Migration: 20261102000000_resumes_schema.sql
-- Description: Add resumes metadata table, Storage bucket configuration,
--              and owner‑scoped Row Level Security (RLS) policies.
-- Safety: Strictly additive and transactional. Preserves profiles,
--         saved_opportunities, authentication triggers, and user data.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Platform Storage RLS Status Verification
-- ---------------------------------------------------------------------
-- Supabase manages storage.objects. Verify RLS is enabled on the platform table
-- without altering platform settings automatically. Abort if unexpectedly disabled.
DO $$
DECLARE
  v_storage_rls_enabled BOOLEAN;
BEGIN
  SELECT c.relrowsecurity INTO v_storage_rls_enabled
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'storage' AND c.relname = 'objects';

  IF v_storage_rls_enabled IS NULL THEN
    RAISE EXCEPTION 'Platform table storage.objects does not exist. Ensure Supabase Storage is active.';
  ELSIF v_storage_rls_enabled IS FALSE THEN
    RAISE EXCEPTION 'Row Level Security is unexpectedly disabled on storage.objects. Manual platform review required.';
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 2. Isolated Timestamp Helper Function
-- ---------------------------------------------------------------------
-- Inspect whether public.set_resumes_updated_at() exists.
-- Do not replace an incompatible function; create if absent.
-- Uses timezone‑aware now() directly for timestamptz.
DO $$
DECLARE
  v_prosrc    TEXT;
  v_ret_type  TEXT;
  v_pronargs  INTEGER;
  v_lanname   TEXT;
  v_prosecdef BOOLEAN;
  v_body_norm TEXT;
BEGIN
  SELECT p.prosrc,
         p.prorettype::regtype::text,
         p.pronargs,
         l.lanname,
         p.prosecdef
    INTO v_prosrc, v_ret_type, v_pronargs, v_lanname, v_prosecdef
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    JOIN pg_language l ON l.oid = p.prolang
   WHERE n.nspname = 'public' AND p.proname = 'set_resumes_updated_at';

  IF FOUND THEN
    -- Validate return type, argument count, language, and security definer
    IF v_ret_type <> 'trigger' OR v_pronargs <> 0 THEN
      RAISE EXCEPTION 'Function public.set_resumes_updated_at() exists with incompatible signature (ret_type=%, nargs=%). Manual review required.',
        v_ret_type, v_pronargs;
    END IF;
    IF v_lanname <> 'plpgsql' THEN
      RAISE EXCEPTION 'Function public.set_resumes_updated_at() must be written in PL/pgSQL. Current language: %. Manual review required.', v_lanname;
    END IF;
    IF v_prosecdef THEN
      RAISE EXCEPTION 'Function public.set_resumes_updated_at() must not be SECURITY DEFINER. Manual review required.';
    END IF;
    -- Normalize function body to compare exact logic
    v_body_norm := regexp_replace(v_prosrc, '--[^\r\n]*', '', 'g'); -- remove line comments
    v_body_norm := regexp_replace(v_body_norm, '/\*.*?\*/', '', 'g'); -- remove block comments
    v_body_norm := regexp_replace(v_body_norm, '\s+', '', 'g'); -- remove whitespace
    v_body_norm := replace(v_body_norm, ':=', '='); -- unify assignment operator
    v_body_norm := lower(v_body_norm);
    IF v_body_norm NOT IN (
      'beginnew.updated_at=now();returnnew;end;'
    ) THEN
      RAISE EXCEPTION 'Function public.set_resumes_updated_at() body does not match required logic. Manual review required.';
    END IF;
  ELSE
    EXECUTE $FN$
      CREATE FUNCTION public.set_resumes_updated_at()
      RETURNS trigger AS $BODY$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $BODY$ LANGUAGE plpgsql;
    $FN$;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 3. Strict Storage Bucket Validation & Creation
-- ---------------------------------------------------------------------
-- Inspect existing resumes bucket in storage.buckets.
-- Requires public = false, file_size_limit = 5242880, and exact MIME types.
-- Rejects NULL or conflicting restrictions without silent mutation.
DO $$
DECLARE
  v_bucket RECORD;
  v_expected_mimes CONSTANT TEXT[] := ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];
BEGIN
  SELECT id, public, file_size_limit, allowed_mime_types
  INTO v_bucket
  FROM storage.buckets
  WHERE id = 'resumes';

  IF FOUND THEN
    -- Verify public setting is explicitly false
    IF v_bucket.public IS NOT FALSE THEN
      RAISE EXCEPTION 'Storage bucket "resumes" exists with public = % (expected false). Manual review required.',
        COALESCE(v_bucket.public::text, 'NULL');
    END IF;

    -- Verify file size limit is explicitly 5 MB (5242880 bytes)
    IF v_bucket.file_size_limit IS NULL OR v_bucket.file_size_limit <> 5242880 THEN
      RAISE EXCEPTION 'Storage bucket "resumes" exists with file_size_limit % (expected exactly 5242880 bytes). Manual review required.',
        COALESCE(v_bucket.file_size_limit::text, 'NULL');
    END IF;

    -- Verify allowed MIME types match expected PDF and DOCX types exactly
    IF v_bucket.allowed_mime_types IS NULL OR NOT (
      v_bucket.allowed_mime_types @> v_expected_mimes AND
      v_expected_mimes @> v_bucket.allowed_mime_types AND
      cardinality(v_bucket.allowed_mime_types) = cardinality(v_expected_mimes)
    ) THEN
      RAISE EXCEPTION 'Storage bucket "resumes" exists with allowed_mime_types % (expected exactly %). Manual review required.',
        COALESCE(v_bucket.allowed_mime_types::text, 'NULL'), v_expected_mimes::text;
    END IF;
  ELSE
    -- Bucket does not exist; insert required private bucket definition
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('resumes', 'resumes', false, 5242880, v_expected_mimes);
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 4. Deep Table Compatibility Validation (if public.resumes exists)
-- ---------------------------------------------------------------------
-- Validates:
-- - All 17 required columns, exact types, nullability, and defaults.
-- - Primary key consisting strictly of (id).
-- - Foreign key referencing auth.users(id) with ON DELETE CASCADE.
-- - UNIQUE constraint on (storage_path).
-- - CHECK constraints on file_size and file_type.
DO $$
DECLARE
  v_col RECORD;
  v_rec RECORD;
  v_pk_cols TEXT[];
  v_col_count INTEGER := 0;
  v_found_cols TEXT[] := ARRAY[]::TEXT[];
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'resumes'
  ) THEN
    -- A. Validate column definitions, nullability, and defaults
    FOR v_col IN (
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'resumes'
    ) LOOP
      IF v_col.column_name = 'id' THEN
        IF v_col.data_type <> 'uuid' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "id" on public.resumes has invalid type/nullability (expected uuid NOT NULL).';
        END IF;
      ELSIF v_col.column_name = 'user_id' THEN
        IF v_col.data_type <> 'uuid' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "user_id" on public.resumes has invalid type/nullability (expected uuid NOT NULL).';
        END IF;
      ELSIF v_col.column_name = 'title' THEN
        IF v_col.data_type <> 'text' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "title" on public.resumes has invalid type/nullability (expected text NOT NULL).';
        END IF;
      ELSIF v_col.column_name = 'file_name' THEN
        IF v_col.data_type <> 'text' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "file_name" on public.resumes has invalid type/nullability (expected text NOT NULL).';
        END IF;
      ELSIF v_col.column_name = 'file_size' THEN
        IF v_col.data_type <> 'integer' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "file_size" on public.resumes has invalid type/nullability (expected integer NOT NULL).';
        END IF;
      ELSIF v_col.column_name = 'file_type' THEN
        IF v_col.data_type <> 'text' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "file_type" on public.resumes has invalid type/nullability (expected text NOT NULL).';
        END IF;
      ELSIF v_col.column_name = 'storage_path' THEN
        IF v_col.data_type <> 'text' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "storage_path" on public.resumes has invalid type/nullability (expected text NOT NULL).';
        END IF;
      ELSIF v_col.column_name = 'processing_status' THEN
        IF v_col.data_type <> 'text' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "processing_status" on public.resumes has invalid definition (expected text NOT NULL DEFAULT ''completed'').';
        END IF;
        IF v_col.column_default IS NULL OR v_col.column_default NOT LIKE '''completed''::text' THEN
          RAISE EXCEPTION 'Column "processing_status" must have default ''completed''.';
        END IF;
      ELSIF v_col.column_name = 'extraction_status' THEN
        IF v_col.data_type <> 'text' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "extraction_status" on public.resumes has invalid definition (expected text NOT NULL DEFAULT ''completed'').';
        END IF;
        IF v_col.column_default IS NULL OR v_col.column_default NOT LIKE '''completed''::text' THEN
          RAISE EXCEPTION 'Column "extraction_status" must have default ''completed''.';
        END IF;
      ELSIF v_col.column_name = 'extracted_text' THEN
        IF v_col.data_type <> 'text' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "extracted_text" on public.resumes has invalid definition (expected text NOT NULL DEFAULT '''').';
        END IF;
        IF v_col.column_default IS NULL OR v_col.column_default NOT LIKE '''''::text' THEN
          RAISE EXCEPTION 'Column "extracted_text" must have default empty string.';
        END IF;
      ELSIF v_col.column_name = 'extracted_snippet' THEN
        IF v_col.data_type <> 'text' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "extracted_snippet" on public.resumes has invalid definition (expected text NOT NULL DEFAULT '''').';
        END IF;
        IF v_col.column_default IS NULL OR v_col.column_default NOT LIKE '''''::text' THEN
          RAISE EXCEPTION 'Column "extracted_snippet" must have default empty string.';
        END IF;
      ELSIF v_col.column_name = 'word_count' THEN
        IF v_col.data_type <> 'integer' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "word_count" on public.resumes has invalid definition (expected integer NOT NULL DEFAULT 0).';
        END IF;
        IF v_col.column_default IS NULL OR v_col.column_default NOT LIKE '0' THEN
          RAISE EXCEPTION 'Column "word_count" must have default 0.';
        END IF;
      ELSIF v_col.column_name = 'is_primary' THEN
        IF v_col.data_type <> 'boolean' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "is_primary" on public.resumes has invalid definition (expected boolean NOT NULL DEFAULT false).';
        END IF;
        IF v_col.column_default IS NULL OR v_col.column_default NOT LIKE 'false' THEN
          RAISE EXCEPTION 'Column "is_primary" must have default false.';
        END IF;
      ELSIF v_col.column_name = 'error_message' THEN
        IF v_col.data_type <> 'text' OR v_col.is_nullable <> 'YES' THEN
          RAISE EXCEPTION 'Column "error_message" on public.resumes has invalid definition (expected text NULL).';
        END IF;
        -- No default required (NULL allowed)
      ELSIF v_col.column_name = 'is_demo_data' THEN
        IF v_col.data_type <> 'boolean' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "is_demo_data" on public.resumes has invalid definition (expected boolean NOT NULL DEFAULT false).';
        END IF;
        IF v_col.column_default IS NULL OR v_col.column_default NOT LIKE 'false' THEN
          RAISE EXCEPTION 'Column "is_demo_data" must have default false.';
        END IF;
      ELSIF v_col.column_name = 'created_at' THEN
        IF v_col.data_type <> 'timestamp with time zone' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "created_at" on public.resumes has invalid definition (expected timestamptz NOT NULL DEFAULT now()).';
        END IF;
        IF v_col.column_default IS NULL OR v_col.column_default NOT ILIKE '%now%'
        THEN
          RAISE EXCEPTION 'Column "created_at" must have default now().' ;
        END IF;
      ELSIF v_col.column_name = 'updated_at' THEN
        IF v_col.data_type <> 'timestamp with time zone' OR v_col.is_nullable <> 'NO' THEN
          RAISE EXCEPTION 'Column "updated_at" on public.resumes has invalid definition (expected timestamptz NOT NULL DEFAULT now()).';
        END IF;
        IF v_col.column_default IS NULL OR v_col.column_default NOT ILIKE '%now%'
        THEN
          RAISE EXCEPTION 'Column "updated_at" must have default now().' ;
        END IF;
      END IF;
    END LOOP;

    -- Verify exact column count
    SELECT COUNT(*) INTO v_col_count
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'resumes';
    IF v_col_count <> 17 THEN
      RAISE EXCEPTION 'public.resumes must have exactly 17 columns, found %.', v_col_count;
    END IF;

    SELECT ARRAY_AGG(column_name ORDER BY ordinal_position) INTO v_found_cols
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'resumes';
    IF v_found_cols <> ARRAY['id','user_id','title','file_name','file_size','file_type','storage_path','processing_status','extraction_status','extracted_text','extracted_snippet','word_count','is_primary','error_message','is_demo_data','created_at','updated_at'] THEN
      RAISE EXCEPTION 'public.resumes columns mismatch. Expected % but found %.',
        ARRAY['id','user_id','title','file_name','file_size','file_type','storage_path','processing_status','extraction_status','extracted_text','extracted_snippet','word_count','is_primary','error_message','is_demo_data','created_at','updated_at'], v_found_cols;
    END IF;

    -- B. Validate Primary Key definition (strictly column "id")
    SELECT ARRAY_AGG(kcu.column_name::text ORDER BY kcu.ordinal_position)
    INTO v_pk_cols
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
    WHERE tc.table_schema = 'public' AND tc.table_name = 'resumes'
      AND tc.constraint_type = 'PRIMARY KEY';

    IF v_pk_cols IS NULL OR v_pk_cols <> ARRAY['id'] THEN
      RAISE EXCEPTION 'Primary key on public.resumes is invalid (%): expected strictly (id).',
        COALESCE(v_pk_cols::text, 'NONE');
    END IF;

    -- C. Validate Foreign Key referencing auth.users(id) ON DELETE CASCADE
    DECLARE
      v_fk_cnt INTEGER;
      v_fk_oid OID;
      v_fk_conkey INT[];
      v_fk_confrelid OID;
      v_fk_confkey INT[];
      v_fk_deltype CHAR;
      v_fk_convalidated BOOLEAN;
    BEGIN
      SELECT COUNT(*) INTO v_fk_cnt
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace tn ON tn.oid = t.relnamespace
      WHERE tn.nspname = 'public' AND t.relname = 'resumes' AND c.contype = 'f';

      IF v_fk_cnt <> 1 THEN
        RAISE EXCEPTION 'public.resumes must have exactly one foreign key constraint, found %.', v_fk_cnt;
      END IF;

      SELECT c.oid, c.conkey, c.confrelid, c.confkey, c.confdeltype, c.convalidated
      INTO v_fk_oid, v_fk_conkey, v_fk_confrelid, v_fk_confkey, v_fk_deltype, v_fk_convalidated
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace tn ON tn.oid = t.relnamespace
      WHERE tn.nspname = 'public' AND t.relname = 'resumes' AND c.contype = 'f';

      IF array_length(v_fk_conkey,1) <> 1 THEN
        RAISE EXCEPTION 'Foreign key on public.resumes must reference a single column (user_id).';
      END IF;
      IF (SELECT attname FROM pg_attribute
          WHERE attrelid = (SELECT oid FROM pg_class WHERE relname='resumes' AND relnamespace = (SELECT oid FROM pg_namespace WHERE nspname='public'))
            AND attnum = v_fk_conkey[1]) <> 'user_id' THEN
        RAISE EXCEPTION 'Foreign key on public.resumes does not reference column user_id.';
      END IF;

      IF (SELECT nspname FROM pg_namespace WHERE oid = (SELECT relnamespace FROM pg_class WHERE oid = v_fk_confrelid)) <> 'auth' THEN
        RAISE EXCEPTION 'Foreign key on public.resumes does not reference schema auth.';
      END IF;
      IF (SELECT relname FROM pg_class WHERE oid = v_fk_confrelid) <> 'users' THEN
        RAISE EXCEPTION 'Foreign key on public.resumes does not reference table auth.users.';
      END IF;
      IF array_length(v_fk_confkey,1) <> 1 THEN
        RAISE EXCEPTION 'Foreign key on public.resumes must reference a single column in auth.users.';
      END IF;
      IF (SELECT attname FROM pg_attribute WHERE attrelid = v_fk_confrelid AND attnum = v_fk_confkey[1]) <> 'id' THEN
        RAISE EXCEPTION 'Foreign key on public.resumes does not reference column id of auth.users.';
      END IF;

      IF v_fk_deltype <> 'c' THEN
        RAISE EXCEPTION 'Foreign key on public.resumes must have ON DELETE CASCADE.';
      END IF;

      IF NOT v_fk_convalidated THEN
        RAISE EXCEPTION 'Foreign key on public.resumes is not validated.';
      END IF;
    END;

    -- D. Validate UNIQUE constraint on storage_path
    DECLARE
      v_uq_cnt INTEGER;
      v_uq_oid OID;
      v_uq_conkey INT[];
      v_uq_convalidated BOOLEAN;
    BEGIN
      SELECT COUNT(*) INTO v_uq_cnt
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace tn ON tn.oid = t.relnamespace
      WHERE tn.nspname = 'public' AND t.relname = 'resumes' AND c.contype = 'u';

      IF v_uq_cnt <> 1 THEN
        RAISE EXCEPTION 'public.resumes must have exactly one UNIQUE constraint, found %.', v_uq_cnt;
      END IF;

      SELECT c.oid, c.conkey, c.convalidated
      INTO v_uq_oid, v_uq_conkey, v_uq_convalidated
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace tn ON tn.oid = t.relnamespace
      WHERE tn.nspname = 'public' AND t.relname = 'resumes' AND c.contype = 'u';

      IF array_length(v_uq_conkey,1) <> 1 THEN
        RAISE EXCEPTION 'UNIQUE constraint on public.resumes must be on a single column (storage_path).';
      END IF;
      IF (SELECT attname FROM pg_attribute
          WHERE attrelid = (SELECT oid FROM pg_class WHERE relname='resumes' AND relnamespace = (SELECT oid FROM pg_namespace WHERE nspname='public'))
            AND attnum = v_uq_conkey[1]) <> 'storage_path' THEN
        RAISE EXCEPTION 'UNIQUE constraint on public.resumes does not reference column storage_path.';
      END IF;

      IF NOT v_uq_convalidated THEN
        RAISE EXCEPTION 'UNIQUE constraint on public.resumes is not validated.';
      END IF;
    END;

    -- E. Validate CHECK constraints on file_size and file_type using robust expressions
    DECLARE
      v_chk_size_ok BOOLEAN;
      v_chk_type_ok BOOLEAN;
    BEGIN
      SELECT EXISTS (
        SELECT 1 FROM pg_constraint c
        JOIN pg_class t ON t.oid = c.conrelid
        JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = 'public' AND t.relname = 'resumes' AND c.contype = 'c'
          AND pg_get_expr(c.conbin, c.conrelid) ~* 'file_size\s*>\s*0' AND pg_get_expr(c.conbin, c.conrelid) ~* 'file_size\s*<=\s*5242880'
      ) INTO v_chk_size_ok;

      SELECT EXISTS (
        SELECT 1 FROM pg_constraint c
        JOIN pg_class t ON t.oid = c.conrelid
        JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = 'public' AND t.relname = 'resumes' AND c.contype = 'c'
          AND (pg_get_expr(c.conbin, c.conrelid) ~* $re$file_type\s+IN\s*\(\s*'pdf'\s*,\s*'docx'\s*\)$re$ OR
               pg_get_expr(c.conbin, c.conrelid) ~* $re$file_type\s*=\s*ANY\s*\(ARRAY\[\s*'pdf'::text\s*,\s*'docx'::text\s*\]\)$re$)
      ) INTO v_chk_type_ok;

      IF NOT v_chk_size_ok THEN
        RAISE EXCEPTION 'Existing public.resumes table is missing required CHECK constraint for file_size (file_size > 0 AND file_size <= 5242880).';
      END IF;
      IF NOT v_chk_type_ok THEN
        RAISE EXCEPTION 'Existing public.resumes table is missing required CHECK constraint for file_type (file_type IN (''pdf'', ''docx'')).';
      END IF;
    END;

    -- F. Detect unexpected permissive policies on public.resumes
    FOR v_rec IN (
      SELECT * FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'resumes' AND policyname NOT IN (
        'Users can view own resumes','Users can insert own resumes','Users can update own resumes','Users can delete own resumes'
      )
    ) LOOP
      RAISE EXCEPTION 'Unexpected policy % on public.resumes with roles %', v_rec.policyname, v_rec.roles;
    END LOOP;

  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 5. Create public.resumes Table (if not present)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.resumes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INTEGER NOT NULL CHECK (file_size > 0 AND file_size <= 5242880),
  file_type TEXT NOT NULL CHECK (file_type IN ('pdf', 'docx')),
  storage_path TEXT NOT NULL UNIQUE,
  processing_status TEXT NOT NULL DEFAULT 'completed',
  extraction_status TEXT NOT NULL DEFAULT 'completed',
  extracted_text TEXT NOT NULL DEFAULT '',
  extracted_snippet TEXT NOT NULL DEFAULT '',
  word_count INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  error_message TEXT DEFAULT NULL,
  is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.resumes IS 'User uploaded resumes and extracted text metadata linked to authenticated accounts';
COMMENT ON COLUMN public.resumes.storage_path IS 'Path of the resume object inside the resumes storage bucket (format: {user_id}/{resume_id}.{ext})';
COMMENT ON COLUMN public.resumes.is_demo_data IS 'Explicit flag distinguishing mock/demo resume items from real user documents';

-- ---------------------------------------------------------------------
-- 6. Index Validation & Creation
-- ---------------------------------------------------------------------
DO $$
DECLARE
  v_idx_user_id RECORD;
  v_idx_filter RECORD;
BEGIN
  -- 1. idx_resumes_user_id
  SELECT indexdef INTO v_idx_user_id
  FROM pg_indexes
  WHERE schemaname = 'public' AND tablename = 'resumes' AND indexname = 'idx_resumes_user_id';

  IF FOUND THEN
    IF v_idx_user_id.indexdef NOT LIKE '%(user_id)%' OR v_idx_user_id.indexdef LIKE '%,%' THEN
      RAISE EXCEPTION 'Index idx_resumes_user_id on public.resumes exists with conflicting definition: %. Expected index on (user_id).',
        v_idx_user_id.indexdef;
    END IF;
  ELSE
    CREATE INDEX idx_resumes_user_id ON public.resumes (user_id);
  END IF;

  -- 2. idx_resumes_user_filter
  SELECT indexdef INTO v_idx_filter
  FROM pg_indexes
  WHERE schemaname = 'public' AND tablename = 'resumes' AND indexname = 'idx_resumes_user_filter';

  IF FOUND THEN
    IF v_idx_filter.indexdef NOT LIKE '%user_id%'
       OR v_idx_filter.indexdef NOT LIKE '%is_demo_data%'
       OR v_idx_filter.indexdef NOT LIKE '%created_at DESC%' THEN
      RAISE EXCEPTION 'Index idx_resumes_user_filter on public.resumes exists with conflicting definition: %. Expected index on (user_id, is_demo_data, created_at DESC).',
        v_idx_filter.indexdef;
    END IF;
  ELSE
    CREATE INDEX idx_resumes_user_filter ON public.resumes (user_id, is_demo_data, created_at DESC);
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 7. Trigger Validation & Attachment
-- ---------------------------------------------------------------------
DO $$
DECLARE
  v_trg_name TEXT;
  v_trg_func TEXT;
  v_trg_enabled TEXT;
  v_trg_def TEXT;
BEGIN
  SELECT t.tgname,
         p.proname,
         t.tgenabled,
         pg_get_triggerdef(t.oid)
    INTO v_trg_name, v_trg_func, v_trg_enabled, v_trg_def
    FROM pg_trigger t
    JOIN pg_proc p ON p.oid = t.tgfoid
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relname = 'resumes' AND t.tgname = 'trg_resumes_updated_at';

  IF FOUND THEN
    IF v_trg_func <> 'set_resumes_updated_at' THEN
      RAISE EXCEPTION 'Trigger trg_resumes_updated_at on public.resumes exists but executes unexpected function "%". Manual review required.', v_trg_func;
    END IF;
    IF v_trg_enabled <> 'O' THEN
      RAISE EXCEPTION 'Trigger trg_resumes_updated_at on public.resumes is not enabled. Manual review required.';
    END IF;
    IF v_trg_def NOT ILIKE '%BEFORE UPDATE%FOR EACH ROW%' THEN
      RAISE EXCEPTION 'Trigger trg_resumes_updated_at on public.resumes does not have required BEFORE UPDATE FOR EACH ROW semantics.';
    END IF;
  ELSE
    EXECUTE 'CREATE TRIGGER trg_resumes_updated_at BEFORE UPDATE ON public.resumes FOR EACH ROW EXECUTE FUNCTION public.set_resumes_updated_at()';
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 8. Enable Row Level Security on public.resumes
-- ---------------------------------------------------------------------
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------
-- 9. Comprehensive RLS Policy Validation & Creation
-- ---------------------------------------------------------------------
DO $$
DECLARE
  v_rec RECORD;
  v_norm TEXT;
BEGIN
  -- A. Policies on public.resumes
  -- SELECT Policy
  SELECT * INTO v_rec FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'resumes' AND policyname = 'Users can view own resumes';
  IF FOUND THEN
    v_norm := regexp_replace(COALESCE(v_rec.qual, ''), '[()\s]', '', 'g');
    IF v_rec.cmd <> 'SELECT'
       OR v_rec.roles IS NULL OR v_rec.roles <> ARRAY['authenticated']::name[]
       OR v_norm NOT IN ('auth.uid=user_id', 'user_id=auth.uid')
       OR v_rec.qual ILIKE '%OR%' OR v_rec.qual ILIKE '%true%' THEN
      RAISE EXCEPTION 'Conflicting policy "Users can view own resumes" on public.resumes exists (cmd=%, roles=%, qual=%). Security conditions must strictly enforce auth.uid() = user_id for authenticated role.',
        v_rec.cmd, v_rec.roles, v_rec.qual;
    END IF;
  ELSE
    EXECUTE 'CREATE POLICY "Users can view own resumes" ON public.resumes FOR SELECT TO authenticated USING (auth.uid() = user_id)';
  END IF;

  -- INSERT Policy
  SELECT * INTO v_rec FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'resumes' AND policyname = 'Users can insert own resumes';
  IF FOUND THEN
    v_norm := regexp_replace(COALESCE(v_rec.with_check, ''), '[()\s]', '', 'g');
    IF v_rec.cmd <> 'INSERT'
       OR v_rec.roles IS NULL OR v_rec.roles <> ARRAY['authenticated']::name[]
       OR v_norm NOT IN ('auth.uid=user_id', 'user_id=auth.uid')
       OR v_rec.with_check ILIKE '%OR%' OR v_rec.with_check ILIKE '%true%' THEN
      RAISE EXCEPTION 'Conflicting policy "Users can insert own resumes" on public.resumes exists (cmd=%, roles=%, with_check=%). Security conditions must strictly enforce auth.uid() = user_id for authenticated role.',
        v_rec.cmd, v_rec.roles, v_rec.with_check;
    END IF;
  ELSE
    EXECUTE 'CREATE POLICY "Users can insert own resumes" ON public.resumes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id)';
  END IF;

  -- UPDATE Policy
  SELECT * INTO v_rec FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'resumes' AND policyname = 'Users can update own resumes';
  IF FOUND THEN
    IF v_rec.cmd <> 'UPDATE'
       OR v_rec.roles IS NULL OR v_rec.roles <> ARRAY['authenticated']::name[]
       OR regexp_replace(COALESCE(v_rec.qual, ''), '[()\s]', '', 'g') NOT IN ('auth.uid=user_id', 'user_id=auth.uid')
       OR regexp_replace(COALESCE(v_rec.with_check, ''), '[()\s]', '', 'g') NOT IN ('auth.uid=user_id', 'user_id=auth.uid')
       OR v_rec.qual ILIKE '%OR%' OR v_rec.with_check ILIKE '%OR%'
       OR v_rec.qual ILIKE '%true%' OR v_rec.with_check ILIKE '%true%' THEN
      RAISE EXCEPTION 'Conflicting policy "Users can update own resumes" on public.resumes exists (cmd=%, roles=%, qual=%, with_check=%). Security conditions must strictly enforce auth.uid() = user_id for authenticated role.',
        v_rec.cmd, v_rec.roles, v_rec.qual, v_rec.with_check;
    END IF;
  ELSE
    EXECUTE 'CREATE POLICY "Users can update own resumes" ON public.resumes FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)';
  END IF;

  -- DELETE Policy
  SELECT * INTO v_rec FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'resumes' AND policyname = 'Users can delete own resumes';
  IF FOUND THEN
    v_norm := regexp_replace(COALESCE(v_rec.qual, ''), '[()\s]', '', 'g');
    IF v_rec.cmd <> 'DELETE'
       OR v_rec.roles IS NULL OR v_rec.roles <> ARRAY['authenticated']::name[]
       OR v_norm NOT IN ('auth.uid=user_id', 'user_id=auth.uid')
       OR v_rec.qual ILIKE '%OR%' OR v_rec.qual ILIKE '%true%' THEN
      RAISE EXCEPTION 'Conflicting policy "Users can delete own resumes" on public.resumes exists (cmd=%, roles=%, qual=%). Security conditions must strictly enforce auth.uid() = user_id for authenticated role.',
        v_rec.cmd, v_rec.roles, v_rec.qual;
    END IF;
  ELSE
    EXECUTE 'CREATE POLICY "Users can delete own resumes" ON public.resumes FOR DELETE TO authenticated USING (auth.uid() = user_id)';
  END IF;

  -- B. Policies on storage.objects
  -- SELECT Policy
  SELECT * INTO v_rec FROM pg_policies
  WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Users can read own resume files';
  IF FOUND THEN
    v_norm := regexp_replace(regexp_replace(COALESCE(v_rec.qual, ''), '::text', '', 'gi'), '[()\s'']', '', 'g');
    IF v_rec.cmd <> 'SELECT'
       OR v_rec.roles IS NULL OR v_rec.roles <> ARRAY['authenticated']::name[]
       OR v_norm NOT IN (
         'bucket_id=resumesANDstorage.foldernamename[1]=auth.uid',
         'storage.foldernamename[1]=auth.uidANDbucket_id=resumes'
       )
       THEN
      RAISE EXCEPTION 'Conflicting policy "Users can read own resume files" on storage.objects exists (cmd=%, roles=%, qual=%). Security conditions must strictly enforce bucket_id = ''resumes'' AND folder segment 1 = auth.uid().' ,
        v_rec.cmd, v_rec.roles, v_rec.qual;
    END IF;
  ELSE
    EXECUTE 'CREATE POLICY "Users can read own resume files" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = ''resumes'' AND (storage.foldername(name))[1] = (auth.uid())::text)';
  END IF;

  -- INSERT Policy
  SELECT * INTO v_rec FROM pg_policies
  WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Users can upload own resume files';
  IF FOUND THEN
    v_norm := regexp_replace(regexp_replace(COALESCE(v_rec.with_check, ''), '::text', '', 'gi'), '[()\s'']', '', 'g');
    IF v_rec.cmd <> 'INSERT'
       OR v_rec.roles IS NULL OR v_rec.roles <> ARRAY['authenticated']::name[]
       OR v_norm NOT IN (
         'bucket_id=resumesANDstorage.foldernamename[1]=auth.uid',
         'storage.foldernamename[1]=auth.uidANDbucket_id=resumes'
       )
       THEN
      RAISE EXCEPTION 'Conflicting policy "Users can upload own resume files" on storage.objects exists (cmd=%, roles=%, with_check=%). Security conditions must strictly enforce bucket_id = ''resumes'' AND folder segment 1 = auth.uid().' ,
        v_rec.cmd, v_rec.roles, v_rec.with_check;
    END IF;
  ELSE
    EXECUTE 'CREATE POLICY "Users can upload own resume files" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = ''resumes'' AND (storage.foldername(name))[1] = (auth.uid())::text)';
  END IF;

  -- UPDATE Policy
  SELECT * INTO v_rec FROM pg_policies
  WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Users can update own resume files';
  IF FOUND THEN
    IF v_rec.cmd <> 'UPDATE'
       OR v_rec.roles IS NULL OR v_rec.roles <> ARRAY['authenticated']::name[]
       OR regexp_replace(regexp_replace(COALESCE(v_rec.qual, ''), '::text', '', 'gi'), '[()\s'']', '', 'g') NOT IN (
         'bucket_id=resumesANDstorage.foldernamename[1]=auth.uid',
         'storage.foldernamename[1]=auth.uidANDbucket_id=resumes'
       )
       OR regexp_replace(regexp_replace(COALESCE(v_rec.with_check, ''), '::text', '', 'gi'), '[()\s'']', '', 'g') NOT IN (
         'bucket_id=resumesANDstorage.foldernamename[1]=auth.uid',
         'storage.foldernamename[1]=auth.uidANDbucket_id=resumes'
       )
       THEN
      RAISE EXCEPTION 'Conflicting policy "Users can update own resume files" on storage.objects exists (cmd=%, roles=%, qual=%, with_check=%). Security conditions must strictly enforce bucket_id = ''resumes'' AND folder segment 1 = auth.uid().' ,
        v_rec.cmd, v_rec.roles, v_rec.qual, v_rec.with_check;
    END IF;
  ELSE
    EXECUTE 'CREATE POLICY "Users can update own resume files" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = ''resumes'' AND (storage.foldername(name))[1] = (auth.uid())::text) WITH CHECK (bucket_id = ''resumes'' AND (storage.foldername(name))[1] = (auth.uid())::text)';
  END IF;

  -- DELETE Policy
  SELECT * INTO v_rec FROM pg_policies
  WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Users can delete own resume files';
  IF FOUND THEN
    v_norm := regexp_replace(regexp_replace(COALESCE(v_rec.qual, ''), '::text', '', 'gi'), '[()\s'']', '', 'g');
    IF v_rec.cmd <> 'DELETE'
       OR v_rec.roles IS NULL OR v_rec.roles <> ARRAY['authenticated']::name[]
       OR v_norm NOT IN (
         'bucket_id=resumesANDstorage.foldernamename[1]=auth.uid',
         'storage.foldernamename[1]=auth.uidANDbucket_id=resumes'
       )
       THEN
      RAISE EXCEPTION 'Conflicting policy "Users can delete own resume files" on storage.objects exists (cmd=%, roles=%, qual=%). Security conditions must strictly enforce bucket_id = ''resumes'' AND folder segment 1 = auth.uid().' ,
        v_rec.cmd, v_rec.roles, v_rec.qual;
    END IF;
  ELSE
    EXECUTE 'CREATE POLICY "Users can delete own resume files" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = ''resumes'' AND (storage.foldername(name))[1] = (auth.uid())::text)';
  END IF;
END $$;

COMMIT;
