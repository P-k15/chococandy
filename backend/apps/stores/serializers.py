"""Serializers for public read-only Store and ServiceablePincode APIs."""
from rest_framework import serializers

from .models import Store


class StoreSerializer(serializers.ModelSerializer):
    """Store payload embedding active serviceable pincodes cleanly without extra queries."""

    serviceable_pincodes = serializers.SerializerMethodField()
    has_serviceable_pincodes = serializers.SerializerMethodField()

    class Meta:
        model = Store
        fields = (
            'id',
            'name',
            'slug',
            'address',
            'city',
            'state',
            'pincode',
            'phone_number',
            'email',
            'latitude',
            'longitude',
            'is_active',
            'serviceable_pincodes',
            'has_serviceable_pincodes',
            'created_at',
            'updated_at',
        )

    def _get_pincodes(self, obj: Store) -> list[str]:
        prefetched = getattr(obj, 'active_pincodes', None)
        if prefetched is not None:
            return [item.pincode for item in prefetched]
        return list(
            obj.serviceable_pincodes.filter(is_active=True)
            .order_by('pincode')
            .values_list('pincode', flat=True)
        )

    def get_serviceable_pincodes(self, obj: Store) -> list[str]:
        return self._get_pincodes(obj)

    def get_has_serviceable_pincodes(self, obj: Store) -> bool:
        return len(self._get_pincodes(obj)) > 0
