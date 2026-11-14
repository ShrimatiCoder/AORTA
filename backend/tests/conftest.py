import os

# 1. Set dummy Supabase credentials for tests (do not affect production)
os.environ.setdefault("SUPABASE_URL", "http://localhost")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "dummy-key")

# 2. Import the production Supabase client after env vars are ready.
import app.supabase_client as supabase_client  # noqa: F401

