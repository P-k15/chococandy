"""Root URL configuration for CHOCOCANDY API."""
import io
import uuid

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import FileResponse, HttpResponse
from django.urls import include, path, re_path
from django.views.static import serve

from apps.products.admin_views import (
    AdminBulkImageUploadView,
    AdminBulkProductUploadView,
    AdminCategoryImageUploadView,
    AdminCategoryManagementView,
    AdminCategoryReassignProductsView,
    AdminCouponDetailView,
    AdminCouponManagementView,
    AdminCustomerManagementView,
    AdminOrderManagementView,
    AdminProductDetailView,
    AdminProductListCreateView,
    AdminStorePincodeView,
    AdminStoreSettingsView,
)
from apps.products.models import StoredImage
from .admin_views import AdminOverviewView
from .api_views import ApiNotFoundView, ApiRootView, HealthCheckView

# Django Admin branding
admin.site.site_header = 'CHOCOCANDY Administration'
admin.site.site_title = 'CHOCOCANDY Admin Portal'
admin.site.index_title = 'Welcome to the CHOCOCANDY Operations Console'

def serve_media(request, path):
    # 1. Backward-compatibility: Check PostgreSQL StoredImage for matching filename or UUID
    clean_name = path.rsplit('/', 1)[-1]
    stored = StoredImage.objects.filter(filename__iexact=clean_name).first()
    if not stored:
        try:
            raw_stem = clean_name.split('.')[0]
            stored = StoredImage.objects.filter(pk=uuid.UUID(raw_stem)).first()
        except (ValueError, AttributeError):
            pass

    if stored:
        etag = f'"{stored.sha256 or stored.pk}"'
        if_none_match = request.headers.get('If-None-Match')
        if if_none_match and if_none_match.strip() == etag:
            return HttpResponse(status=304)

        buf = io.BytesIO(bytes(stored.data))
        response = FileResponse(buf, content_type=stored.content_type)
        response['Content-Length'] = str(stored.size_bytes or len(stored.data))
        response['ETag'] = etag
        response['Cache-Control'] = 'public, max-age=86400'
        response['X-Content-Type-Options'] = 'nosniff'
        return response

    return serve(request, path, document_root=settings.MEDIA_ROOT)


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', ApiRootView.as_view(), name='api-root'),
    path('api/health/', HealthCheckView.as_view(), name='api-health'),
    path('api/auth/', include('apps.accounts.urls')),
    path('api/categories/', include('apps.categories.urls')),
    path('api/products/', include('apps.products.urls')),
    path('api/stores/', include('apps.stores.urls')),
    path('api/cart/', include('apps.cart.urls')),
    path('api/wishlist/', include('apps.wishlist.urls')),
    path('api/coupons/', include('apps.cart.coupon_urls')),
    path('api/addresses/', include('apps.orders.address_urls')),
    path('api/checkout/', include('apps.orders.checkout_urls')),
    path('api/orders/', include('apps.orders.urls')),
    path('api/payments/', include('apps.orders.payment_urls')),
    path('api/events/', include('apps.events.urls')),
    # Staff / Admin Portal Management APIs
    path('api/admin/overview/', AdminOverviewView.as_view(), name='admin-overview'),
    path('api/admin/products/', AdminProductListCreateView.as_view(), name='admin-product-list-create'),
    path('api/admin/products/template/', AdminBulkProductUploadView.as_view(), name='admin-product-template'),
    path('api/admin/products/bulk-preview/', AdminBulkProductUploadView.as_view(), name='admin-product-bulk-preview'),
    path('api/admin/products/bulk-import/', AdminBulkProductUploadView.as_view(), name='admin-product-bulk-import'),
    path('api/admin/products/bulk-images/', AdminBulkImageUploadView.as_view(), name='admin-product-bulk-images'),
    path('api/admin/products/<uuid:pk>/', AdminProductDetailView.as_view(), name='admin-product-detail'),
    path('api/admin/categories/', AdminCategoryManagementView.as_view(), name='admin-categories'),
    path('api/admin/categories/<int:pk>/', AdminCategoryManagementView.as_view(), name='admin-category-detail'),
    path('api/admin/categories/<int:pk>/reassign-products/', AdminCategoryReassignProductsView.as_view(), name='admin-category-reassign-products'),
    path('api/admin/categories/upload-image/', AdminCategoryImageUploadView.as_view(), name='admin-category-upload-image'),
    path('api/admin/orders/', AdminOrderManagementView.as_view(), name='admin-orders'),
    path('api/admin/orders/<uuid:pk>/', AdminOrderManagementView.as_view(), name='admin-order-detail'),
    path('api/admin/customers/', AdminCustomerManagementView.as_view(), name='admin-customers'),
    path('api/admin/customers/<int:pk>/', AdminCustomerManagementView.as_view(), name='admin-customer-detail'),
    path('api/admin/coupons/', AdminCouponManagementView.as_view(), name='admin-coupons'),
    path('api/admin/coupons/<uuid:pk>/', AdminCouponDetailView.as_view(), name='admin-coupon-detail'),
    path('api/admin/store-settings/', AdminStoreSettingsView.as_view(), name='admin-store-settings'),
    path('api/admin/store-settings/pincodes/', AdminStorePincodeView.as_view(), name='admin-store-pincodes-add'),
    path('api/admin/store-settings/pincodes/<str:pincode>/', AdminStorePincodeView.as_view(), name='admin-store-pincodes-delete'),
    re_path(r'^media/(?P<path>.*)$', serve_media, name='media-serve'),
    re_path(r'^api/.+/$', ApiNotFoundView.as_view(), name='api-not-found'),
]

if settings.DEBUG:
    from django.contrib.staticfiles.urls import staticfiles_urlpatterns
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += staticfiles_urlpatterns()

handler404 = 'config.exceptions.api_not_found_view'
handler500 = 'config.exceptions.api_server_error_view'
