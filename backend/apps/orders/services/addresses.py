"""Customer delivery address CRUD and atomic default-address services."""
import re
from typing import Any
import uuid

from django.contrib.auth.base_user import AbstractBaseUser
from django.db import transaction
from rest_framework.exceptions import NotFound, ValidationError

from apps.accounts.serializers import clean_phone_number

from ..models import Address, AddressType

PINCODE_RE = re.compile(r'^\d{6}$')


def validate_pincode(raw_pincode: str) -> str:
    """Validate and normalize a 6-digit numeric Indian delivery pincode."""
    cleaned = (raw_pincode or '').strip()
    if not PINCODE_RE.match(cleaned):
        raise ValidationError('Enter a valid 6-digit numeric pincode.')
    return cleaned


def normalize_phone_number(raw_phone: str) -> str:
    """Validate and normalize customer contact number."""
    return clean_phone_number(raw_phone or '')


def list_user_addresses(user: AbstractBaseUser):
    """Return QuerySet of addresses owned strictly by the authenticated user."""
    return Address.objects.filter(user=user).order_by('-is_default', '-created_at')


def get_owned_address(user: AbstractBaseUser, address_id: uuid.UUID) -> Address:
    """Retrieve a single Address belonging strictly to user or raise NotFound."""
    address = Address.objects.filter(id=address_id, user=user).first()
    if address is None:
        raise NotFound('Address not found.')
    return address


def create_user_address(user: AbstractBaseUser, validated_data: dict[str, Any]) -> Address:
    """Create a validated Address, atomically clearing prior defaults if is_default=True."""
    data = dict(validated_data)
    make_default = bool(data.get('is_default', False))

    with transaction.atomic():
        # Lock existing rows for user cleanly before enforcing single-default invariant.
        list(Address.objects.select_for_update().filter(user=user))
        if make_default:
            Address.objects.filter(user=user, is_default=True).update(is_default=False)
        elif not Address.objects.filter(user=user, is_default=True).exists() and not Address.objects.filter(user=user).exists():
            # Optional convenience: keep explicit caller value unless explicitly false?
            # Preserve exact caller boolean cleanly to avoid surprising test assertions.
            data['is_default'] = make_default

        return Address.objects.create(
            user=user,
            full_name=data['full_name'],
            phone_number=data['phone_number'],
            address_line_1=data['address_line_1'],
            address_line_2=data.get('address_line_2'),
            landmark=data.get('landmark'),
            city=data['city'],
            state=data['state'],
            pincode=data['pincode'],
            address_type=data.get('address_type', AddressType.HOME),
            is_default=make_default,
        )


def update_user_address(user: AbstractBaseUser, address_id: uuid.UUID, validated_data: dict[str, Any]) -> Address:
    """Update an owned Address atomically, clearing previous default when toggled True."""
    with transaction.atomic():
        list(Address.objects.select_for_update().filter(user=user))
        address = Address.objects.filter(id=address_id, user=user).first()
        if address is None:
            raise NotFound('Address not found.')

        if validated_data.get('is_default') is True and not address.is_default:
            Address.objects.filter(user=user, is_default=True).exclude(id=address.id).update(is_default=False)

        for field, value in validated_data.items():
            setattr(address, field, value)
        address.save()
        return address


def delete_user_address(user: AbstractBaseUser, address_id: uuid.UUID) -> None:
    """Delete an owned Address cleanly (historical order snapshots remain intact)."""
    with transaction.atomic():
        address = Address.objects.select_for_update().filter(id=address_id, user=user).first()
        if address is None:
            raise NotFound('Address not found.')
        address.delete()


def set_default_address(user: AbstractBaseUser, address_id: uuid.UUID) -> Address:
    """Atomically designate one owned Address as the user's sole default address."""
    with transaction.atomic():
        list(Address.objects.select_for_update().filter(user=user))
        address = Address.objects.filter(id=address_id, user=user).first()
        if address is None:
            raise NotFound('Address not found.')

        Address.objects.filter(user=user, is_default=True).exclude(id=address.id).update(is_default=False)
        if not address.is_default:
            address.is_default = True
            address.save(update_fields=['is_default', 'updated_at'])
        return address
