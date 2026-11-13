import os
import logging
from supabase import create_client, Client

logger = logging.getLogger(__name__)

# Load environment variables (backend only - never expose service role key to frontend)
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
    raise RuntimeError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in the environment for backend operation.")

supabase: Client = create_client(
    SUPABASE_URL or "https://placeholder.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY or "placeholder-key"
)
