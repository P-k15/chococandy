"""API views for customer event decoration inquiries and staff inquiry supervision."""
import logging

from rest_framework import generics, status
from rest_framework.exceptions import NotFound
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsActiveAuthenticated, IsStaffOrAdmin
from config.pagination import CatalogPagination

from .models import EventInquiry, EventType, InquiryStatus
from .serializers import (
    AdminEventInquiryUpdateSerializer,
    CreateEventInquirySerializer,
    EventInquirySerializer,
)

logger = logging.getLogger('apps.events')


class EventInquiryListCreateView(generics.ListCreateAPIView):
    """List the authenticated customer's event inquiries or submit a new inquiry."""

    permission_classes = [IsActiveAuthenticated]
    pagination_class = CatalogPagination
    serializer_class = EventInquirySerializer

    def get_queryset(self):
        return (
            EventInquiry.objects.filter(user=self.request.user)
            .select_related('store', 'user')
            .order_by('-created_at')
        )

    def create(self, request: Request, *args: object, **kwargs: object) -> Response:
        serializer = CreateEventInquirySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        inquiry = EventInquiry.objects.create(
            user=request.user,
            event_type=validated['event_type'],
            customer_name=validated['customer_name'],
            email=validated['email'].strip(),
            phone_number=validated['phone_number'],
            store=validated.get('store_id'),
            event_date=validated.get('event_date'),
            guest_count=validated.get('guest_count'),
            message=validated.get('message'),
            inquiry_status=InquiryStatus.NEW,
        )
        inquiry = EventInquiry.objects.select_related('store', 'user').get(pk=inquiry.pk)
        logger.info('Created event inquiry id=%s user_id=%s', inquiry.id, request.user.id)
        return Response(
            {
                'message': 'Thank you! Our celebration team has received your event inquiry.',
                'inquiry': EventInquirySerializer(inquiry).data,
            },
            status=status.HTTP_201_CREATED,
        )


class AdminEventInquiryListView(generics.ListAPIView):
    """Staff-only listing of all storefront event inquiries with optional filters."""

    permission_classes = [IsStaffOrAdmin]
    pagination_class = CatalogPagination
    serializer_class = EventInquirySerializer

    def get_queryset(self):
        queryset = EventInquiry.objects.select_related('store', 'user').order_by('-created_at')
        inquiry_status = self.request.query_params.get('inquiry_status')
        if inquiry_status and inquiry_status in InquiryStatus.values:
            queryset = queryset.filter(inquiry_status=inquiry_status)
        event_type = self.request.query_params.get('event_type')
        if event_type and event_type in EventType.values:
            queryset = queryset.filter(event_type=event_type)
        store_id = self.request.query_params.get('store_id')
        if store_id and store_id.isdigit():
            queryset = queryset.filter(store_id=int(store_id))
        return queryset


class AdminEventInquiryDetailView(APIView):
    """Staff-only inspection and status update endpoint for a single event inquiry."""

    permission_classes = [IsStaffOrAdmin]

    @staticmethod
    def _get_inquiry(inquiry_id) -> EventInquiry:
        inquiry = EventInquiry.objects.select_related('store', 'user').filter(id=inquiry_id).first()
        if inquiry is None:
            raise NotFound('Event inquiry was not found.')
        return inquiry

    def get(self, request: Request, inquiry_id) -> Response:
        inquiry = self._get_inquiry(inquiry_id)
        return Response(EventInquirySerializer(inquiry).data, status=status.HTTP_200_OK)

    def patch(self, request: Request, inquiry_id) -> Response:
        inquiry = self._get_inquiry(inquiry_id)
        serializer = AdminEventInquiryUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        inquiry.inquiry_status = serializer.validated_data['inquiry_status']
        inquiry.save(update_fields=['inquiry_status', 'updated_at'])
        logger.info(
            'Updated event inquiry id=%s status=%s by staff_id=%s',
            inquiry.id,
            inquiry.inquiry_status,
            request.user.id,
        )
        return Response(EventInquirySerializer(inquiry).data, status=status.HTTP_200_OK)
