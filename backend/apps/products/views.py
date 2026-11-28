"""Public read-only API views for product listing, search, and detail retrieval."""
import io
import uuid

from django.http import FileResponse, HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from config.pagination import CatalogPagination

from .filters import apply_product_filters, apply_product_search, get_public_product_queryset
from .models import StoredImage
from .serializers import ProductDetailSerializer, ProductListSerializer


class ProductListView(ListAPIView):
    """GET /api/products/ — paginated, filterable, sortable public catalog listing."""

    permission_classes = [AllowAny]
    authentication_classes = []
    serializer_class = ProductListSerializer
    pagination_class = CatalogPagination

    def get_queryset(self):
        return apply_product_filters(get_public_product_queryset(), self.request.query_params)


class ProductSearchView(ListAPIView):
    """GET /api/products/search/?q=<query> — paginated database search over active products."""

    permission_classes = [AllowAny]
    authentication_classes = []
    serializer_class = ProductListSerializer
    pagination_class = CatalogPagination

    def get_queryset(self):
        base_qs = get_public_product_queryset()
        raw_query = (self.request.query_params.get('q') or self.request.query_params.get('search') or '').strip()
        if not raw_query:
            return base_qs.none()
        searched = apply_product_search(base_qs, raw_query)
        return apply_product_filters(searched, self.request.query_params)


class ProductDetailView(APIView):
    """GET /api/products/<identifier>/ — retrieve active product by UUID, slug, or external_id."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request: Request, identifier: str) -> Response:
        qs = get_public_product_queryset(include_specs=True)
        product = None

        try:
            parsed_uuid = uuid.UUID(identifier)
            product = qs.filter(id=parsed_uuid).first()
        except ValueError:
            pass

        if product is None and identifier.isdigit():
            product = qs.filter(external_id=int(identifier)).first()

        if product is None:
            product = qs.filter(slug=identifier).first()

        if product is None:
            raise NotFound('Product not found.')

        serializer = ProductDetailSerializer(product, context={'request': request})
        return Response(serializer.data)


class ProductImageView(APIView):
    """GET /api/products/images/<uuid:pk>/ — public streaming endpoint serving PostgreSQL-stored image binaries."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(
        self,
        request: Request,
        pk: uuid.UUID | None = None,
        filename: str | None = None,
        name: str | None = None,
    ) -> HttpResponse:
        stored_image = None
        if pk is not None:
            stored_image = StoredImage.objects.filter(pk=pk).first()
        elif name:
            try:
                raw_stem = name.split('.')[0]
                val_uuid = uuid.UUID(raw_stem)
                stored_image = StoredImage.objects.filter(pk=val_uuid).first()
            except ValueError:
                pass
            if not stored_image:
                clean_name = name.rsplit('/', 1)[-1]
                stored_image = StoredImage.objects.filter(filename__iexact=clean_name).first()

        if not stored_image:
            raise NotFound('Image not found.')

        etag = f'"{stored_image.sha256 or stored_image.pk}"'
        if_none_match = request.headers.get('If-None-Match')
        if if_none_match and if_none_match.strip() == etag:
            return HttpResponse(status=status.HTTP_304_NOT_MODIFIED)

        buf = io.BytesIO(bytes(stored_image.data))
        response = FileResponse(buf, content_type=stored_image.content_type)
        response['Content-Length'] = str(stored_image.size_bytes or len(stored_image.data))
        response['ETag'] = etag
        response['Cache-Control'] = 'public, max-age=31536000, immutable'
        response['X-Content-Type-Options'] = 'nosniff'
        return response

