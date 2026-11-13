import os
import sys
import importlib

# 1. Set dummy Supabase credentials for tests (do not affect production)
os.environ.setdefault("SUPABASE_URL", "http://localhost")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "dummy-key")

# 2. Ensure the real 'postgrest' package is used (no local stub).
#    Remove the repository root from sys.path temporarily so that import resolves to the installed package.
repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if repo_root in sys.path:
    sys.path.remove(repo_root)
importlib.import_module("postgrest")  # will raise if not installed
# Restore repo path for the rest of imports.
sys.path.append(repo_root)

# 3. Import the production Supabase client after env vars are ready.
import app.supabase_client as supabase_client  # noqa: F401

