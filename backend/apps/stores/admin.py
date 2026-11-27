"""Django Admin configuration for stores and serviceable pincodes."""
from django.contrib import admin

from .models import ServiceablePincode, Store


class ServiceablePincodeInline(admin.TabularInline):
    model = ServiceablePincode
    extra = 1
    fields = ('pincode', 'is_active', 'created_at')
    readonly_fields = ('created_at',)


@admin.register(Store)
class StoreAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'slug', 'city', 'state', 'pincode', 'is_active', 'created_at')
    list_filter = ('is_active', 'city', 'state')
    search_fields = ('name', 'slug', 'city', 'state', 'pincode')
    ordering = ('id',)
    readonly_fields = ('created_at', 'updated_at')
    prepopulated_fields = {'slug': ('name',)}
    inlines = (ServiceablePincodeInline,)


@admin.register(ServiceablePincode)
class ServiceablePincodeAdmin(admin.ModelAdmin):
    list_display = ('pincode', 'store', 'is_active', 'created_at')
    list_filter = ('is_active', 'store')
    search_fields = ('pincode', 'store__name')
    ordering = ('store', 'pincode')
    readonly_fields = ('id', 'created_at')
