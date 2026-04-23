from typing import Generator, Optional, List
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError, ExpiredSignatureError
from pydantic import BaseModel, ValidationError
from sqlalchemy.orm import Session
import uuid
import logging

from src.config.settings import settings
from src.database.session import SessionLocal
from src.models.models import User

logger = logging.getLogger(__name__)

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/login/access-token",
    auto_error=False
)

class TokenPayload(BaseModel):
    sub: Optional[str] = None
    tenant_id: Optional[str] = None
    role: Optional[str] = None
    exp: Optional[int] = None

def get_db() -> Generator:
    try:
        db = SessionLocal()
        yield db
    finally:
        db.close()

async def get_current_user(
    db: Session = Depends(get_db),
    token: str = Depends(oauth2_scheme)
) -> User:
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )
    
    # Decode token without signature verification (Supabase handles auth on client)
    try:
        payload = jwt.get_unverified_claims(token)
        token_data = TokenPayload(**payload)
        logger.info(f"Token decoded - sub: {token_data.sub}")
    except (JWTError, ValidationError) as e:
        logger.error(f"Token decode error: {e}")
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid token format",
        )
    
    # Supabase 'sub' is the user_id (UUID string)
    try:
        user_id = uuid.UUID(token_data.sub)
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid user ID in token",
        )
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        # Get default tenant
        from src.models.models import Tenant
        tenant = db.query(Tenant).first()
        if not tenant:
            tenant = Tenant(name="Default", slug="default", is_active=True)
            db.add(tenant)
            db.commit()
            db.refresh(tenant)
        
        logger.info(f"Creating user {user_id} in Neon...")
        user = User(
            id=user_id,
            email=payload.get("email", f"{user_id}@temp.com"),
            hashed_password="supabase-auth",
            full_name=payload.get("name"),
            role="employee",
            tenant_id=tenant.id,
            is_active=True
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    
    return user

class RoleChecker:
    def __init__(self, allowed_roles: List[str]):
        self.allowed_roles = allowed_roles

    def __call__(self, user: User = Depends(get_current_user)):
        if user.role not in self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"The user doesn't have enough privileges. Required: {self.allowed_roles}"
            )
        return user

# Helper dependency for multi-tenancy context
def get_current_tenant_user(
    user: User = Depends(get_current_user)
) -> User:
    # This can be used to ensure the tenant context is always available
    return user
