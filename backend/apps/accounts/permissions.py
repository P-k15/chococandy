"""Reusable DRF permission classes and role helpers for CHOCOCANDY."""
from typing import Any

from rest_framework.permissions import BasePermission
from rest_framework.request import Request
from rest_framework.views import APIView


def get_user_role(user: Any) -> str:
    """Resolve safe role label from Django's built-in auth.User privilege flags."""
    if not user or not getattr(user, 'is_authenticated', False):
        return 'anonymous'
    if getattr(user, 'is_superuser', False):
        return 'admin'
    if getattr(user, 'is_staff', False):
        return 'staff'
    return 'customer'


class IsActiveAuthenticated(BasePermission):
    """Allow access only to authenticated users whose account is active."""

    def has_permission(self, request: Request, view: APIView) -> bool:
        user = request.user
        return bool(user and user.is_authenticated and user.is_active)


class IsCustomerUser(BasePermission):
    """Allow access strictly to active non-staff customer accounts."""

    def has_permission(self, request: Request, view: APIView) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and not user.is_staff
            and not user.is_superuser
        )


class IsStaffOrAdmin(BasePermission):
    """Allow access only to active staff or superuser accounts."""

    def has_permission(self, request: Request, view: APIView) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and (user.is_staff or user.is_superuser)
        )


class IsOwnerOrStaff(BasePermission):
    """Object-level check allowing resource owners or active staff/admins."""

    def has_object_permission(self, request: Request, view: APIView, obj: Any) -> bool:
        user = request.user
        if not (user and user.is_authenticated and user.is_active):
            return False
        if user.is_staff or user.is_superuser:
            return True
        return obj == user or getattr(obj, 'user_id', None) == user.id
