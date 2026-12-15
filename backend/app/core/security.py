import hmac
import secrets
import threading
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

import jwt
from passlib.context import CryptContext

from app.core.config import settings

pwd_context = CryptContext(schemes=["argon2"], deprecated="auto")

# Precomputed dummy hash to equalize timing when a login email does not exist.
_DUMMY_HASH = pwd_context.hash("timing-attack-mitigation-placeholder")

# In-memory token revocation store: maps jti -> expiry timestamp (UTC epoch seconds).
_revoked_tokens: Dict[str, float] = {}
_revoked_lock = threading.Lock()


def hash_password(plain_password: str) -> str:
    return pwd_context.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return pwd_context.verify(plain_password, hashed_password)
    except Exception:
        return False


def verify_dummy_password(plain_password: str) -> None:
    try:
        pwd_context.verify(plain_password, _DUMMY_HASH)
    except Exception:
        pass


def create_access_token(
    user_id: int,
    email: str,
    expires_delta: Optional[timedelta] = None,
) -> str:
    now = datetime.now(timezone.utc)
    delta = expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    expire = now + delta
    payload: Dict[str, Any] = {
        "sub": str(user_id),
        "email": email,
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
        "jti": uuid.uuid4().hex,
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
            options={"require": ["sub", "exp", "jti"]},
        )
    except jwt.PyJWTError:
        return None

    jti = payload.get("jti")
    if not jti or is_token_revoked(str(jti)):
        return None
    return payload


def revoke_token(jti: str, exp_timestamp: float) -> None:
    now_ts = datetime.now(timezone.utc).timestamp()
    with _revoked_lock:
        # Opportunistically purge expired entries.
        expired_keys = [k for k, v in _revoked_tokens.items() if v <= now_ts]
        for key in expired_keys:
            _revoked_tokens.pop(key, None)
        _revoked_tokens[jti] = float(exp_timestamp)


def is_token_revoked(jti: str) -> bool:
    now_ts = datetime.now(timezone.utc).timestamp()
    with _revoked_lock:
        exp = _revoked_tokens.get(jti)
        if exp is None:
            return False
        if exp <= now_ts:
            _revoked_tokens.pop(jti, None)
            return False
        return True


def generate_csrf_token() -> str:
    return secrets.token_urlsafe(32)


def verify_csrf_token(cookie_token: Optional[str], header_token: Optional[str]) -> bool:
    if not cookie_token or not header_token:
        return False
    return hmac.compare_digest(cookie_token, header_token)
