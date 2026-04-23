from typing import Optional
from datetime import datetime, timedelta
from fastapi import APIRouter, HTTPException, status, Depends
from fastapi.security import OAuth2PasswordRequestForm
from passlib.context import CryptContext
from jose import jwt
from pydantic import BaseModel

from src.config.settings import settings
from src.database.session import SessionLocal
from src.models.models import User

router = APIRouter()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

class Token(BaseModel):
    access_token: str
    token_type: str
    user_id: str
    role: str

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(hours=24))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.SUPABASE_JWT_SECRET, algorithm=settings.SUPABASE_JWT_ALGORITHM)

@router.post("/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends()):
    """Login with email and password."""
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == form_data.username).first()
        
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password",
                headers={"WWW-Authenticate": "Bearer"},
            )
        
        if not pwd_context.verify(form_data.password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password",
                headers={"WWW-Authenticate": "Bearer"},
            )
        
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User is inactive"
            )
        
        access_token = create_access_token(
            data={"sub": str(user.id), "role": user.role, "tenant_id": str(user.tenant_id)}
        )
        
        return Token(
            access_token=access_token,
            token_type="bearer",
            user_id=str(user.id),
            role=user.role
        )
    finally:
        db.close()

@router.post("/register", response_model=Token)
def register(
    email: str,
    password: str,
    full_name: Optional[str] = None,
    tenant_id: Optional[str] = None
):
    """Register a new user."""
    db = SessionLocal()
    try:
        existing_user = db.query(User).filter(User.email == email).first()
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered"
            )
        
        if not tenant_id:
            tenant_id_obj = db.query(User).first().tenant_id if db.query(User).first() else None
        else:
            from uuid import UUID
            tenant_id_obj = UUID(tenant_id)
        
        hashed_password = pwd_context.hash(password)
        user = User(
            email=email,
            hashed_password=hashed_password,
            full_name=full_name,
            role="employee",
            tenant_id=tenant_id_obj,
            is_active=True
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        
        access_token = create_access_token(
            data={"sub": str(user.id), "role": user.role, "tenant_id": str(user.tenant_id)}
        )
        
        return Token(
            access_token=access_token,
            token_type="bearer",
            user_id=str(user.id),
            role=user.role
        )
    finally:
        db.close()