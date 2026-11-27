"""Public read-only API views for product listing, search, and detail retrieval."""
import uuid

from rest_framework.exceptions import NotFound
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from config.pagination import CatalogPagination

from .filters import apply_product_filters, apply_product_search, get_public_product_queryset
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
