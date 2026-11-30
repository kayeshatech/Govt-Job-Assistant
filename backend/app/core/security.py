from functools import lru_cache
from datetime import datetime, timezone, timedelta
from typing import Optional, Dict, Any, List
import jwt
from fastapi import HTTPException, status
from pydantic import BaseModel

from app.core.config import settings

class AuthenticatedUser(BaseModel):
    id: str  # Verified UUID from JWT 'sub'
    email: str
    role: str = "student"
    is_admin: bool = False
    raw_claims: Dict[str, Any] = {}

@lru_cache
def supabase_jwks(issuer: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(f"{issuer}/.well-known/jwks.json", timeout=5)


def verify_jwt_token(token: str) -> AuthenticatedUser:
    """
    Cryptographically verify Supabase JWT token and extract authenticated claims.
    Ensures user ID and roles originate exclusively from verified cryptographic claims.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        issuer = f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1" if settings.SUPABASE_URL else None
        algorithm = jwt.get_unverified_header(token).get("alg")
        is_production = settings.ENVIRONMENT == "production"
        if algorithm in ("ES256", "RS256") and issuer:
            key = supabase_jwks(issuer).get_signing_key_from_jwt(token).key
            payload = jwt.decode(token, key, algorithms=[algorithm], audience="authenticated", issuer=issuer,
                                 options={"require": ["exp"]})
        elif algorithm == settings.SUPABASE_JWT_ALGORITHM == "HS256":
            if is_production and (not issuer or settings.SUPABASE_JWT_SECRET.startswith("govexa-super-secret")):
                raise credentials_exception
            payload = jwt.decode(
                token, settings.SUPABASE_JWT_SECRET, algorithms=["HS256"],
                audience="authenticated" if is_production else None,
                issuer=issuer if is_production else None,
                options={"verify_aud": is_production, "require": ["exp"]},
            )
        else:
            raise credentials_exception

        user_id: Optional[str] = payload.get("sub")
        email: Optional[str] = payload.get("email")

        if not user_id or not email:
            raise credentials_exception

        # Determine admin privileges from Supabase app_metadata or whitelist
        app_metadata = payload.get("app_metadata", {})
        roles: List[str] = []
        if isinstance(app_metadata.get("roles"), list):
            roles = app_metadata["roles"]
        elif isinstance(app_metadata.get("role"), str):
            roles = [app_metadata["role"]]

        is_admin = (
            "admin" in roles
            or email in settings.ADMIN_EMAILS
            or payload.get("role") == "service_role"
        )

        return AuthenticatedUser(
            id=user_id,
            email=email,
            role="admin" if is_admin else "student",
            is_admin=is_admin,
            raw_claims=payload,
        )

    except jwt.PyJWTError:
        raise credentials_exception

def create_access_token(
    data: Dict[str, Any],
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Generate signed JWT token for test suites and session mocking."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(hours=24)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SUPABASE_JWT_SECRET, algorithm=settings.SUPABASE_JWT_ALGORITHM)
    return encoded_jwt
