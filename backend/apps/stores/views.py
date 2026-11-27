"""Public read-only API views for store listing, store detail, and pincode serviceability."""
import re

from django.db.models import Prefetch
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ServiceablePincode, Store
from .serializers import StoreSerializer

PINCODE_RE = re.compile(r'^\d{6}$')


def _active_stores_queryset():
    active_pins = Prefetch(
        'serviceable_pincodes',
        queryset=ServiceablePincode.objects.filter(is_active=True).order_by('pincode'),
        to_attr='active_pincodes',
    )
    return Store.objects.filter(is_active=True).prefetch_related(active_pins).order_by('id')


class StoreListView(APIView):
    """GET /api/stores/ — list active stores with serviceable pincode summaries."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request: Request) -> Response:
        stores = _active_stores_queryset()
        serializer = StoreSerializer(stores, many=True, context={'request': request})
        return Response({'count': len(serializer.data), 'results': serializer.data})


class StoreDetailView(APIView):
    """GET /api/stores/<store_id>/ — retrieve full details for an active store."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request: Request, store_id: int) -> Response:
        store = _active_stores_queryset().filter(id=store_id).first()
        if store is None:
            raise NotFound('Store not found.')
        return Response(StoreSerializer(store, context={'request': request}).data)


class StoreServiceabilityView(APIView):
    """GET /api/stores/serviceability/?pincode=<pincode> — check pincode delivery coverage."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request: Request) -> Response:
        raw_pincode = (request.query_params.get('pincode') or '').strip()
        if not raw_pincode:
            raise ValidationError({'pincode': 'A 6-digit pincode query parameter is required.'})
        if not PINCODE_RE.match(raw_pincode):
            raise ValidationError({'pincode': 'Enter a valid 6-digit numeric pincode.'})

        matching_stores = _active_stores_queryset().filter(
            serviceable_pincodes__pincode=raw_pincode,
            serviceable_pincodes__is_active=True,
        ).distinct()

        store_list = list(matching_stores)
        serialized = StoreSerializer(store_list, many=True, context={'request': request}).data
        is_serviceable = len(store_list) > 0
        if is_serviceable:
            names = ', '.join(s.name for s in store_list)
            message = f'Delivery is available for pincode {raw_pincode} via {names}.'
        else:
            message = f'Delivery is not currently available for pincode {raw_pincode}.'

        return Response(
            {
                'pincode': raw_pincode,
                'is_serviceable': is_serviceable,
                'stores': serialized,
                'message': message,
            }
        )
