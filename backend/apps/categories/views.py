"""Public read-only API views for categories and category-scoped product listings."""
from django.db.models import Count, Prefetch, Q
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.products.filters import apply_product_filters, get_public_product_queryset
from apps.products.serializers import ProductListSerializer
from config.pagination import CatalogPagination

from .models import Category
from .serializers import CategoryDetailSerializer, CategorySerializer


def _base_active_category_queryset():
    active_children = Prefetch(
        'children',
        queryset=Category.objects.filter(is_active=True).order_by('display_order', 'id'),
        to_attr='active_children',
    )
    return (
        Category.objects.filter(is_active=True)
        .select_related('parent')
        .prefetch_related(active_children)
        .annotate(product_count=Count('products', filter=Q(products__is_active=True)))
        .order_by('display_order', 'id')
    )


class CategoryListView(APIView):
    """GET /api/categories/ — list active categories with optional ?parent= filtering."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request: Request) -> Response:
        qs = _base_active_category_queryset()
        parent_param = request.query_params.get('parent')
        if parent_param is not None:
            token = parent_param.strip()
            if not token:
                raise ValidationError({'parent': 'Parent filter cannot be empty when supplied.'})
            if token.lower() in {'null', 'root', 'none'}:
                qs = qs.filter(parent__isnull=True)
            elif token.isdigit():
                qs = qs.filter(parent_id=int(token), parent__is_active=True)
            else:
                qs = qs.filter(parent__slug=token, parent__is_active=True)

        serializer = CategorySerializer(qs, many=True, context={'request': request})
        return Response({'count': len(serializer.data), 'results': serializer.data})


class CategoryDetailView(APIView):
    """GET /api/categories/<slug>/ — retrieve active category details and child categories."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request: Request, slug: str) -> Response:
        category = _base_active_category_queryset().filter(slug=slug).first()
        if category is None:
            raise NotFound('Category not found.')
        serializer = CategoryDetailSerializer(category, context={'request': request})
        return Response(serializer.data)


class CategoryProductsView(ListAPIView):
    """GET /api/categories/<slug>/products/ — paginated products within an active category."""

    permission_classes = [AllowAny]
    authentication_classes = []
    serializer_class = ProductListSerializer
    pagination_class = CatalogPagination

    def get_queryset(self):
        slug = self.kwargs['slug']
        category = Category.objects.filter(slug=slug, is_active=True).first()
        if category is None:
            raise NotFound('Category not found.')
        base_qs = get_public_product_queryset().filter(category=category)
        return apply_product_filters(base_qs, self.request.query_params, allow_category_filter=False)
