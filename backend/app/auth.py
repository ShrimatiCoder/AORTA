import os
import json
import uuid
import logging
from typing import Optional, Dict, Any

import httpx
from fastapi import Request, HTTPException, status, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError

logger = logging.getLogger(__name__)

# HTTP Bearer auth scheme
bearer = HTTPBearer(auto_error=False)

# Supabase Auth configuration
SUPABASE_URL = (os.getenv("SUPABASE_URL") or "").rstrip("/")
SUPABASE_JWT_SECRET = os.getenv("SUPABASE_JWT_SECRET", "")

JWKS_URL = f"{SUPABASE_URL}/auth/v1/keys" if SUPABASE_URL else ""

# Cache JWKS for the lifetime of the process
_jwks_cache: Optional[Dict[str, Any]] = None

async def _fetch_jwks() -> Dict[str, Any]:
    global _jwks_cache
    if _jwks_cache is None:
        if not JWKS_URL:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Authentication provider URL is not configured."
            )
        async with httpx.AsyncClient() as client:
            resp = await client.get(JWKS_URL, timeout=10)
            resp.raise_for_status()
            _jwks_cache = resp.json()
    return _jwks_cache

async def _get_key(kid: str) -> Dict[str, Any]:
    jwks = await _fetch_jwks()
    for key in jwks.get("keys", []):
        if key.get("kid") == kid:
            return key
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid token key identifier."
    )

async def verify_supabase_jwt(credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer)) -> str:
    """Verify Supabase JWT signature, issuer, expiration, and user UUID claims.

    Returns the validated user UUID from the `sub` claim.
    No localhost shortcuts or unverified tokens are accepted.
    """
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization header."
        )

    token = credentials.credentials.strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization header."
        )

    try:
        unverified_header = jwt.get_unverified_header(token)
    except JWTError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Malformed token header."
        ) from e

    alg = unverified_header.get("alg")
    if not alg:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token header missing 'alg'."
        )

    try:
        jwt_secret = os.getenv("SUPABASE_JWT_SECRET") or SUPABASE_JWT_SECRET
        current_supabase_url = (os.getenv("SUPABASE_URL") or SUPABASE_URL).rstrip("/")

        if alg == "HS256":
            if not jwt_secret:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="SUPABASE_JWT_SECRET is not configured for token verification."
                )
            payload = jwt.decode(
                token,
                jwt_secret,
                algorithms=["HS256"],
                options={"verify_signature": True, "verify_exp": True, "verify_aud": False}
            )
        elif alg in ["RS256", "ES256"]:
            kid = unverified_header.get("kid")
            if not kid:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Token header missing 'kid'."
                )
            key = await _get_key(kid)
            if alg == "RS256":
                public_key = jwt.algorithms.RSAAlgorithm.from_jwk(json.dumps(key))
            elif alg == "ES256":
                public_key = jwt.algorithms.ECAlgorithm.from_jwk(json.dumps(key))
            else:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail=f"Unsupported token algorithm: {alg}."
                )
            payload = jwt.decode(
                token,
                public_key,
                algorithms=[alg],
                options={"verify_signature": True, "verify_exp": True, "verify_aud": False}
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Unsupported token algorithm: {alg}."
            )

        # Verify issuer if SUPABASE_URL is configured
        if current_supabase_url:
            iss = payload.get("iss")
            if not iss or iss != f"{current_supabase_url}/auth/v1":
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid token issuer."
                )

        # Verify user ID (sub claim)
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token missing 'sub' claim."
            )

        try:
            uuid.UUID(str(user_id))
        except (ValueError, TypeError):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid user ID in token claims."
            )

        return str(user_id)

    except HTTPException:
        raise
    except jwt.ExpiredSignatureError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired."
        ) from e
    except (JWTError, httpx.HTTPError) as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or unverified token signature."
        ) from e


async def auth_middleware(request: Request) -> Request:
    """Extract and verify bearer token; attach verified user UUID to request.state.user_id."""
    auth_header = request.headers.get("authorization")
    if not auth_header:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization header."
        )

    parts = auth_header.strip().split()
    if len(parts) != 2:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Authorization header format."
        )

    scheme, token = parts
    if scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid auth scheme."
        )

    credentials = HTTPAuthorizationCredentials(scheme=scheme, credentials=token)
    user_id = await verify_supabase_jwt(credentials)
    request.state.user_id = user_id
    return request
