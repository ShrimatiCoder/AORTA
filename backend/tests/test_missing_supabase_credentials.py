import os, sys, textwrap, subprocess


def test_missing_supabase_credentials_process():
    """Import supabase_client in a fresh process without env vars should raise RuntimeError."""
    # Build a minimal script that imports the client
    script = textwrap.dedent(r"""
import os, sys
# Ensure credentials are not set
os.environ.pop('SUPABASE_URL', None)
os.environ.pop('SUPABASE_SERVICE_ROLE_KEY', None)
try:
    import app.supabase_client
except RuntimeError:
    # Expected path
    sys.exit(0)
except Exception as e:
    # Any other exception is a failure
    sys.stderr.write(f'Unexpected exception: {e}\n')
    sys.exit(1)
else:
    sys.stderr.write('supabase_client imported without error\n')
    sys.exit(1)
""").strip()
    env = os.environ.copy()
    env.pop('SUPABASE_URL', None)
    env.pop('SUPABASE_SERVICE_ROLE_KEY', None)
    result = subprocess.run(
        [sys.executable, '-c', script],
        env=env,
        cwd=os.path.abspath(os.path.join(os.path.dirname(__file__), '..')),
        capture_output=True,
        text=True,
    )
    assert result.returncode == 0, (
        f'Supabase client did not raise RuntimeError. stdout={result.stdout} stderr={result.stderr}'
    )
