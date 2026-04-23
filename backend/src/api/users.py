from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel

from src.api import deps
from src.models.models import User, Tenant

router = APIRouter()

class UserResponse(BaseModel):
    id: UUID
    email: str
    full_name: Optional[str]
    role: str
    tenant_id: UUID
    is_active: bool
    created_at: str
    updated_at: str

    class Config:
        from_attributes = True

class UserUpdate(BaseModel):
    role: Optional[str] = None
    full_name: Optional[str] = None
    is_active: Optional[bool] = None

class UserCreate(BaseModel):
    user_id: str
    email: str
    full_name: Optional[str] = None
    role: str = "employee"
    tenant_id: Optional[str] = None

@router.post("/register", response_model=UserResponse)
def register_user(
    user_data: UserCreate,
    db: Session = Depends(deps.get_db)
):
    """Register a new user from Supabase auth."""
    existing_user = db.query(User).filter(User.id == UUID(user_data.user_id)).first()
    if existing_user:
        return UserResponse(
            id=existing_user.id,
            email=existing_user.email,
            full_name=existing_user.full_name,
            role=existing_user.role,
            tenant_id=existing_user.tenant_id,
            is_active=existing_user.is_active,
            created_at=str(existing_user.created_at),
            updated_at=str(existing_user.updated_at)
        )
    
    tenant_id = user_data.tenant_id
    if not tenant_id:
        tenant = db.query(Tenant).first()
        if not tenant:
            tenant = Tenant(
                name="Default Organization",
                slug="default-org",
                is_active=True
            )
            db.add(tenant)
            db.commit()
            db.refresh(tenant)
        tenant_id = str(tenant.id)
    
    user = User(
        id=UUID(user_data.user_id),
        email=user_data.email,
        full_name=user_data.full_name,
        role=user_data.role,
        tenant_id=UUID(tenant_id),
        hashed_password="supabase-auth",
        is_active=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    
    return UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        tenant_id=user.tenant_id,
        is_active=user.is_active,
        created_at=str(user.created_at),
        updated_at=str(user.updated_at)
    )

@router.get("/me", response_model=UserResponse)
def get_current_user_info(
    current_user: User = Depends(deps.get_current_user)
):
    """Get current user info."""
    return UserResponse(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role,
        tenant_id=current_user.tenant_id,
        is_active=current_user.is_active,
        created_at=str(current_user.created_at),
        updated_at=str(current_user.updated_at)
    )

@router.get("/", response_model=List[UserResponse])
def get_users(
    db: Session = Depends(deps.get_db),
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(deps.get_current_user)
):
    """Get all users in the tenant."""
    users = db.query(User).filter(User.tenant_id == current_user.tenant_id).offset(skip).limit(limit).all()
    return [
        UserResponse(
            id=u.id,
            email=u.email,
            full_name=u.full_name,
            role=u.role,
            tenant_id=u.tenant_id,
            is_active=u.is_active,
            created_at=str(u.created_at),
            updated_at=str(u.updated_at)
        ) for u in users
    ]

@router.get("/{user_id}", response_model=UserResponse)
def get_user(
    user_id: UUID,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user)
):
    """Get user by ID."""
    user = db.query(User).filter(User.id == user_id, User.tenant_id == current_user.tenant_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        tenant_id=user.tenant_id,
        is_active=user.is_active,
        created_at=str(user.created_at),
        updated_at=str(user.updated_at)
    )

@router.put("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: UUID,
    user_update: UserUpdate,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user)
):
    """Update user (admin only)."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admins can update users")
    
    user = db.query(User).filter(User.id == user_id, User.tenant_id == current_user.tenant_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if user_update.role is not None:
        user.role = user_update.role
    if user_update.full_name is not None:
        user.full_name = user_update.full_name
    if user_update.is_active is not None:
        user.is_active = user_update.is_active
    
    db.commit()
    db.refresh(user)
    
    return UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        tenant_id=user.tenant_id,
        is_active=user.is_active,
        created_at=str(user.created_at),
        updated_at=str(user.updated_at)
    )