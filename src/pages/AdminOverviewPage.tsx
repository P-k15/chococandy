import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AssetImage, ToastNotice, type ToastNoticeData } from '@/components';
import { getFrontendEnv } from '@/config/env';
import { ROUTES } from '@/config/routes';
import { useAuth } from '@/context';
import { CURRENCY_SYMBOL } from '@/data';
import { adminApi, eventsApi, isApiError, resolveMediaUrl } from '@/services/api';
import type {
  ApiAdminBulkImageResult,
  ApiAdminBulkImportResult,
  ApiAdminBulkPreviewResult,
  ApiAdminCategory,
  ApiAdminCoupon,
  ApiAdminCustomer,
  ApiAdminCustomerDetail,
  ApiAdminOverview,
  ApiAdminProduct,
  ApiAdminStoreSettings,
  ApiEventInquiry,
  ApiOrderDetail,
  EventInquiryStatus,
} from '@/types';

export type AdminTab =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'bulk-upload'
  | 'bulk-images'
  | 'stock'
  | 'orders'
  | 'customers'
  | 'coupons'
  | 'inquiries'
  | 'settings';

export function AdminOverviewPage() {
  const { user, isInitializing } = useAuth();
  const isStaffUser = user?.role === 'staff' || user?.role === 'admin';
  const { djangoAdminUrl } = getFrontendEnv();

  // Navigation State
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTabParam = searchParams.get('tab');
  const normalizedInitialTab: AdminTab =
    initialTabParam === 'bulk' || initialTabParam === 'bulk-upload'
      ? 'bulk-upload'
      : (initialTabParam as AdminTab) || 'dashboard';

  const [activeTab, setActiveTabState] = useState<AdminTab>(normalizedInitialTab);

  const setActiveTab = useCallback((tab: AdminTab) => {
    setActiveTabState(tab);
    setSearchParams({ tab });
  }, [setSearchParams]);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'bulk' || tabParam === 'bulk-upload') {
      setActiveTabState('bulk-upload');
    } else if (tabParam && tabParam !== activeTab) {
      setActiveTabState(tabParam as AdminTab);
    }
  }, [searchParams, activeTab]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState<ToastNoticeData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Dashboard Overview Data
  const [overview, setOverview] = useState<ApiAdminOverview | null>(null);

  // Products Data
  const [products, setProducts] = useState<readonly ApiAdminProduct[]>([]);
  const [productCount, setProductCount] = useState(0);
  const [productPage, setProductPage] = useState(1);
  const [productTotalPages, setProductTotalPages] = useState(1);
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('');
  const [productStockFilter, setProductStockFilter] = useState('');

  // Categories Data & Management State
  const [categories, setCategories] = useState<readonly ApiAdminCategory[]>([]);
  const [categorySearch, setCategorySearch] = useState('');
  const [categoryStatusFilter, setCategoryStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [isCategoryLoading, setIsCategoryLoading] = useState(false);

  // Category Add / Edit Modal State
  const [editingCategory, setEditingCategory] = useState<ApiAdminCategory | null | 'new'>(null);
  const [categoryFormName, setCategoryFormName] = useState('');
  const [categoryFormSlug, setCategoryFormSlug] = useState('');
  const [categoryFormDescription, setCategoryFormDescription] = useState('');
  const [categoryFormImageUrl, setCategoryFormImageUrl] = useState('');
  const [categoryFormDisplayOrder, setCategoryFormDisplayOrder] = useState('0');
  const [categoryFormIsActive, setCategoryFormIsActive] = useState(true);
  const [categoryFormParentId, setCategoryFormParentId] = useState<number | ''>('');
  const [categoryImageFile, setCategoryImageFile] = useState<File | null>(null);
  const [categoryImagePreview, setCategoryImagePreview] = useState<string | null>(null);
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  const [categoryFormError, setCategoryFormError] = useState<string | null>(null);

  // Category Delete & Reassign State
  const [deletingCategory, setDeletingCategory] = useState<ApiAdminCategory | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState<number | ''>('');
  const [isDeletingCategory, setIsDeletingCategory] = useState(false);
  const [isReassigningProducts, setIsReassigningProducts] = useState(false);

  // Orders Data
  const [orders, setOrders] = useState<readonly ApiOrderDetail[]>([]);
  const [orderCount, setOrderCount] = useState(0);
  const [orderPage, setOrderPage] = useState(1);
  const [orderTotalPages, setOrderTotalPages] = useState(1);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<ApiOrderDetail | null>(null);

  // Inquiries Data
  const [inquiries, setInquiries] = useState<readonly ApiEventInquiry[]>([]);

  // Customers Data
  const [customers, setCustomers] = useState<readonly ApiAdminCustomer[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<ApiAdminCustomerDetail | null>(null);

  // Coupons Data
  const [coupons, setCoupons] = useState<readonly ApiAdminCoupon[]>([]);
  const [couponSearch, setCouponSearch] = useState('');
  const [showCouponModal, setShowCouponModal] = useState(false);
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponDescription, setNewCouponDescription] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percentage' | 'fixed'>('percentage');
  const [newCouponValue, setNewCouponValue] = useState('');
  const [newCouponMinCart, setNewCouponMinCart] = useState('0');
  const [newCouponExpiry, setNewCouponExpiry] = useState('');

  // Store Settings Data
  const [storeSettings, setStoreSettings] = useState<ApiAdminStoreSettings | null>(null);
  const [storeFormName, setStoreFormName] = useState('');
  const [storeFormPhone, setStoreFormPhone] = useState('');
  const [storeFormEmail, setStoreFormEmail] = useState('');
  const [storeFormAddress, setStoreFormAddress] = useState('');
  const [storeFormCity, setStoreFormCity] = useState('');
  const [storeFormState, setStoreFormState] = useState('');
  const [storeFormPincode, setStoreFormPincode] = useState('');
  const [storeFormActive, setStoreFormActive] = useState(true);
  const [newServicePincode, setNewServicePincode] = useState('');

  // Bulk Product Upload State
  const [bulkStep, setBulkStep] = useState<number>(1);
  const [selectedBulkFile, setSelectedBulkFile] = useState<File | null>(null);
  const [bulkPreview, setBulkPreview] = useState<ApiAdminBulkPreviewResult | null>(null);
  const [updateExistingSku, setUpdateExistingSku] = useState(true);
  const [bulkImportResult, setBulkImportResult] = useState<ApiAdminBulkImportResult | null>(null);
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);

  // Bulk Images State
  const [selectedImageFiles, setSelectedImageFiles] = useState<readonly File[]>([]);
  const [bulkImageResult, setBulkImageResult] = useState<ApiAdminBulkImageResult | null>(null);
  const [isUploadingImages, setIsUploadingImages] = useState(false);

  // Product Add / Edit Modal
  const [editingProduct, setEditingProduct] = useState<Partial<ApiAdminProduct> | null>(null);
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [productFormName, setProductFormName] = useState('');
  const [productFormDescription, setProductFormDescription] = useState('');
  const [productFormCategoryId, setProductFormCategoryId] = useState<number | string>('');
  const [productFormPrice, setProductFormPrice] = useState('');
  const [productFormOriginalPrice, setProductFormOriginalPrice] = useState('');
  const [productFormStock, setProductFormStock] = useState('10');
  const [productFormSku, setProductFormSku] = useState('');
  const [productFormImageUrl, setProductFormImageUrl] = useState('');
  const [productFormIsAvailable, setProductFormIsAvailable] = useState(true);
  const [productFormIsActive, setProductFormIsActive] = useState(true);

  // Confirmation Action State
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
    confirmLabel?: string;
    isDanger?: boolean;
  } | null>(null);
  const [isConfirmingAction, setIsConfirmingAction] = useState(false);

  useEffect(() => {
    document.title = 'CHOCOCANDY Vendor Console';
  }, []);

  // --- Data Fetching ---
  const loadDashboard = useCallback(async () => {
    if (isInitializing || !isStaffUser) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setLoadError(null);
    try {
      const [overviewRes, ordersRes, catRes] = await Promise.all([
        adminApi.getOverview(),
        adminApi.listOrders({ page_size: 10 }),
        adminApi.listCategories(),
      ]);
      setOverview(overviewRes);
      setOrders(Array.isArray(ordersRes?.results) ? ordersRes.results : []);
      setCategories(Array.isArray(catRes?.results) ? catRes.results : []);
    } catch (err) {
      setLoadError(
        isApiError(err)
          ? err.message
          : 'Could not load store data. Please ensure your backend server is running.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [isStaffUser, isInitializing]);

  const loadProducts = useCallback(
    async (page = 1) => {
      try {
        const res = await adminApi.listProducts({
          page,
          page_size: 15,
          search: productSearch || undefined,
          category: productCategoryFilter || undefined,
          stock_status: productStockFilter || undefined,
          is_active: true,
        });
        setProducts(res.results);
        setProductCount(res.count);
        setProductPage(res.page);
        setProductTotalPages(res.total_pages);
      } catch (err) {
        setToast({
          kind: 'danger',
          message: isApiError(err) ? err.message : 'Failed to load products.',
        });
      }
    },
    [productSearch, productCategoryFilter, productStockFilter],
  );

  const loadOrders = useCallback(async (page = 1, status = orderStatusFilter, search = orderSearchQuery) => {
    try {
      const params: Record<string, unknown> = { page, page_size: 15 };
      if (status && status !== 'all') {
        params.status = status;
      }
      if (search && search.trim()) {
        params.q = search.trim();
      }
      const res = await adminApi.listOrders(params);
      setOrders(res.results);
      setOrderCount(res.count);
      setOrderPage(res.page);
      setOrderTotalPages(res.total_pages);
    } catch (err) {
      setToast({
        kind: 'danger',
        message: isApiError(err) ? err.message : 'Failed to load orders.',
      });
    }
  }, [orderStatusFilter, orderSearchQuery]);

  const loadCustomers = useCallback(async (search = customerSearch) => {
    try {
      const res = await adminApi.listCustomers({ search: search || undefined });
      setCustomers(res.results);
    } catch (err) {
      setToast({
        kind: 'danger',
        message: isApiError(err) ? err.message : 'Failed to load customers.',
      });
    }
  }, [customerSearch]);

  const loadCoupons = useCallback(async (search = couponSearch) => {
    try {
      const res = await adminApi.listCoupons({ search: search || undefined });
      setCoupons(res.results);
    } catch (err) {
      setToast({
        kind: 'danger',
        message: isApiError(err) ? err.message : 'Failed to load discount coupons.',
      });
    }
  }, [couponSearch]);

  const loadInquiries = useCallback(async () => {
    try {
      const res = await eventsApi.listAdminInquiries({ page_size: 25 });
      setInquiries(res.results);
    } catch (err) {
      setToast({
        kind: 'danger',
        message: isApiError(err) ? err.message : 'Failed to load event inquiries.',
      });
    }
  }, []);

  const loadStoreSettings = useCallback(async () => {
    try {
      const res = await adminApi.getStoreSettings();
      setStoreSettings(res);
      if (res?.store) {
        setStoreFormName(res.store.name || '');
        setStoreFormPhone(res.store.phone_number || '');
        setStoreFormEmail(res.store.email || '');
        setStoreFormAddress(res.store.address || '');
        setStoreFormCity(res.store.city || '');
        setStoreFormState(res.store.state || '');
        setStoreFormPincode(res.store.pincode || '');
        setStoreFormActive(res.store.is_active ?? true);
      }
    } catch (err) {
      setToast({
        kind: 'danger',
        message: isApiError(err) ? err.message : 'Failed to load store settings.',
      });
    }
  }, []);

  useEffect(() => {
    if (!isInitializing && isStaffUser) {
      void loadDashboard();
    }
  }, [isInitializing, isStaffUser, loadDashboard]);

  // Tab switch effect
  useEffect(() => {
    if (!isStaffUser) return;
    if (activeTab === 'products' || activeTab === 'stock') {
      void loadProducts(1);
    } else if (activeTab === 'orders') {
      void loadOrders(1);
    } else if (activeTab === 'customers') {
      void loadCustomers();
    } else if (activeTab === 'coupons') {
      void loadCoupons();
    } else if (activeTab === 'inquiries') {
      void loadInquiries();
    } else if (activeTab === 'settings') {
      void loadStoreSettings();
    }
  }, [activeTab, isStaffUser, loadProducts, loadOrders, loadCustomers, loadCoupons, loadInquiries, loadStoreSettings]);

  // Helper values
  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }, []);

  // --- Handlers: Products ---
  const handleOpenAddProduct = () => {
    setEditingProduct({});
    setProductFormName('');
    setProductFormDescription('');
    setProductFormCategoryId(categories[0]?.id || '');
    setProductFormPrice('');
    setProductFormOriginalPrice('');
    setProductFormStock('15');
    setProductFormSku('');
    setProductFormImageUrl('');
    setProductFormIsAvailable(true);
    setProductFormIsActive(true);
  };

  const handleOpenEditProduct = (p: ApiAdminProduct) => {
    setEditingProduct(p);
    setProductFormName(p.name);
    setProductFormDescription('');
    setProductFormCategoryId(p.category?.id || '');
    setProductFormPrice(p.price);
    setProductFormOriginalPrice(p.original_price || '');
    setProductFormStock(String(p.stock_quantity ?? 10));
    setProductFormSku(p.sku || '');
    setProductFormImageUrl(p.image_url || '');
    setProductFormIsAvailable(p.is_available);
    setProductFormIsActive(p.is_active);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!productFormName.trim()) {
      setToast({ kind: 'danger', message: 'Please enter a product name.' });
      return;
    }
    const priceNum = parseFloat(productFormPrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      setToast({ kind: 'danger', message: 'Please enter a valid selling price greater than zero.' });
      return;
    }

    setIsSavingProduct(true);
    try {
      const payload: Record<string, unknown> = {
        name: productFormName.trim(),
        price: productFormPrice,
        original_price: productFormOriginalPrice ? productFormOriginalPrice : null,
        stock_quantity: parseInt(productFormStock, 10) || 0,
        is_available: productFormIsAvailable,
        is_active: productFormIsActive,
      };
      if (productFormCategoryId) {
        payload.category_id = Number(productFormCategoryId);
      }
      if (productFormSku.trim()) {
        payload.sku = productFormSku.trim();
      }
      if (productFormDescription.trim()) {
        payload.description = productFormDescription.trim();
      }
      if (productFormImageUrl.trim()) {
        payload.primary_image_url = productFormImageUrl.trim();
      }

      if (editingProduct?.id) {
        await adminApi.updateProduct(editingProduct.id, payload);
        setToast({ kind: 'success', message: 'Product updated successfully.' });
      } else {
        await adminApi.createProduct(payload);
        setToast({ kind: 'success', message: 'New product added to your store.' });
      }
      setEditingProduct(null);
      void loadProducts(productPage);
      void loadDashboard();
    } catch (err) {
      setToast({
        kind: 'danger',
        message: isApiError(err) ? err.message : 'Could not save product. Please check the entered fields.',
      });
    } finally {
      setIsSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (p: ApiAdminProduct) => {
    setConfirmDialog({
      title: 'Delete Product',
      message: `Are you sure you want to delete "${p.name}"? This action cannot be undone.`,
      confirmLabel: 'Delete Product',
      isDanger: true,
      onConfirm: async () => {
        try {
          const res = await adminApi.deleteProduct(p.id);
          setToast({ kind: 'success', message: res.message || `Product "${p.name}" removed.` });
          setConfirmDialog(null);
          const targetPage = products.length === 1 && productPage > 1 ? productPage - 1 : productPage;
          await loadProducts(targetPage);
          void loadDashboard();
        } catch (err: unknown) {
          const errMsg =
            (err as any)?.response?.data?.error?.message ||
            (err as any)?.message ||
            'Could not delete product. Please try again.';
          setToast({ kind: 'danger', message: errMsg });
          setConfirmDialog(null);
        }
      },
    });
  };

  const handleQuickStockUpdate = async (productId: string, newStock: number) => {
    if (newStock < 0) return;
    setBusyId(productId);
    try {
      await adminApi.updateProduct(productId, {
        stock_quantity: newStock,
        is_available: newStock > 0,
      });
      setProducts((prev) =>
        prev.map((item) =>
          item.id === productId ? { ...item, stock_quantity: newStock, is_available: newStock > 0 } : item,
        ),
      );
      setToast({ kind: 'success', message: 'Stock updated.' });
    } catch (err) {
      setToast({ kind: 'danger', message: isApiError(err) ? err.message : 'Failed to update stock.' });
    } finally {
      setBusyId(null);
    }
  };

  // --- Handlers: Orders ---
  const handleViewOrderDetail = async (orderId: string) => {
    try {
      const detail = await adminApi.getOrderDetail(orderId);
      setSelectedOrder(detail);
    } catch (err) {
      setToast({ kind: 'danger', message: isApiError(err) ? err.message : 'Could not load order details.' });
    }
  };

  const handleAdvanceOrderStatus = (orderId: string, currentStatus: string, nextStatus: string, actionLabel: string) => {
    setConfirmDialog({
      title: `${actionLabel}?`,
      message: `Update order status from "${currentStatus}" to "${nextStatus}"?`,
      onConfirm: async () => {
        setBusyId(orderId);
        try {
          await adminApi.updateOrderStatus(orderId, nextStatus);
          setToast({ kind: 'success', message: `Order marked as ${nextStatus}.` });
          if (selectedOrder?.id === orderId) {
            setSelectedOrder((prev) => (prev ? { ...prev, order_status: nextStatus } : null));
          }
          void loadOrders(orderPage);
          void loadDashboard();
        } catch (err) {
          setToast({
            kind: 'danger',
            message: isApiError(err) ? err.message : 'Status transition not allowed for this order.',
          });
        } finally {
          setBusyId(null);
          setConfirmDialog(null);
        }
      },
    });
  };

  // --- Handlers: Bulk Upload ---
  const handleBulkFileSelect = async (file: File) => {
    setSelectedBulkFile(file);
    setIsBulkProcessing(true);
    setBulkPreview(null);
    setBulkImportResult(null);
    try {
      const preview = await adminApi.previewBulkUpload(file);
      setBulkPreview(preview);
      setBulkStep(3);
    } catch (err) {
      setToast({
        kind: 'danger',
        message: isApiError(err) ? err.message : 'Failed to read sheet. Please verify it is a valid CSV or XLSX.',
      });
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleConfirmBulkImport = async () => {
    if (!selectedBulkFile) return;
    setIsBulkProcessing(true);
    try {
      const res = await adminApi.importBulkProducts(selectedBulkFile, updateExistingSku);
      setBulkImportResult(res);
      setBulkStep(6);
      setToast({
        kind: 'success',
        message: `Import complete! Added ${res.created_count} new and updated ${res.updated_count} products.`,
      });
      void loadProducts(1);
      void loadDashboard();
    } catch (err) {
      setToast({ kind: 'danger', message: isApiError(err) ? err.message : 'Import failed. Check error report.' });
    } finally {
      setIsBulkProcessing(false);
    }
  };

  // --- Handlers: Coupons ---
  const handleCreateCoupon = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCouponCode.trim()) {
      setToast({ kind: 'danger', message: 'Please enter a coupon code.' });
      return;
    }
    const val = parseFloat(newCouponValue);
    if (isNaN(val) || val <= 0) {
      setToast({ kind: 'danger', message: 'Please enter a positive discount value.' });
      return;
    }

    try {
      await adminApi.createCoupon({
        code: newCouponCode.trim(),
        description: newCouponDescription.trim(),
        discount_type: newCouponType,
        discount_value: newCouponValue,
        minimum_cart_value: newCouponMinCart || '0',
        expires_at: newCouponExpiry || undefined,
        is_active: true,
      });
      setToast({ kind: 'success', message: `Coupon "${newCouponCode.toUpperCase()}" created!` });
      setShowCouponModal(false);
      setNewCouponCode('');
      setNewCouponDescription('');
      setNewCouponValue('');
      void loadCoupons();
    } catch (err) {
      setToast({ kind: 'danger', message: isApiError(err) ? err.message : 'Could not create coupon.' });
    }
  };

  const handleToggleCouponActive = async (c: ApiAdminCoupon) => {
    try {
      await adminApi.updateCoupon(c.id, { is_active: !c.is_active });
      setCoupons((prev) => prev.map((item) => (item.id === c.id ? { ...item, is_active: !item.is_active } : item)));
      setToast({ kind: 'success', message: `Coupon ${c.code} ${!c.is_active ? 'activated' : 'deactivated'}.` });
    } catch (err) {
      setToast({ kind: 'danger', message: 'Could not update coupon status.' });
    }
  };

  const handleDeleteCoupon = (c: ApiAdminCoupon) => {
    setConfirmDialog({
      title: 'Delete Coupon',
      message: `Delete coupon "${c.code}"? Customers will no longer be able to use it.`,
      onConfirm: async () => {
        try {
          await adminApi.deleteCoupon(c.id);
          setToast({ kind: 'success', message: `Coupon "${c.code}" deleted.` });
          void loadCoupons();
        } catch (err) {
          setToast({ kind: 'danger', message: 'Could not delete coupon.' });
        } finally {
          setConfirmDialog(null);
        }
      },
    });
  };

  // --- Handlers: Store Settings ---
  const handleSaveStoreSettings = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.updateStoreSettings({
        name: storeFormName.trim(),
        phone_number: storeFormPhone.trim(),
        email: storeFormEmail.trim(),
        address: storeFormAddress.trim(),
        city: storeFormCity.trim(),
        state: storeFormState.trim(),
        pincode: storeFormPincode.trim(),
        is_active: storeFormActive,
      });
      setToast({ kind: 'success', message: 'Store information saved successfully.' });
      void loadStoreSettings();
    } catch (err) {
      setToast({ kind: 'danger', message: 'Could not update store settings.' });
    }
  };

  const handleAddPincode = async (e: FormEvent) => {
    e.preventDefault();
    const pin = newServicePincode.trim();
    if (!/^\d{6}$/.test(pin)) {
      setToast({ kind: 'danger', message: 'Please enter a valid 6-digit delivery pincode.' });
      return;
    }
    try {
      await adminApi.addStorePincode(pin);
      setToast({ kind: 'success', message: `Pincode ${pin} added to delivery serviceability.` });
      setNewServicePincode('');
      void loadStoreSettings();
    } catch (err) {
      setToast({ kind: 'danger', message: isApiError(err) ? err.message : 'Could not add pincode.' });
    }
  };

  const handleRemovePincode = async (pin: string) => {
    try {
      await adminApi.removeStorePincode(pin);
      setToast({ kind: 'success', message: `Pincode ${pin} removed.` });
      void loadStoreSettings();
    } catch (err) {
      setToast({ kind: 'danger', message: 'Could not remove pincode.' });
    }
  };

  // --- Handlers: Customer Detail ---
  const handleViewCustomerDetail = async (customerId: number) => {
    try {
      const detail = await adminApi.getCustomerDetail(customerId);
      setSelectedCustomer(detail);
    } catch (err) {
      setToast({ kind: 'danger', message: isApiError(err) ? err.message : 'Could not load customer details.' });
    }
  };

  // --- Category Management Handlers ---
  const loadCategories = useCallback(async () => {
    setIsCategoryLoading(true);
    try {
      const res = await adminApi.listCategories();
      setCategories(Array.isArray(res?.results) ? res.results : []);
    } catch {
      setToast({ kind: 'danger', message: 'Failed to reload categories.' });
    } finally {
      setIsCategoryLoading(false);
    }
  }, []);

  const openAddCategoryModal = () => {
    setCategoryFormName('');
    setCategoryFormSlug('');
    setCategoryFormDescription('');
    setCategoryFormImageUrl('');
    setCategoryFormDisplayOrder(String(categories.length + 1));
    setCategoryFormIsActive(true);
    setCategoryFormParentId('');
    setCategoryImageFile(null);
    setCategoryImagePreview(null);
    setCategoryFormError(null);
    setEditingCategory('new');
  };

  const openEditCategoryModal = (cat: ApiAdminCategory) => {
    setCategoryFormName(cat.name);
    setCategoryFormSlug(cat.slug);
    setCategoryFormDescription(cat.description || '');
    setCategoryFormImageUrl(cat.image_url || '');
    setCategoryFormDisplayOrder(String(cat.display_order ?? 0));
    setCategoryFormIsActive(cat.is_active);
    setCategoryFormParentId(cat.parent_id ?? '');
    setCategoryImageFile(null);
    setCategoryImagePreview(cat.resolved_image_url || cat.image_url || null);
    setCategoryFormError(null);
    setEditingCategory(cat);
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = categoryFormName.trim();
    if (!trimmedName) {
      setCategoryFormError('Category name is required.');
      return;
    }
    setCategoryFormError(null);
    setIsSavingCategory(true);

    try {
      let finalImageUrl = categoryFormImageUrl.trim() || null;
      if (categoryImageFile) {
        const uploadRes = await adminApi.uploadCategoryImage(categoryImageFile);
        finalImageUrl = uploadRes.image_url;
      }

      const payload = {
        name: trimmedName,
        slug: categoryFormSlug.trim() || undefined,
        description: categoryFormDescription.trim() || undefined,
        image_url: finalImageUrl,
        display_order: parseInt(categoryFormDisplayOrder, 10) || 0,
        is_active: categoryFormIsActive,
        parent_id: categoryFormParentId !== '' ? Number(categoryFormParentId) : null,
      };

      if (editingCategory === 'new') {
        await adminApi.createCategory(payload);
        setToast({ kind: 'success', message: `Category "${trimmedName}" created successfully!` });
      } else if (editingCategory && typeof editingCategory === 'object') {
        await adminApi.updateCategory(editingCategory.id, payload);
        setToast({ kind: 'success', message: `Category "${trimmedName}" updated successfully!` });
      }

      setEditingCategory(null);
      await loadCategories();
    } catch (err: unknown) {
      const msg =
        (err as any)?.response?.data?.error?.message ||
        (err as any)?.response?.data?.error?.details?.name ||
        (err as any)?.message ||
        'Failed to save category.';
      setCategoryFormError(msg);
      setToast({ kind: 'danger', message: msg });
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleToggleCategoryActive = async (cat: ApiAdminCategory) => {
    const nextState = !cat.is_active;
    try {
      await adminApi.updateCategory(cat.id, { is_active: nextState });
      setToast({
        kind: 'success',
        message: `Category "${cat.name}" is now ${nextState ? 'Active' : 'Inactive'}.`,
      });
      await loadCategories();
    } catch (err: unknown) {
      const msg = (err as any)?.response?.data?.error?.message || 'Failed to update category status.';
      setToast({ kind: 'danger', message: msg });
    }
  };

  const openDeleteCategoryModal = (cat: ApiAdminCategory) => {
    setDeletingCategory(cat);
    const otherCat = categories.find((c) => c.id !== cat.id);
    setReassignTargetId(otherCat ? otherCat.id : '');
  };

  const handleDeleteCategory = async () => {
    if (!deletingCategory) return;
    setIsDeletingCategory(true);
    try {
      await adminApi.deleteCategory(deletingCategory.id);
      setToast({ kind: 'success', message: `Category "${deletingCategory.name}" deleted successfully.` });
      setDeletingCategory(null);
      await loadCategories();
    } catch (err: unknown) {
      const errData = (err as any)?.response?.data?.error;
      const msg = errData?.message || (err as any)?.message || 'Failed to delete category.';
      setToast({ kind: 'danger', message: msg });
    } finally {
      setIsDeletingCategory(false);
    }
  };

  const handleReassignProducts = async () => {
    if (!deletingCategory || !reassignTargetId) return;
    setIsReassigningProducts(true);
    try {
      const res = await adminApi.reassignCategoryProducts(deletingCategory.id, Number(reassignTargetId));
      setToast({ kind: 'success', message: res.message });
      setDeletingCategory((prev) => (prev ? { ...prev, product_count: 0 } : null));
      await loadCategories();
    } catch (err: unknown) {
      const msg = (err as any)?.response?.data?.error?.message || 'Failed to reassign products.';
      setToast({ kind: 'danger', message: msg });
    } finally {
      setIsReassigningProducts(false);
    }
  };

  const filteredCategories = useMemo(() => {
    return categories.filter((c) => {
      if (categoryStatusFilter === 'active' && !c.is_active) return false;
      if (categoryStatusFilter === 'inactive' && c.is_active) return false;
      if (categorySearch.trim()) {
        const query = categorySearch.toLowerCase().trim();
        const matchesName = c.name.toLowerCase().includes(query);
        const matchesSlug = c.slug.toLowerCase().includes(query);
        const matchesDesc = (c.description || '').toLowerCase().includes(query);
        return matchesName || matchesSlug || matchesDesc;
      }
      return true;
    });
  }, [categories, categorySearch, categoryStatusFilter]);

  const pendingOrdersCount = overview?.orders?.pending_orders ?? 0;
  const lowStockCount = overview?.catalog?.low_stock_products ?? 0;

  // Loading & Auth Guards
  if (isInitializing) {
    return (
      <section className="vendor-card" style={{ maxWidth: '500px', margin: '5rem auto', textAlign: 'center' }}>
        <div style={{ fontSize: '2rem', color: '#7C3AED', marginBottom: '1rem' }}>
          <i className="fas fa-spinner fa-spin" />
        </div>
        <h2 style={{ fontSize: '1.25rem', margin: '0 0 0.5rem' }}>Opening CHOCOCANDY Console</h2>
        <p style={{ color: '#8C7A70', margin: 0 }}>Verifying credentials...</p>
      </section>
    );
  }

  if (!isStaffUser) {
    return (
      <section className="vendor-card" style={{ maxWidth: '550px', margin: '5rem auto', textAlign: 'center' }}>
        <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#FEE2E2', color: '#DC2626', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', marginBottom: '1.25rem' }}>
          <i className="fas fa-shield-alt" />
        </div>
        <h1 style={{ color: '#2D1E18', fontSize: '1.5rem', marginBottom: '0.75rem' }}>Staff Access Required</h1>
        <p style={{ color: '#7A6960', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '2rem' }}>
          Only active CHOCOCANDY staff and administrator accounts are authorized to access the operations console.
        </p>
        <Link to={ROUTES.HOME} className="btn btn-primary" style={{ padding: '0.75rem 1.75rem' }}>
          Return to Storefront
        </Link>
      </section>
    );
  }

  return (
    <div className="vendor-admin-app">
      <ToastNotice notice={toast} onDismiss={() => setToast(null)} />

      {/* Confirmation Modal */}
      {confirmDialog && (
        <div className="vendor-modal-backdrop" onClick={() => !isConfirmingAction && setConfirmDialog(null)}>
          <div className="vendor-modal" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
            <div className="vendor-modal-header">
              <h3 className="vendor-modal-title" style={{ fontSize: '1.15rem' }}>{confirmDialog.title}</h3>
              <button
                type="button"
                className="vendor-modal-close"
                onClick={() => setConfirmDialog(null)}
                disabled={isConfirmingAction}
                aria-label="Close"
              >
                <i className="fas fa-times" />
              </button>
            </div>
            <div className="vendor-modal-body">
              <p style={{ margin: 0, color: '#5C4A42', lineHeight: 1.6 }}>{confirmDialog.message}</p>
            </div>
            <div className="vendor-modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmDialog(null)}
                disabled={isConfirmingAction}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={confirmDialog.isDanger ? { backgroundColor: '#DC2626', borderColor: '#DC2626', color: '#FFFFFF' } : undefined}
                disabled={isConfirmingAction}
                onClick={async () => {
                  if (isConfirmingAction) return;
                  setIsConfirmingAction(true);
                  try {
                    await confirmDialog.onConfirm();
                  } finally {
                    setIsConfirmingAction(false);
                  }
                }}
              >
                {isConfirmingAction ? (
                  <>
                    <i className="fas fa-spinner fa-spin" style={{ marginRight: '0.4rem' }} />
                    Deleting...
                  </>
                ) : (
                  confirmDialog.confirmLabel || 'Confirm'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sidebar Backdrop for Mobile & Tablet */}
      {sidebarOpen && (
        <div
          className="vendor-sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close Navigation Drawer"
          role="presentation"
        />
      )}

      {/* Sidebar Navigation */}
      <aside className={`vendor-sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Vendor Administration Navigation">
        {/* Area 1: Navigation Header & Dashboard Link */}
        <div className="vendor-sidebar-zone-header">
          <div className="vendor-sidebar-header">
            <div className="vendor-brand-badge">
              <div className="vendor-brand-icon">
                <i className="fas fa-candy-cane" />
              </div>
              <div>
                <span className="vendor-brand-title">
                  CHOCOCANDY <span className="vendor-brand-kannada">ದಾವಣಗೆರೆ</span>
                </span>
                <span className="vendor-brand-subtitle">Operations Console</span>
              </div>
            </div>
            <button
              type="button"
              className="vendor-sidebar-close-btn"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close Sidebar Navigation"
            >
              <i className="fas fa-times" />
            </button>
          </div>
          <div className="vendor-sidebar-dashboard-nav">
            <button
              type="button"
              className={`vendor-nav-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('dashboard');
                setSidebarOpen(false);
              }}
            >
              <i className="fas fa-tachometer-alt" />
              <span>Dashboard</span>
            </button>
          </div>
        </div>

        {/* Area 2: Scrollable Navigation Menu */}
        <div className="vendor-sidebar-scroll">
          {/* My Store */}
          <div className="vendor-nav-group-title">My Store</div>
          <div className="vendor-nav-group">
            <button
              type="button"
              className={`vendor-nav-btn ${activeTab === 'products' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('products');
                setSidebarOpen(false);
              }}
            >
              <i className="fas fa-box-open" />
              <span>Products ({overview?.catalog?.total_products ?? 0})</span>
            </button>
            <button
              type="button"
              className={`vendor-nav-btn ${activeTab === 'stock' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('stock');
                setSidebarOpen(false);
              }}
            >
              <i className="fas fa-warehouse" />
              <span>Stock Management</span>
              {lowStockCount > 0 && <span className="vendor-nav-badge danger">{lowStockCount} low</span>}
            </button>
            <button
              type="button"
              className={`vendor-nav-btn ${activeTab === 'categories' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('categories');
                setSidebarOpen(false);
              }}
            >
              <i className="fas fa-tags" />
              <span>Categories ({categories.length})</span>
            </button>
            <button
              type="button"
              className={`vendor-nav-btn ${activeTab === 'bulk-upload' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('bulk-upload');
                setSidebarOpen(false);
              }}
            >
              <i className="fas fa-file-csv" />
              <span>Bulk Product Upload</span>
            </button>
            <button
              type="button"
              className={`vendor-nav-btn ${activeTab === 'bulk-images' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('bulk-images');
                setSidebarOpen(false);
              }}
            >
              <i className="fas fa-images" />
              <span>Bulk Image Upload</span>
            </button>
          </div>

          {/* Orders */}
          <div className="vendor-nav-group-title">Orders</div>
          <div className="vendor-nav-group">
            <button
              type="button"
              className={`vendor-nav-btn ${activeTab === 'orders' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('orders');
                setOrderStatusFilter('all');
                setSidebarOpen(false);
              }}
            >
              <i className="fas fa-shopping-bag" />
              <span>All Orders ({overview?.orders?.total_orders ?? 0})</span>
              {pendingOrdersCount > 0 && <span className="vendor-nav-badge">{pendingOrdersCount} new</span>}
            </button>
          </div>

          {/* Customers */}
          <div className="vendor-nav-group-title">Customers</div>
          <div className="vendor-nav-group">
            <button
              type="button"
              className={`vendor-nav-btn ${activeTab === 'customers' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('customers');
                setSidebarOpen(false);
              }}
            >
              <i className="fas fa-users" />
              <span>Customer Roster</span>
            </button>
          </div>

          {/* Marketing */}
          <div className="vendor-nav-group-title">Marketing</div>
          <div className="vendor-nav-group">
            <button
              type="button"
              className={`vendor-nav-btn ${activeTab === 'coupons' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('coupons');
                setSidebarOpen(false);
              }}
            >
              <i className="fas fa-ticket-alt" />
              <span>Coupons & Discounts</span>
            </button>
            <button
              type="button"
              className={`vendor-nav-btn ${activeTab === 'inquiries' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('inquiries');
                setSidebarOpen(false);
              }}
            >
              <i className="fas fa-calendar-check" />
              <span>Event Inquiries ({overview?.engagement?.total_event_inquiries ?? 0})</span>
            </button>
          </div>

          {/* Store Settings */}
          <div className="vendor-nav-group-title">Settings</div>
          <div className="vendor-nav-group">
            <button
              type="button"
              className={`vendor-nav-btn ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('settings');
                setSidebarOpen(false);
              }}
            >
              <i className="fas fa-cog" />
              <span>Store & Delivery Settings</span>
            </button>
          </div>
        </div>

        <div className="vendor-sidebar-footer">
          <a
            href={djangoAdminUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline-primary"
            style={{ fontSize: '0.82rem', padding: '0.5rem 0.75rem', width: '100%', justifyContent: 'center' }}
          >
            <i className="fas fa-external-link-alt" style={{ marginRight: '0.4rem' }} />
            Django Admin
          </a>
          <Link
            to={ROUTES.HOME}
            className="btn btn-secondary"
            style={{ fontSize: '0.82rem', padding: '0.5rem 0.75rem', width: '100%', justifyContent: 'center' }}
          >
            <i className="fas fa-store" style={{ marginRight: '0.4rem' }} />
            Return to Storefront
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="vendor-main">
        {/* Top Header */}
        <header className="vendor-header">
          <div className="vendor-header-left">
            <button
              type="button"
              className="vendor-menu-toggle"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open Navigation"
            >
              <i className="fas fa-bars" />
            </button>
            <div>
              <h1 className="vendor-header-title">
                {activeTab === 'dashboard' && 'Store Dashboard'}
                {activeTab === 'products' && 'Product Catalog'}
                {activeTab === 'stock' && 'Stock & Inventory Management'}
                {activeTab === 'categories' && 'Store Categories'}
                {activeTab === 'bulk-upload' && 'Bulk Product Upload'}
                {activeTab === 'bulk-images' && 'Match Product Images'}
                {activeTab === 'orders' && 'Order Management'}
                {activeTab === 'customers' && 'Customer Directory'}
                {activeTab === 'coupons' && 'Coupons & Discounts'}
                {activeTab === 'inquiries' && 'Event Decoration Inquiries'}
                {activeTab === 'settings' && 'Store & Delivery Settings'}
              </h1>
              <p className="vendor-header-subtitle">
                CHOCOCANDY Operations Console &bull; {user?.first_name || 'Vendor'}
              </p>
            </div>
          </div>

          <div className="vendor-header-actions">
            {activeTab === 'products' && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleOpenAddProduct}
                style={{ fontSize: '0.88rem', padding: '0.55rem 1rem' }}
              >
                <i className="fas fa-plus" style={{ marginRight: '0.4rem' }} />
                <span>Add Product</span>
              </button>
            )}
            {activeTab === 'coupons' && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowCouponModal(true)}
                style={{ fontSize: '0.88rem', padding: '0.55rem 1rem' }}
              >
                <i className="fas fa-plus" style={{ marginRight: '0.4rem' }} />
                <span>New Coupon</span>
              </button>
            )}
            {activeTab === 'categories' && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={openAddCategoryModal}
                style={{ fontSize: '0.88rem', padding: '0.55rem 1rem' }}
              >
                <i className="fas fa-plus" style={{ marginRight: '0.4rem' }} />
                <span>Add Category</span>
              </button>
            )}
          </div>
        </header>

        {/* Tab Content */}
        <div className="vendor-content">
          {isLoading && !overview && (
            <div className="vendor-card" style={{ textAlign: 'center', padding: '3rem' }}>
              <i className="fas fa-spinner fa-spin" style={{ fontSize: '2rem', color: '#7C3AED' }} />
              <p style={{ marginTop: '1rem', color: '#8C7A70' }}>Loading store data...</p>
            </div>
          )}

          {loadError && (
            <div className="vendor-card" style={{ background: '#FEF2F2', borderColor: '#FECACA' }}>
              <h3 style={{ color: '#991B1B', margin: '0 0 0.5rem' }}>Failed to load data</h3>
              <p style={{ color: '#B91C1C', margin: '0 0 1rem' }}>{loadError}</p>
              <button type="button" className="btn btn-primary" onClick={() => void loadDashboard()}>
                Retry
              </button>
            </div>
          )}

          {/* =================================================================
              TAB 1: DASHBOARD
             ================================================================= */}
          {activeTab === 'dashboard' && overview && (
            <>
              {/* Welcome Section */}
              <div className="vendor-welcome-banner">
                <div className="vendor-welcome-text">
                  <h2>Welcome back, {user?.first_name || 'Store Manager'}!</h2>
                  <p>Here is what is happening with your CHOCOCANDY store today.</p>
                </div>
                <div className="vendor-welcome-meta">
                  <div className="vendor-store-badge">
                    <span className="dot" />
                    <span>{storeSettings?.store?.name || 'CHOCOCANDY Flagship'}</span>
                  </div>
                  <div className="vendor-store-badge" style={{ color: '#6B5270' }}>
                    <i className="far fa-calendar-alt" style={{ marginRight: '0.35rem' }} />
                    <span>{todayFormatted}</span>
                  </div>
                </div>
              </div>

              {/* Action Alerts (Attention Required) */}
              {(pendingOrdersCount > 0 || lowStockCount > 0) && (
                <div className="vendor-alerts-banner">
                  <div className="vendor-alerts-header">
                    <i className="fas fa-bell" />
                    <span>Attention Required</span>
                  </div>
                  <div className="vendor-alerts-items">
                    {pendingOrdersCount > 0 && (
                      <div className="vendor-alert-pill">
                        <span>
                          <strong>{pendingOrdersCount} new order(s)</strong> waiting to be processed.
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('orders');
                            setOrderStatusFilter('pending');
                          }}
                        >
                          Review Orders
                        </button>
                      </div>
                    )}
                    {lowStockCount > 0 && (
                      <div className="vendor-alert-pill">
                        <span>
                          <strong>{lowStockCount} product(s)</strong> are running low on inventory.
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('stock');
                          }}
                        >
                          Update Stock
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 4 Essential Summary Cards */}
              <div className="vendor-stats-grid">
                <div className="vendor-stat-card">
                  <div className="vendor-stat-top">
                    <span className="vendor-stat-label">New Orders</span>
                    <div className="vendor-stat-icon-wrap blue">
                      <i className="fas fa-shopping-bag" />
                    </div>
                  </div>
                  <div className="vendor-stat-value">{overview.orders?.pending_orders ?? 0}</div>
                  <p className="vendor-stat-subtext">Waiting for confirmation</p>
                </div>

                <div className="vendor-stat-card">
                  <div className="vendor-stat-top">
                    <span className="vendor-stat-label">Orders to Process</span>
                    <div className="vendor-stat-icon-wrap purple">
                      <i className="fas fa-hourglass-half" />
                    </div>
                  </div>
                  <div className="vendor-stat-value">
                    {(overview.orders?.pending_orders ?? 0) + (overview.orders?.confirmed_orders ?? 0)}
                  </div>
                  <p className="vendor-stat-subtext">Pending & confirmed queue</p>
                </div>

                <div className="vendor-stat-card">
                  <div className="vendor-stat-top">
                    <span className="vendor-stat-label">Total Products</span>
                    <div className="vendor-stat-icon-wrap emerald">
                      <i className="fas fa-boxes" />
                    </div>
                  </div>
                  <div className="vendor-stat-value">{overview.catalog?.total_products ?? 0}</div>
                  <p className="vendor-stat-subtext">{overview.catalog?.active_products ?? 0} active on storefront</p>
                </div>

                <div className="vendor-stat-card">
                  <div className="vendor-stat-top">
                    <span className="vendor-stat-label">Low Stock Products</span>
                    <div className="vendor-stat-icon-wrap amber">
                      <i className="fas fa-exclamation-triangle" />
                    </div>
                  </div>
                  <div className="vendor-stat-value">{overview.catalog?.low_stock_products ?? 0}</div>
                  <p className="vendor-stat-subtext">&le; 5 units remaining</p>
                </div>
              </div>

              {/* Recent Orders Section */}
              <div className="vendor-card">
                <div className="vendor-card-header">
                  <div>
                    <h3 className="vendor-card-title">
                      <i className="fas fa-receipt" style={{ color: '#7C3AED' }} />
                      Recent Orders
                    </h3>
                    <p className="vendor-card-subtitle">Latest orders placed by your customers</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    style={{ fontSize: '0.85rem' }}
                    onClick={() => setActiveTab('orders')}
                  >
                    View All Orders
                  </button>
                </div>

                <div className="vendor-table-wrapper">
                  <table className="vendor-table">
                    <thead>
                      <tr>
                        <th>Order #</th>
                        <th>Customer</th>
                        <th>Date</th>
                        <th>Total Amount</th>
                        <th>Payment</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.length === 0 ? (
                        <tr>
                          <td colSpan={7} style={{ textAlign: 'center', padding: '2.5rem', color: '#8C7A70' }}>
                            No orders placed yet.
                          </td>
                        </tr>
                      ) : (
                        orders.slice(0, 5).map((o) => (
                          <tr key={o.id}>
                            <td>
                              <strong>{o.order_number}</strong>
                            </td>
                            <td>{o.customer_name || o.customer_email}</td>
                            <td>{new Date(o.created_at).toLocaleDateString('en-IN')}</td>
                            <td>
                              <strong>{CURRENCY_SYMBOL}{o.total_amount}</strong>
                            </td>
                            <td>
                              <span className={`status-pill ${o.payment_status === 'paid' ? 'delivered' : 'pending'}`}>
                                {o.payment_method?.toUpperCase()} &bull; {o.payment_status}
                              </span>
                            </td>
                            <td>
                              <span className={`status-pill ${o.order_status}`}>{o.order_status}</span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
                                onClick={() => void handleViewOrderDetail(o.id)}
                              >
                                View Order
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Quick Shortcuts */}
              <div className="vendor-card">
                <div className="vendor-card-header">
                  <h3 className="vendor-card-title">
                    <i className="fas fa-bolt" style={{ color: '#F59E0B' }} />
                    Quick Operations
                  </h3>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                  <button
                    type="button"
                    className="vendor-stat-card"
                    style={{ textAlign: 'left', cursor: 'pointer' }}
                    onClick={handleOpenAddProduct}
                  >
                    <div className="vendor-stat-icon-wrap purple" style={{ marginBottom: '0.5rem' }}>
                      <i className="fas fa-plus" />
                    </div>
                    <strong>Add New Product</strong>
                    <span style={{ fontSize: '0.8rem', color: '#8C7A70' }}>Add a single item to catalog</span>
                  </button>

                  <button
                    type="button"
                    className="vendor-stat-card"
                    style={{ textAlign: 'left', cursor: 'pointer' }}
                    onClick={() => setActiveTab('bulk-upload')}
                  >
                    <div className="vendor-stat-icon-wrap emerald" style={{ marginBottom: '0.5rem' }}>
                      <i className="fas fa-file-excel" />
                    </div>
                    <strong>Bulk Add Products</strong>
                    <span style={{ fontSize: '0.8rem', color: '#8C7A70' }}>Import via CSV or Excel</span>
                  </button>

                  <button
                    type="button"
                    className="vendor-stat-card"
                    style={{ textAlign: 'left', cursor: 'pointer' }}
                    onClick={() => setActiveTab('stock')}
                  >
                    <div className="vendor-stat-icon-wrap amber" style={{ marginBottom: '0.5rem' }}>
                      <i className="fas fa-cubes" />
                    </div>
                    <strong>Update Stock</strong>
                    <span style={{ fontSize: '0.8rem', color: '#8C7A70' }}>Quickly adjust inventory levels</span>
                  </button>

                  <button
                    type="button"
                    className="vendor-stat-card"
                    style={{ textAlign: 'left', cursor: 'pointer' }}
                    onClick={() => {
                      setActiveTab('coupons');
                      setShowCouponModal(true);
                    }}
                  >
                    <div className="vendor-stat-icon-wrap blue" style={{ marginBottom: '0.5rem' }}>
                      <i className="fas fa-percent" />
                    </div>
                    <strong>Create Coupon</strong>
                    <span style={{ fontSize: '0.8rem', color: '#8C7A70' }}>Set up a promotional discount</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* =================================================================
              TAB 2: PRODUCTS
             ================================================================= */}
          {activeTab === 'products' && (
            <div className="vendor-card">
              <div className="vendor-card-header">
                <div>
                  <h3 className="vendor-card-title">Product Catalog ({productCount})</h3>
                  <p className="vendor-card-subtitle">Manage items available in your store</p>
                </div>
                <button type="button" className="btn btn-primary" onClick={handleOpenAddProduct}>
                  <i className="fas fa-plus" style={{ marginRight: '0.4rem' }} />
                  Add New Product
                </button>
              </div>

              {/* Filters */}
              <div className="vendor-filter-bar">
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <input
                    type="text"
                    className="vendor-input"
                    placeholder="Search products by name or SKU..."
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && void loadProducts(1)}
                  />
                </div>
                <div className="vendor-filter-group">
                  <select
                    className="vendor-select"
                    style={{ width: 'auto' }}
                    value={productCategoryFilter}
                    onChange={(e) => setProductCategoryFilter(e.target.value)}
                  >
                    <option value="">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <select
                    className="vendor-select"
                    style={{ width: 'auto' }}
                    value={productStockFilter}
                    onChange={(e) => setProductStockFilter(e.target.value)}
                  >
                    <option value="">All Stock</option>
                    <option value="in_stock">In Stock Only</option>
                    <option value="low_stock">Low Stock (&le; 5)</option>
                    <option value="out_of_stock">Out of Stock</option>
                  </select>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void loadProducts(1)}
                  >
                    Filter
                  </button>
                </div>
              </div>

              {/* Product Table */}
              <div className="vendor-table-wrapper">
                <table className="vendor-table">
                  <thead>
                    <tr>
                      <th>Image</th>
                      <th>Product Name</th>
                      <th>Category</th>
                      <th>Selling Price</th>
                      <th>Stock</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', padding: '3rem', color: '#8C7A70' }}>
                          No products found. Click "+ Add New Product" to get started.
                        </td>
                      </tr>
                    ) : (
                      products.map((p) => {
                        const stock = p.stock_quantity ?? 0;
                        const isLow = stock > 0 && stock <= 5;
                        const isOut = stock <= 0;
                        return (
                          <tr key={p.id}>
                            <td style={{ width: '60px' }}>
                              <div
                                style={{
                                  width: '46px',
                                  height: '46px',
                                  borderRadius: '8px',
                                  background: '#F5ECE3',
                                  overflow: 'hidden',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                {p.image_url ? (
                                  <img
                                    src={p.image_url}
                                    alt={p.name}
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                  />
                                ) : (
                                  <i className="fas fa-cookie" style={{ color: '#C4B5A5' }} />
                                )}
                              </div>
                            </td>
                            <td>
                              <strong>{p.name}</strong>
                              {p.sku && (
                                <span style={{ display: 'block', fontSize: '0.75rem', color: '#8C7A70' }}>
                                  SKU: {p.sku}
                                </span>
                              )}
                            </td>
                            <td>{p.category?.name || '—'}</td>
                            <td>
                              <strong>{CURRENCY_SYMBOL}{p.price}</strong>
                              {p.original_price && (
                                <span
                                  style={{
                                    display: 'block',
                                    fontSize: '0.75rem',
                                    color: '#9C8E86',
                                    textDecoration: 'line-through',
                                  }}
                                >
                                  {CURRENCY_SYMBOL}{p.original_price}
                                </span>
                              )}
                            </td>
                            <td>
                              <span className={`status-pill ${isOut ? 'out-stock' : isLow ? 'low-stock' : 'in-stock'}`}>
                                {isOut ? 'Out of Stock' : isLow ? `Low: ${stock}` : `${stock} in stock`}
                              </span>
                            </td>
                            <td>
                              <span className={`status-pill ${p.is_active ? 'delivered' : 'cancelled'}`}>
                                {p.is_active ? 'Active' : 'Hidden'}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ fontSize: '0.8rem', padding: '0.35rem 0.65rem', marginRight: '0.4rem' }}
                                onClick={() => handleOpenEditProduct(p)}
                              >
                                <i className="fas fa-edit" />
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ fontSize: '0.8rem', padding: '0.35rem 0.65rem', color: '#DC2626' }}
                                onClick={() => void handleDeleteProduct(p)}
                              >
                                <i className="fas fa-trash-alt" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {productTotalPages > 1 && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1rem' }}>
                  <span style={{ fontSize: '0.85rem', color: '#8C7A70' }}>
                    Showing page {productPage} of {productTotalPages} ({productCount} total)
                  </span>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={productPage <= 1}
                      onClick={() => void loadProducts(productPage - 1)}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={productPage >= productTotalPages}
                      onClick={() => void loadProducts(productPage + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              TAB 3: STOCK MANAGEMENT
             ================================================================= */}
          {activeTab === 'stock' && (
            <div className="vendor-card">
              <div className="vendor-card-header">
                <div>
                  <h3 className="vendor-card-title">Stock & Inventory Management</h3>
                  <p className="vendor-card-subtitle">
                    Quickly view and adjust available quantities without editing entire product records
                  </p>
                </div>
              </div>

              <div className="vendor-table-wrapper">
                <table className="vendor-table">
                  <thead>
                    <tr>
                      <th>Image</th>
                      <th>Product</th>
                      <th>SKU</th>
                      <th>Current Quantity</th>
                      <th>Quick Adjust</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => {
                      const qty = p.stock_quantity ?? 0;
                      return (
                        <tr key={p.id}>
                          <td style={{ width: '50px' }}>
                            <div
                              style={{
                                width: '40px',
                                height: '40px',
                                borderRadius: '8px',
                                background: '#F5ECE3',
                                overflow: 'hidden',
                              }}
                            >
                              {p.image_url ? (
                                <img
                                  src={p.image_url}
                                  alt={p.name}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                              ) : null}
                            </div>
                          </td>
                          <td>
                            <strong>{p.name}</strong>
                          </td>
                          <td>{p.sku || '—'}</td>
                          <td>
                            <strong style={{ fontSize: '1.1rem' }}>{qty}</strong>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                                disabled={busyId === p.id || qty <= 0}
                                onClick={() => void handleQuickStockUpdate(p.id, Math.max(0, qty - 1))}
                              >
                                -1
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                                disabled={busyId === p.id}
                                onClick={() => void handleQuickStockUpdate(p.id, qty + 1)}
                              >
                                +1
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                                disabled={busyId === p.id}
                                onClick={() => void handleQuickStockUpdate(p.id, qty + 10)}
                              >
                                +10
                              </button>
                            </div>
                          </td>
                          <td>
                            <span className={`status-pill ${qty <= 0 ? 'out-stock' : qty <= 5 ? 'low-stock' : 'in-stock'}`}>
                              {qty <= 0 ? 'Out of Stock' : qty <= 5 ? 'Low Stock' : 'In Stock'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 4: BULK PRODUCT UPLOAD (GUIDED 6-STEP EXPERIENCE)
             ================================================================= */}
          {activeTab === 'bulk-upload' && (
            <div className="vendor-card">
              <div className="vendor-card-header">
                <div>
                  <h3 className="vendor-card-title">Guided Bulk Product Upload</h3>
                  <p className="vendor-card-subtitle">
                    Add or update multiple products at once using an Excel or CSV spreadsheet
                  </p>
                </div>
              </div>

              {/* Stepper Progress Bar */}
              <div className="vendor-stepper">
                <div className={`vendor-step-item ${bulkStep >= 1 ? (bulkStep > 1 ? 'completed' : 'active') : ''}`}>
                  <div className="vendor-step-circle">{bulkStep > 1 ? '✓' : '1'}</div>
                  <span className="vendor-step-label">Download Template</span>
                </div>
                <div className={`vendor-step-item ${bulkStep >= 2 ? (bulkStep > 2 ? 'completed' : 'active') : ''}`}>
                  <div className="vendor-step-circle">{bulkStep > 2 ? '✓' : '2'}</div>
                  <span className="vendor-step-label">Upload File</span>
                </div>
                <div className={`vendor-step-item ${bulkStep >= 3 ? (bulkStep > 3 ? 'completed' : 'active') : ''}`}>
                  <div className="vendor-step-circle">{bulkStep > 3 ? '✓' : '3'}</div>
                  <span className="vendor-step-label">Preview Products</span>
                </div>
                <div className={`vendor-step-item ${bulkStep >= 4 ? (bulkStep > 4 ? 'completed' : 'active') : ''}`}>
                  <div className="vendor-step-circle">{bulkStep > 4 ? '✓' : '4'}</div>
                  <span className="vendor-step-label">Review Errors</span>
                </div>
                <div className={`vendor-step-item ${bulkStep >= 5 ? (bulkStep > 5 ? 'completed' : 'active') : ''}`}>
                  <div className="vendor-step-circle">{bulkStep > 5 ? '✓' : '5'}</div>
                  <span className="vendor-step-label">Confirm Import</span>
                </div>
                <div className={`vendor-step-item ${bulkStep >= 6 ? 'completed' : ''}`}>
                  <div className="vendor-step-circle">6</div>
                  <span className="vendor-step-label">Summary</span>
                </div>
              </div>

              {/* Step 1 & 2: Template & Upload */}
              {bulkStep <= 2 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  <div style={{ background: '#F5EEFF', border: '1px solid #E9D5FF', borderRadius: '12px', padding: '1.25rem' }}>
                    <h4 style={{ margin: '0 0 0.5rem', color: '#6D28D9' }}>Step 1: Download the Template</h4>
                    <p style={{ margin: '0 0 1rem', color: '#5C4A42', fontSize: '0.9rem' }}>
                      Use our pre-formatted spreadsheet template. It includes the required columns: Product Name, SKU, Category, Selling Price, and Stock.
                    </p>
                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <a
                        href={adminApi.getTemplateDownloadUrl('csv')}
                        download="chococandy_product_upload_template.csv"
                        className="btn btn-primary"
                        style={{ fontSize: '0.85rem' }}
                      >
                        <i className="fas fa-download" style={{ marginRight: '0.4rem' }} />
                        Download CSV Template
                      </a>
                      <a
                        href={adminApi.getTemplateDownloadUrl('xlsx')}
                        download="chococandy_product_upload_template.xlsx"
                        className="btn btn-secondary"
                        style={{ fontSize: '0.85rem' }}
                      >
                        <i className="fas fa-file-excel" style={{ marginRight: '0.4rem' }} />
                        Download Excel (.xlsx) Template
                      </a>
                    </div>
                  </div>

                  <div>
                    <h4 style={{ margin: '0 0 0.75rem' }}>Step 2: Upload Your Completed Sheet</h4>
                    <label className="vendor-dropzone">
                      <input
                        type="file"
                        accept=".csv,.xlsx"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleBulkFileSelect(file);
                        }}
                      />
                      <i className="fas fa-cloud-upload-alt vendor-dropzone-icon" />
                      <div>
                        <strong>Click or drag your filled CSV or Excel file here</strong>
                        <p style={{ margin: '0.25rem 0 0', color: '#8C7A70', fontSize: '0.85rem' }}>
                          Supported file formats: .csv, .xlsx
                        </p>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {/* Step 3 & 4 & 5: Preview & Errors & Confirm */}
              {bulkStep >= 3 && bulkStep <= 5 && bulkPreview && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <h4 style={{ margin: 0 }}>Spreadsheet: {bulkPreview.filename}</h4>
                      <p style={{ margin: '0.25rem 0 0', color: '#8C7A70', fontSize: '0.85rem' }}>
                        {bulkPreview.total_rows} total rows &bull; {bulkPreview.valid_rows} valid &bull;{' '}
                        {bulkPreview.invalid_rows} with errors
                      </p>
                    </div>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem', fontWeight: 600 }}>
                      <input
                        type="checkbox"
                        checked={updateExistingSku}
                        onChange={(e) => setUpdateExistingSku(e.target.checked)}
                      />
                      <span>Update existing products if SKU matches</span>
                    </label>
                  </div>

                  {/* Preview Table */}
                  <div className="vendor-table-wrapper" style={{ maxHeight: '350px' }}>
                    <table className="vendor-table">
                      <thead>
                        <tr>
                          <th>Row #</th>
                          <th>Product Name</th>
                          <th>SKU</th>
                          <th>Category</th>
                          <th>Price</th>
                          <th>Stock</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bulkPreview.rows.map((row) => (
                          <tr key={row.row_number} style={{ background: !row.is_valid ? '#FFF1F2' : undefined }}>
                            <td>{row.row_number}</td>
                            <td>
                              <strong>{row.name || '—'}</strong>
                            </td>
                            <td>{row.sku || '—'}</td>
                            <td>{row.category}</td>
                            <td>{CURRENCY_SYMBOL}{row.price}</td>
                            <td>{row.stock}</td>
                            <td>
                              {row.is_valid ? (
                                <span className={`status-pill ${row.exists_in_db ? 'processing' : 'delivered'}`}>
                                  {row.exists_in_db ? 'Will Update' : 'Ready to Add'}
                                </span>
                              ) : (
                                <span className="status-pill cancelled" title={row.errors.join('; ')}>
                                  {row.errors[0] || 'Invalid'}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setBulkStep(1);
                        setSelectedBulkFile(null);
                        setBulkPreview(null);
                      }}
                    >
                      Choose Different File
                    </button>

                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={isBulkProcessing || bulkPreview.valid_rows === 0}
                      onClick={() => void handleConfirmBulkImport()}
                    >
                      {isBulkProcessing ? (
                        <>
                          <i className="fas fa-spinner fa-spin" style={{ marginRight: '0.4rem' }} />
                          Importing...
                        </>
                      ) : (
                        `Confirm & Import (${bulkPreview.valid_rows} Products)`
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Step 6: Summary */}
              {bulkStep === 6 && bulkImportResult && (
                <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
                  <div
                    style={{
                      width: '64px',
                      height: '64px',
                      borderRadius: '50%',
                      background: '#D1FAE5',
                      color: '#059669',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '2rem',
                      marginBottom: '1rem',
                    }}
                  >
                    <i className="fas fa-check" />
                  </div>
                  <h3 style={{ fontSize: '1.4rem', margin: '0 0 0.5rem' }}>Import Completed Successfully!</h3>
                  <p style={{ color: '#8C7A70', margin: '0 0 1.5rem' }}>
                    Added <strong>{bulkImportResult.created_count}</strong> new products &bull; Updated{' '}
                    <strong>{bulkImportResult.updated_count}</strong> existing products &bull; Skipped{' '}
                    <strong>{bulkImportResult.skipped_count}</strong> rows.
                  </p>

                  <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => {
                        setActiveTab('products');
                        void loadProducts(1);
                      }}
                    >
                      View Product Catalog
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setBulkStep(1);
                        setSelectedBulkFile(null);
                        setBulkPreview(null);
                        setBulkImportResult(null);
                      }}
                    >
                      Import Another Sheet
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              TAB 5: BULK IMAGE UPLOAD
             ================================================================= */}
          {activeTab === 'bulk-images' && (
            <div className="vendor-card">
              <div className="vendor-card-header">
                <div>
                  <h3 className="vendor-card-title">Match Product Images by SKU</h3>
                  <p className="vendor-card-subtitle">
                    Upload multiple images at once. Name files using product SKU (e.g. TRUF-001.jpg) to match automatically.
                  </p>
                </div>
              </div>

              <label className="vendor-dropzone">
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    if (e.target.files) setSelectedImageFiles(Array.from(e.target.files));
                  }}
                />
                <i className="fas fa-images vendor-dropzone-icon" />
                <div>
                  <strong>Click to select product image files</strong>
                  <p style={{ margin: '0.25rem 0 0', color: '#8C7A70', fontSize: '0.85rem' }}>
                    Selected: {selectedImageFiles.length} file(s)
                  </p>
                </div>
              </label>

              {selectedImageFiles.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={isUploadingImages}
                    onClick={async () => {
                      setIsUploadingImages(true);
                      try {
                        const res = await adminApi.uploadBulkImages(selectedImageFiles);
                        setBulkImageResult(res);
                        const rejectedCount = res.rejected_count ?? 0;
                        setToast({
                          kind: rejectedCount > 0 ? 'warning' : 'success',
                          message:
                            rejectedCount > 0
                              ? `Matched ${res.matched_count} image(s); ${rejectedCount} invalid file(s) rejected.`
                              : `Uploaded and matched ${res.matched_count} images!`,
                        });
                        void loadProducts(1);
                      } catch (err) {
                        setToast({
                          kind: 'danger',
                          message: isApiError(err) ? err.message : 'Failed to upload images.',
                        });
                      } finally {
                        setIsUploadingImages(false);
                      }
                    }}
                  >
                    {isUploadingImages ? 'Uploading...' : `Upload & Match ${selectedImageFiles.length} Images`}
                  </button>
                </div>
              )}

              {bulkImageResult && (
                <div style={{ background: '#FAF5F0', padding: '1.25rem', borderRadius: '10px', display: 'grid', gap: '1rem', border: '1px solid #EAD8C7' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ fontSize: '0.95rem' }}>
                      <strong style={{ color: '#2D1B36' }}>Upload Summary:</strong> Matched{' '}
                      <span style={{ color: '#15803D', fontWeight: 600 }}>{bulkImageResult.matched_count}</span> image(s). Unmatched:{' '}
                      <span style={{ color: bulkImageResult.unmatched_count > 0 ? '#B45309' : '#6B7280', fontWeight: 600 }}>{bulkImageResult.unmatched_count}</span> file(s).
                      {(bulkImageResult.rejected_count ?? 0) > 0 ? (
                        <>
                          {' '}Rejected:{' '}
                          <span style={{ color: '#DC2626', fontWeight: 600 }}>{bulkImageResult.rejected_count}</span> invalid file(s).
                        </>
                      ) : null}
                    </div>
                  </div>

                  {/* Matched Images Preview Grid */}
                  {bulkImageResult.matched && bulkImageResult.matched.length > 0 && (
                    <div style={{ display: 'grid', gap: '0.5rem' }}>
                      <strong style={{ fontSize: '0.9rem', color: '#4B384C' }}>Matched Product Images ({bulkImageResult.matched.length}):</strong>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                          gap: '0.85rem',
                          maxHeight: '360px',
                          overflowY: 'auto',
                          padding: '0.5rem',
                          background: '#FFF',
                          borderRadius: '8px',
                          border: '1px solid #E5D5C5',
                        }}
                      >
                        {bulkImageResult.matched.map((item, idx) => {
                          const resolvedSrc = resolveMediaUrl(item.image_url, item.resolved_image_url);
                          return (
                            <div
                              key={`${item.product_id}-${idx}`}
                              style={{
                                border: '1px solid #F0E6DD',
                                borderRadius: '8px',
                                padding: '0.65rem',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.4rem',
                                background: '#FDFCFA',
                              }}
                            >
                              <div
                                style={{
                                  width: '100%',
                                  height: '110px',
                                  borderRadius: '6px',
                                  overflow: 'hidden',
                                  background: '#F5ECE3',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <AssetImage
                                  localPath={resolvedSrc}
                                  alt={item.product_name}
                                  className="vendor-order-product-img"
                                  style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
                                  fallbackLabel="Image loading"
                                  fallbackIconClass="fas fa-image"
                                />
                              </div>
                              <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#2D1B36', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {item.product_name}
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', color: '#6B7280' }}>
                                <span>SKU: {item.sku || 'N/A'}</span>
                                {item.is_primary ? (
                                  <span style={{ background: '#DCFCE7', color: '#166534', padding: '0.15rem 0.4rem', borderRadius: '4px', fontWeight: 600 }}>
                                    Primary
                                  </span>
                                ) : (
                                  <span style={{ background: '#F3F4F6', color: '#4B5563', padding: '0.15rem 0.4rem', borderRadius: '4px' }}>
                                    Gallery
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '0.72rem', color: '#9CA3AF', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={item.file}>
                                {item.file}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Unmatched Files */}
                  {bulkImageResult.unmatched && bulkImageResult.unmatched.length > 0 && (
                    <div style={{ background: '#FEF3C7', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #FDE68A' }}>
                      <strong style={{ fontSize: '0.85rem', color: '#92400E' }}>Unmatched Files ({bulkImageResult.unmatched.length}):</strong>
                      <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.25rem', color: '#B45309', fontSize: '0.8rem' }}>
                        {bulkImageResult.unmatched.map((item, idx) => (
                          <li key={`${item.file}-${idx}`}>
                            <strong>{item.file}:</strong> {item.reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Rejected Files */}
                  {bulkImageResult.rejected && bulkImageResult.rejected.length > 0 && (
                    <div style={{ background: '#FEE2E2', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #FECACA' }}>
                      <strong style={{ fontSize: '0.85rem', color: '#991B1B' }}>Rejected Invalid Files ({bulkImageResult.rejected.length}):</strong>
                      <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.25rem', color: '#B91C1C', fontSize: '0.8rem' }}>
                        {bulkImageResult.rejected.map((item, idx) => (
                          <li key={`${item.file}-${idx}`}>
                            <strong>{item.file}:</strong> {item.reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              TAB 6: CATEGORIES
             ================================================================= */}
          {/* =================================================================
              TAB 6: CATEGORIES
             ================================================================= */}
          {activeTab === 'categories' && (
            <div className="vendor-card">
              <div className="vendor-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <h3 className="vendor-card-title">Store Categories ({categories.length})</h3>
                  <p className="vendor-card-subtitle">
                    Organize your celebration items into easy-to-browse sections with full category management
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '0.65rem' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void loadCategories()}
                    disabled={isCategoryLoading}
                    title="Refresh categories"
                  >
                    <i className={`fas fa-sync-alt ${isCategoryLoading ? 'fa-spin' : ''}`} style={{ marginRight: '0.35rem' }} />
                    <span>Refresh</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={openAddCategoryModal}
                  >
                    <i className="fas fa-plus" style={{ marginRight: '0.35rem' }} />
                    <span>Add Category</span>
                  </button>
                </div>
              </div>

              {/* Search & Filter Bar */}
              <div className="vendor-filter-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.75rem' }}>
                <div style={{ display: 'flex', gap: '0.6rem', flex: 1, minWidth: '240px', maxWidth: '420px' }}>
                  <div style={{ position: 'relative', width: '100%' }}>
                    <i
                      className="fas fa-search"
                      style={{
                        position: 'absolute',
                        left: '0.75rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--text-muted, #7E7085)',
                        fontSize: '0.85rem',
                      }}
                    />
                    <input
                      type="text"
                      className="vendor-input"
                      placeholder="Search categories by name, slug, description..."
                      style={{ paddingLeft: '2.2rem' }}
                      value={categorySearch}
                      onChange={(e) => setCategorySearch(e.target.value)}
                    />
                  </div>
                  {categorySearch && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '0.4rem 0.65rem' }}
                      onClick={() => setCategorySearch('')}
                      title="Clear search"
                    >
                      <i className="fas fa-times" />
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-cocoa-body, #4A3B4E)', fontWeight: 600 }}>Status:</span>
                  {(['all', 'active', 'inactive'] as const).map((filterOpt) => (
                    <button
                      key={filterOpt}
                      type="button"
                      className={`btn ${categoryStatusFilter === filterOpt ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem', textTransform: 'capitalize' }}
                      onClick={() => setCategoryStatusFilter(filterOpt)}
                    >
                      {filterOpt === 'all'
                        ? `All (${categories.length})`
                        : filterOpt === 'active'
                          ? `Active (${categories.filter((c) => c.is_active).length})`
                          : `Inactive (${categories.filter((c) => !c.is_active).length})`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Category Table */}
              <div className="vendor-table-wrapper" style={{ marginTop: '1rem' }}>
                <table className="vendor-table">
                  <thead>
                    <tr>
                      <th style={{ width: '64px' }}>Image</th>
                      <th>Category Name</th>
                      <th>URL Slug</th>
                      <th>Description</th>
                      <th style={{ textAlign: 'center', width: '80px' }}>Order</th>
                      <th>Products</th>
                      <th style={{ textAlign: 'center', width: '110px' }}>Status</th>
                      <th style={{ textAlign: 'right', width: '140px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCategories.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: '3rem 1rem' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', color: 'var(--text-muted, #7E7085)' }}>
                            <i className="fas fa-folder-open" style={{ fontSize: '2.5rem', opacity: 0.5 }} />
                            <p style={{ margin: 0, fontWeight: 600, fontSize: '1rem' }}>
                              {categorySearch || categoryStatusFilter !== 'all' ? 'No categories match the filter criteria.' : 'No categories configured yet.'}
                            </p>
                            {categorySearch || categoryStatusFilter !== 'all' ? (
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ fontSize: '0.8rem' }}
                                onClick={() => {
                                  setCategorySearch('');
                                  setCategoryStatusFilter('all');
                                }}
                              >
                                Reset Filters
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ fontSize: '0.85rem' }}
                                onClick={openAddCategoryModal}
                              >
                                <i className="fas fa-plus" style={{ marginRight: '0.35rem' }} /> Add First Category
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredCategories.map((c) => (
                        <tr key={c.id}>
                          <td>
                            {c.resolved_image_url || c.image_url ? (
                              <img
                                src={c.resolved_image_url || c.image_url || ''}
                                alt={c.name}
                                style={{
                                  width: '44px',
                                  height: '44px',
                                  objectFit: 'cover',
                                  borderRadius: '8px',
                                  border: '1px solid #EFE4D6',
                                }}
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <div
                                style={{
                                  width: '44px',
                                  height: '44px',
                                  borderRadius: '8px',
                                  background: 'var(--brand-purple-subtle, #FAF4FE)',
                                  border: '1px solid var(--gold-border, #F3C96A)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: 'var(--brand-purple, #3E0E6D)',
                                  fontSize: '1rem',
                                }}
                              >
                                <i className="fas fa-shapes" />
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                              <strong style={{ color: 'var(--text-cocoa, #2A084E)', fontSize: '0.94rem' }}>
                                {c.name}
                              </strong>
                              {c.parent_name && (
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted, #7E7085)' }}>
                                  Subcategory of: <em>{c.parent_name}</em>
                                </span>
                              )}
                            </div>
                          </td>
                          <td>
                            <code style={{ fontSize: '0.82rem', padding: '0.2rem 0.4rem', background: '#F4EBFC', color: '#6B1BB5', borderRadius: '4px' }}>
                              {c.slug}
                            </code>
                          </td>
                          <td>
                            <span
                              style={{
                                fontSize: '0.82rem',
                                color: 'var(--text-cocoa-body, #4A3B4E)',
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                                maxWidth: '240px',
                              }}
                              title={c.description || ''}
                            >
                              {c.description || '—'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: 600, fontSize: '0.85rem' }}>
                            {c.display_order ?? 0}
                          </td>
                          <td>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.2rem 0.55rem',
                                borderRadius: '12px',
                                background: (c.product_count ?? 0) > 0 ? '#E0F2FE' : '#F3F4F6',
                                color: (c.product_count ?? 0) > 0 ? '#0369A1' : '#6B7280',
                                fontWeight: 600,
                                fontSize: '0.78rem',
                              }}
                            >
                              <i className="fas fa-box" />
                              {c.product_count ?? 0} {c.product_count === 1 ? 'item' : 'items'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <button
                              type="button"
                              onClick={() => void handleToggleCategoryActive(c)}
                              className={`status-pill ${c.is_active ? 'delivered' : 'cancelled'}`}
                              style={{ cursor: 'pointer', border: 'none', font: 'inherit' }}
                              title={`Click to ${c.is_active ? 'Deactivate' : 'Activate'}`}
                            >
                              <i className={`fas ${c.is_active ? 'fa-check-circle' : 'fa-times-circle'}`} style={{ marginRight: '0.25rem' }} />
                              {c.is_active ? 'Active' : 'Inactive'}
                            </button>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem' }}
                                onClick={() => openEditCategoryModal(c)}
                                title="Edit category"
                              >
                                <i className="fas fa-edit" />
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{
                                  padding: '0.35rem 0.6rem',
                                  fontSize: '0.8rem',
                                  color: '#DC2626',
                                  borderColor: '#FCA5A5',
                                }}
                                onClick={() => openDeleteCategoryModal(c)}
                                title="Delete category"
                              >
                                <i className="fas fa-trash-alt" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 7: ORDERS
             ================================================================= */}
          {activeTab === 'orders' && (
            <div className="vendor-card">
              <div className="vendor-card-header">
                <div>
                  <h3 className="vendor-card-title">Customer Orders ({orderCount})</h3>
                  <p className="vendor-card-subtitle">Track orders, manage fulfillment, and update statuses</p>
                </div>
              </div>

              {/* Order Status Filters & Search */}
              <div className="vendor-filter-bar">
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {[
                    { id: 'all', label: 'All Orders' },
                    { id: 'pending', label: 'New / Pending' },
                    { id: 'confirmed', label: 'Confirmed' },
                    { id: 'processing', label: 'Processing' },
                    { id: 'shipped', label: 'Shipped' },
                    { id: 'delivered', label: 'Delivered' },
                    { id: 'cancelled', label: 'Cancelled' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      className={`btn ${orderStatusFilter === tab.id ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ fontSize: '0.82rem', padding: '0.4rem 0.85rem' }}
                      onClick={() => {
                        setOrderStatusFilter(tab.id);
                        void loadOrders(1, tab.id);
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div style={{ minWidth: '220px' }}>
                  <input
                    type="text"
                    className="vendor-input"
                    placeholder="Search by Order # or Customer..."
                    value={orderSearchQuery}
                    onChange={(e) => setOrderSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && void loadOrders(1)}
                  />
                </div>
              </div>

              {/* Orders Table */}
              <div className="vendor-table-wrapper">
                <table className="vendor-table">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Customer</th>
                      <th>Date</th>
                      <th>Items</th>
                      <th>Total Amount</th>
                      <th>Payment</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: '3rem', color: '#8C7A70' }}>
                          No orders matching this filter.
                        </td>
                      </tr>
                    ) : (
                      orders.map((o) => (
                        <tr key={o.id}>
                          <td>
                            <strong>{o.order_number}</strong>
                          </td>
                          <td>
                            <div>{o.customer_name || 'Customer'}</div>
                            <span style={{ fontSize: '0.75rem', color: '#8C7A70' }}>{o.customer_email}</span>
                          </td>
                          <td>{new Date(o.created_at).toLocaleDateString('en-IN')}</td>
                          <td>{o.item_count ?? 1} item(s)</td>
                          <td>
                            <strong>{CURRENCY_SYMBOL}{o.total_amount}</strong>
                          </td>
                          <td>
                            <span className={`status-pill ${o.payment_status === 'paid' ? 'delivered' : 'pending'}`}>
                              {o.payment_method?.toUpperCase()} &bull; {o.payment_status}
                            </span>
                          </td>
                          <td>
                            <span className={`status-pill ${o.order_status}`}>{o.order_status}</span>
                          </td>
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
                              onClick={() => void handleViewOrderDetail(o.id)}
                            >
                              View Details
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Order Pagination */}
              {orderTotalPages > 1 && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1rem' }}>
                  <span style={{ fontSize: '0.85rem', color: '#8C7A70' }}>
                    Page {orderPage} of {orderTotalPages} ({orderCount} orders)
                  </span>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={orderPage <= 1}
                      onClick={() => void loadOrders(orderPage - 1)}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={orderPage >= orderTotalPages}
                      onClick={() => void loadOrders(orderPage + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              TAB 8: CUSTOMERS
             ================================================================= */}
          {activeTab === 'customers' && (
            <div className="vendor-card">
              <div className="vendor-card-header">
                <div>
                  <h3 className="vendor-card-title">Customer Directory</h3>
                  <p className="vendor-card-subtitle">Registered shoppers on CHOCOCANDY</p>
                </div>
                <div style={{ width: '280px' }}>
                  <input
                    type="text"
                    className="vendor-input"
                    placeholder="Search by name, email, phone..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && void loadCustomers()}
                  />
                </div>
              </div>

              <div className="vendor-table-wrapper">
                <table className="vendor-table">
                  <thead>
                    <tr>
                      <th>Customer Name</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>Joined Date</th>
                      <th>Orders Placed</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: '#8C7A70' }}>
                          No customers found.
                        </td>
                      </tr>
                    ) : (
                      customers.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <strong>{c.first_name || c.last_name ? `${c.first_name} ${c.last_name}` : c.username}</strong>
                          </td>
                          <td>{c.email}</td>
                          <td>{c.phone || '—'}</td>
                          <td>{c.date_joined ? new Date(c.date_joined).toLocaleDateString('en-IN') : '—'}</td>
                          <td>
                            <span className="status-pill confirmed">{c.order_count ?? 0} orders</span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
                              onClick={() => void handleViewCustomerDetail(c.id)}
                            >
                              Order History
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 9: COUPONS & DISCOUNTS
             ================================================================= */}
          {activeTab === 'coupons' && (
            <div className="vendor-card">
              <div className="vendor-card-header">
                <div>
                  <h3 className="vendor-card-title">Coupons & Store Discounts ({coupons.length})</h3>
                  <p className="vendor-card-subtitle">Reward your shoppers with discount codes</p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <input
                    type="text"
                    className="vendor-input"
                    placeholder="Search coupon code..."
                    style={{ width: '200px' }}
                    value={couponSearch}
                    onChange={(e) => setCouponSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && void loadCoupons()}
                  />
                  <button type="button" className="btn btn-primary" onClick={() => setShowCouponModal(true)}>
                    <i className="fas fa-plus" style={{ marginRight: '0.4rem' }} />
                    Create Coupon
                  </button>
                </div>
              </div>

              <div className="vendor-table-wrapper">
                <table className="vendor-table">
                  <thead>
                    <tr>
                      <th>Coupon Code</th>
                      <th>Discount Value</th>
                      <th>Min Order Value</th>
                      <th>Expires</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coupons.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: '#8C7A70' }}>
                          No active coupons. Click "+ Create Coupon" to add promotional codes.
                        </td>
                      </tr>
                    ) : (
                      coupons.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <strong style={{ letterSpacing: '0.05em' }}>{c.code}</strong>
                            {c.description && (
                              <span style={{ display: 'block', fontSize: '0.75rem', color: '#8C7A70' }}>
                                {c.description}
                              </span>
                            )}
                          </td>
                          <td>
                            <strong>
                              {c.discount_type === 'percentage'
                                ? `${c.discount_value}% OFF`
                                : `${CURRENCY_SYMBOL}${c.discount_value} OFF`}
                            </strong>
                          </td>
                          <td>{CURRENCY_SYMBOL}{c.minimum_cart_value}</td>
                          <td>
                            {c.expires_at ? new Date(c.expires_at).toLocaleDateString('en-IN') : 'No expiration'}
                          </td>
                          <td>
                            <span className={`status-pill ${c.is_active ? 'delivered' : 'cancelled'}`}>
                              {c.is_active ? 'Active' : 'Disabled'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ fontSize: '0.8rem', padding: '0.35rem 0.65rem', marginRight: '0.4rem' }}
                              onClick={() => void handleToggleCouponActive(c)}
                            >
                              {c.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ fontSize: '0.8rem', padding: '0.35rem 0.65rem', color: '#DC2626' }}
                              onClick={() => handleDeleteCoupon(c)}
                            >
                              <i className="fas fa-trash-alt" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 10: EVENT INQUIRIES
             ================================================================= */}
          {activeTab === 'inquiries' && (
            <div className="vendor-card">
              <div className="vendor-card-header">
                <div>
                  <h3 className="vendor-card-title">Event Decoration Inquiries ({inquiries.length})</h3>
                  <p className="vendor-card-subtitle">Inquiries from customers planning special events</p>
                </div>
              </div>

              <div className="vendor-table-wrapper">
                <table className="vendor-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Event Type</th>
                      <th>Event Date</th>
                      <th>Received Date</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Update Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inquiries.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: '#8C7A70' }}>
                          No event inquiries submitted yet.
                        </td>
                      </tr>
                    ) : (
                      inquiries.map((inq) => (
                        <tr key={inq.id}>
                          <td>
                            <strong>{inq.customer_name}</strong>
                            <span style={{ display: 'block', fontSize: '0.75rem', color: '#8C7A70' }}>{inq.email}</span>
                          </td>
                          <td>
                            <span className="status-pill confirmed">{inq.event_type}</span>
                          </td>
                          <td>{inq.event_date ? new Date(inq.event_date).toLocaleDateString('en-IN') : 'Flexible'}</td>
                          <td>{new Date(inq.created_at).toLocaleDateString('en-IN')}</td>
                          <td>
                            <span className={`status-pill ${inq.inquiry_status}`}>{inq.inquiry_status}</span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <select
                              className="vendor-select"
                              style={{ width: 'auto', padding: '0.35rem 0.65rem', fontSize: '0.8rem' }}
                              value={inq.inquiry_status}
                              onChange={async (e) => {
                                const next = e.target.value as EventInquiryStatus;
                                try {
                                  await eventsApi.updateAdminInquiryStatus(inq.id, next);
                                  setToast({ kind: 'success', message: 'Inquiry status updated.' });
                                  setInquiries((prev) =>
                                    prev.map((i) => (i.id === inq.id ? { ...i, inquiry_status: next } : i)),
                                  );
                                } catch (err) {
                                  setToast({ kind: 'danger', message: 'Failed to update status.' });
                                }
                              }}
                            >
                              <option value="new">New</option>
                              <option value="contacted">Contacted</option>
                              <option value="quoted">Quoted</option>
                              <option value="closed">Closed</option>
                            </select>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 11: STORE SETTINGS
             ================================================================= */}
          {activeTab === 'settings' && storeSettings && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {/* Store Info Form */}
              <div className="vendor-card">
                <div className="vendor-card-header">
                  <div>
                    <h3 className="vendor-card-title">Store Information</h3>
                    <p className="vendor-card-subtitle">Public details and operational contact information</p>
                  </div>
                </div>

                <form onSubmit={handleSaveStoreSettings} className="vendor-form-grid">
                  <div className="vendor-form-group">
                    <label className="vendor-label">Store Name</label>
                    <input
                      type="text"
                      className="vendor-input"
                      value={storeFormName}
                      onChange={(e) => setStoreFormName(e.target.value)}
                    />
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">Contact Phone</label>
                    <input
                      type="text"
                      className="vendor-input"
                      value={storeFormPhone}
                      onChange={(e) => setStoreFormPhone(e.target.value)}
                    />
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">Contact Email</label>
                    <input
                      type="email"
                      className="vendor-input"
                      value={storeFormEmail}
                      onChange={(e) => setStoreFormEmail(e.target.value)}
                    />
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">Physical Address</label>
                    <input
                      type="text"
                      className="vendor-input"
                      value={storeFormAddress}
                      onChange={(e) => setStoreFormAddress(e.target.value)}
                    />
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">City</label>
                    <input
                      type="text"
                      className="vendor-input"
                      value={storeFormCity}
                      onChange={(e) => setStoreFormCity(e.target.value)}
                    />
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">State</label>
                    <input
                      type="text"
                      className="vendor-input"
                      value={storeFormState}
                      onChange={(e) => setStoreFormState(e.target.value)}
                    />
                  </div>

                  <div className="vendor-form-group full-width" style={{ marginTop: '0.5rem' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={storeFormActive}
                        onChange={(e) => setStoreFormActive(e.target.checked)}
                      />
                      <span style={{ fontWeight: 600 }}>Store is currently OPEN to receive customer orders</span>
                    </label>
                  </div>

                  <div className="vendor-form-group full-width" style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" className="btn btn-primary">
                      Save Store Information
                    </button>
                  </div>
                </form>
              </div>

              {/* Serviceable Delivery Pincodes */}
              <div className="vendor-card">
                <div className="vendor-card-header">
                  <div>
                    <h3 className="vendor-card-title">Delivery Serviceability</h3>
                    <p className="vendor-card-subtitle">
                      Pincodes where customers can place delivery orders
                    </p>
                  </div>
                </div>

                <form onSubmit={handleAddPincode} style={{ display: 'flex', gap: '0.75rem', maxWidth: '380px' }}>
                  <input
                    type="text"
                    maxLength={6}
                    className="vendor-input"
                    placeholder="Enter 6-digit pincode..."
                    value={newServicePincode}
                    onChange={(e) => setNewServicePincode(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary" style={{ whiteSpace: 'nowrap' }}>
                    Add Pincode
                  </button>
                </form>

                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                  {storeSettings.serviceable_pincodes?.length === 0 ? (
                    <p style={{ color: '#8C7A70', fontSize: '0.9rem' }}>No specific delivery pincodes configured.</p>
                  ) : (
                    storeSettings.serviceable_pincodes.map((pin) => (
                      <div
                        key={pin.id}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          padding: '0.4rem 0.85rem',
                          background: '#F3E8FF',
                          color: '#6D28D9',
                          borderRadius: '9999px',
                          fontWeight: 700,
                          fontSize: '0.85rem',
                        }}
                      >
                        <span>{pin.pincode}</span>
                        <button
                          type="button"
                          onClick={() => void handleRemovePincode(pin.pincode)}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#6D28D9',
                            cursor: 'pointer',
                            padding: 0,
                            lineHeight: 1,
                          }}
                          aria-label={`Remove pincode ${pin.pincode}`}
                        >
                          &times;
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* =====================================================================
          MODAL: ADD / EDIT PRODUCT
         ===================================================================== */}
      {editingProduct && (
        <div className="vendor-modal-backdrop" onClick={() => setEditingProduct(null)}>
          <div className="vendor-modal" onClick={(e) => e.stopPropagation()}>
            <div className="vendor-modal-header">
              <h3 className="vendor-modal-title">
                {editingProduct.id ? 'Edit Product Details' : 'Add New Product'}
              </h3>
              <button
                type="button"
                className="vendor-modal-close"
                onClick={() => setEditingProduct(null)}
                aria-label="Close"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <div className="vendor-modal-body">
                <div className="vendor-form-grid">
                  <div className="vendor-form-group full-width">
                    <label className="vendor-label">
                      Product Name <span className="required">*</span>
                    </label>
                    <input
                      type="text"
                      className="vendor-input"
                      placeholder="e.g. Belgian Dark Chocolate Truffles"
                      required
                      value={productFormName}
                      onChange={(e) => setProductFormName(e.target.value)}
                    />
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">
                      Category <span className="required">*</span>
                    </label>
                    <select
                      className="vendor-select"
                      required
                      value={productFormCategoryId}
                      onChange={(e) => setProductFormCategoryId(e.target.value)}
                    >
                      <option value="">Select Category</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">Product SKU (Code)</label>
                    <input
                      type="text"
                      className="vendor-input"
                      placeholder="e.g. TRUF-001"
                      value={productFormSku}
                      onChange={(e) => setProductFormSku(e.target.value)}
                    />
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">
                      Selling Price ({CURRENCY_SYMBOL}) <span className="required">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      className="vendor-input"
                      placeholder="299.00"
                      required
                      value={productFormPrice}
                      onChange={(e) => setProductFormPrice(e.target.value)}
                    />
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">Original / MRP Price ({CURRENCY_SYMBOL})</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      className="vendor-input"
                      placeholder="399.00 (optional)"
                      value={productFormOriginalPrice}
                      onChange={(e) => setProductFormOriginalPrice(e.target.value)}
                    />
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">
                      Available Stock Quantity <span className="required">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      className="vendor-input"
                      required
                      value={productFormStock}
                      onChange={(e) => setProductFormStock(e.target.value)}
                    />
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">Image Web Address (URL)</label>
                    <input
                      type="url"
                      className="vendor-input"
                      placeholder="https://... or /assets/..."
                      value={productFormImageUrl}
                      onChange={(e) => setProductFormImageUrl(e.target.value)}
                    />
                  </div>

                  {productFormImageUrl && (
                    <div className="vendor-form-group full-width" style={{ textAlign: 'center' }}>
                      <label className="vendor-label" style={{ marginBottom: '0.4rem' }}>Image Preview</label>
                      <img
                        src={productFormImageUrl}
                        alt="Product preview"
                        style={{ maxHeight: '120px', borderRadius: '10px', objectFit: 'contain', margin: '0 auto' }}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    </div>
                  )}

                  <div className="vendor-form-group full-width">
                    <label className="vendor-label">Short Description</label>
                    <textarea
                      rows={3}
                      className="vendor-textarea"
                      placeholder="Provide helpful details about taste, ingredients, or occasion..."
                      value={productFormDescription}
                      onChange={(e) => setProductFormDescription(e.target.value)}
                    />
                  </div>

                  <div className="vendor-form-group full-width" style={{ display: 'flex', gap: '1.5rem' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={productFormIsAvailable}
                        onChange={(e) => setProductFormIsAvailable(e.target.checked)}
                      />
                      <span>In Stock (Available for Purchase)</span>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={productFormIsActive}
                        onChange={(e) => setProductFormIsActive(e.target.checked)}
                      />
                      <span>Show on Storefront (Active)</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="vendor-modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={isSavingProduct}
                  onClick={() => setEditingProduct(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSavingProduct}>
                  {isSavingProduct ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: ORDER DETAILS
         ===================================================================== */}
      {selectedOrder && (
        <div className="vendor-modal-backdrop" onClick={() => setSelectedOrder(null)}>
          <div className="vendor-modal" style={{ maxWidth: '720px' }} onClick={(e) => e.stopPropagation()}>
            <div className="vendor-modal-header">
              <div>
                <h3 className="vendor-modal-title">Order #{selectedOrder.order_number}</h3>
                <span style={{ fontSize: '0.8rem', color: '#8C7A70' }}>
                  Placed on {new Date(selectedOrder.created_at).toLocaleString('en-IN')}
                </span>
              </div>
              <button
                type="button"
                className="vendor-modal-close"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <div className="vendor-modal-body">
              {/* Stepper Status Progression */}
              <div className="vendor-stepper" style={{ marginBottom: '1rem' }}>
                {['pending', 'confirmed', 'processing', 'shipped', 'delivered'].map((st, idx) => {
                  const statusOrder = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];
                  const currentIdx = statusOrder.indexOf(selectedOrder.order_status);
                  const isDone = currentIdx >= idx;
                  const isCurr = selectedOrder.order_status === st;
                  return (
                    <div
                      key={st}
                      className={`vendor-step-item ${isCurr ? 'active' : isDone ? 'completed' : ''}`}
                    >
                      <div className="vendor-step-circle">{isDone && !isCurr ? '✓' : idx + 1}</div>
                      <span className="vendor-step-label" style={{ textTransform: 'capitalize' }}>
                        {st}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Action Buttons for advancing status */}
              <div
                style={{
                  background: '#FAF5F0',
                  padding: '1rem 1.25rem',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                }}
              >
                <div>
                  <strong style={{ fontSize: '0.9rem' }}>Current Order Status:</strong>
                  <span className={`status-pill ${selectedOrder.order_status}`} style={{ marginLeft: '0.5rem' }}>
                    {selectedOrder.order_status}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {selectedOrder.order_status === 'pending' && (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ fontSize: '0.82rem', padding: '0.4rem 0.85rem' }}
                        disabled={busyId === selectedOrder.id}
                        onClick={() =>
                          handleAdvanceOrderStatus(selectedOrder.id, 'pending', 'confirmed', 'Confirm Order')
                        }
                      >
                        Confirm Order
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ fontSize: '0.82rem', padding: '0.4rem 0.85rem', color: '#DC2626' }}
                        disabled={busyId === selectedOrder.id}
                        onClick={() =>
                          handleAdvanceOrderStatus(selectedOrder.id, 'pending', 'cancelled', 'Cancel Order')
                        }
                      >
                        Cancel
                      </button>
                    </>
                  )}

                  {selectedOrder.order_status === 'confirmed' && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ fontSize: '0.82rem', padding: '0.4rem 0.85rem' }}
                      disabled={busyId === selectedOrder.id}
                      onClick={() =>
                        handleAdvanceOrderStatus(selectedOrder.id, 'confirmed', 'processing', 'Start Processing')
                      }
                    >
                      Start Processing
                    </button>
                  )}

                  {selectedOrder.order_status === 'processing' && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ fontSize: '0.82rem', padding: '0.4rem 0.85rem' }}
                      disabled={busyId === selectedOrder.id}
                      onClick={() =>
                        handleAdvanceOrderStatus(selectedOrder.id, 'processing', 'shipped', 'Mark as Shipped')
                      }
                    >
                      Mark as Shipped
                    </button>
                  )}

                  {selectedOrder.order_status === 'shipped' && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ fontSize: '0.82rem', padding: '0.4rem 0.85rem' }}
                      disabled={busyId === selectedOrder.id}
                      onClick={() =>
                        handleAdvanceOrderStatus(selectedOrder.id, 'shipped', 'delivered', 'Mark as Delivered')
                      }
                    >
                      Mark as Delivered
                    </button>
                  )}
                </div>
              </div>

              {/* Customer & Address Details */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                <div style={{ background: '#FFFFFF', border: '1px solid #EFE6DC', borderRadius: '12px', padding: '1rem' }}>
                  <h4 style={{ margin: '0 0 0.5rem', color: '#6D28D9', fontSize: '0.95rem' }}>
                    <i className="fas fa-user" style={{ marginRight: '0.4rem' }} /> Customer
                  </h4>
                  <p style={{ margin: 0, fontWeight: 700 }}>{selectedOrder.customer_name || 'Customer'}</p>
                  <p style={{ margin: '0.2rem 0', color: '#8C7A70', fontSize: '0.85rem' }}>{selectedOrder.customer_email}</p>
                  {selectedOrder.customer_phone && (
                    <p style={{ margin: 0, color: '#8C7A70', fontSize: '0.85rem' }}>Phone: {selectedOrder.customer_phone}</p>
                  )}
                </div>

                <div style={{ background: '#FFFFFF', border: '1px solid #EFE6DC', borderRadius: '12px', padding: '1rem' }}>
                  <h4 style={{ margin: '0 0 0.5rem', color: '#6D28D9', fontSize: '0.95rem' }}>
                    <i className="fas fa-truck" style={{ marginRight: '0.4rem' }} /> Delivery Address
                  </h4>
                  {selectedOrder.shipping_address ? (
                    <div style={{ fontSize: '0.85rem', color: '#5C4A42', lineHeight: 1.5 }}>
                      <strong>{selectedOrder.shipping_address.full_name}</strong>
                      <br />
                      {selectedOrder.shipping_address.address_line1}
                      {selectedOrder.shipping_address.address_line2 && `, ${selectedOrder.shipping_address.address_line2}`}
                      <br />
                      {selectedOrder.shipping_address.city}, {selectedOrder.shipping_address.state} -{' '}
                      {selectedOrder.shipping_address.postal_code}
                    </div>
                  ) : (
                    <p style={{ margin: 0, color: '#8C7A70', fontSize: '0.85rem' }}>Standard store fulfillment</p>
                  )}
                </div>
              </div>

              {/* Items List */}
              <div>
                <h4 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Ordered Items</h4>
                <div className="vendor-table-wrapper">
                  <table className="vendor-table vendor-order-items-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th className="vendor-col-price">Unit Price</th>
                        <th className="vendor-col-qty">Qty</th>
                        <th className="vendor-col-total" style={{ textAlign: 'right' }}>Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedOrder.items?.map((it) => (
                        <tr key={it.id}>
                          <td className="vendor-col-product">
                            <div className="vendor-order-product-cell">
                              <div className="vendor-order-product-thumb">
                                <AssetImage
                                  localPath={resolveMediaUrl(it.primary_image_url)}
                                  alt={it.product_name}
                                  className="vendor-order-product-img"
                                  fallbackLabel=""
                                  fallbackIconClass="fas fa-box-open"
                                />
                              </div>
                              <div className="vendor-order-product-meta">
                                <strong className="vendor-order-product-name">{it.product_name}</strong>
                                {(it as any).variant && (
                                  <span className="vendor-order-product-variant">
                                    Variant: {(it as any).variant}
                                  </span>
                                )}
                                {it.product_sku && (
                                  <span className="vendor-order-product-sku">
                                    SKU: {it.product_sku}
                                  </span>
                                )}
                                <div className="vendor-order-item-mobile-meta">
                                  <span className="vendor-order-item-mobile-pricing">
                                    {CURRENCY_SYMBOL}{it.unit_price} &times; {it.quantity}
                                  </span>
                                  <span className="vendor-order-item-mobile-total">
                                    {CURRENCY_SYMBOL}{it.total_price}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="vendor-col-price">{CURRENCY_SYMBOL}{it.unit_price}</td>
                          <td className="vendor-col-qty">{it.quantity}</td>
                          <td className="vendor-col-total" style={{ textAlign: 'right' }}>
                            <strong>{CURRENCY_SYMBOL}{it.total_price}</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Summary Totals */}
              <div
                style={{
                  background: '#FCFAF8',
                  border: '1px solid #EFE6DC',
                  borderRadius: '12px',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                  <span style={{ color: '#8C7A70' }}>Subtotal:</span>
                  <span>{CURRENCY_SYMBOL}{selectedOrder.subtotal}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                  <span style={{ color: '#8C7A70' }}>Shipping Fee:</span>
                  <span>{CURRENCY_SYMBOL}{selectedOrder.shipping_fee}</span>
                </div>
                {parseFloat(selectedOrder.discount_amount || '0') > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: '#059669' }}>
                    <span>Discount ({selectedOrder.coupon_code || 'Promo'}):</span>
                    <span>-{CURRENCY_SYMBOL}{selectedOrder.discount_amount}</span>
                  </div>
                )}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '1.15rem',
                    fontWeight: 800,
                    borderTop: '1px solid #EAE0D5',
                    paddingTop: '0.5rem',
                  }}
                >
                  <span>Grand Total:</span>
                  <span>{CURRENCY_SYMBOL}{selectedOrder.total_amount}</span>
                </div>
              </div>
            </div>

            <div className="vendor-modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedOrder(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: CUSTOMER ORDER HISTORY
         ===================================================================== */}
      {selectedCustomer && (
        <div className="vendor-modal-backdrop" onClick={() => setSelectedCustomer(null)}>
          <div className="vendor-modal" style={{ maxWidth: '650px' }} onClick={(e) => e.stopPropagation()}>
            <div className="vendor-modal-header">
              <div>
                <h3 className="vendor-modal-title">{selectedCustomer.name}</h3>
                <span style={{ fontSize: '0.8rem', color: '#8C7A70' }}>
                  {selectedCustomer.email} {selectedCustomer.phone ? `&bull; ${selectedCustomer.phone}` : ''}
                </span>
              </div>
              <button
                type="button"
                className="vendor-modal-close"
                onClick={() => setSelectedCustomer(null)}
                aria-label="Close"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <div className="vendor-modal-body">
              <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.95rem' }}>Customer Order History</h4>
              <div className="vendor-table-wrapper">
                <table className="vendor-table">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Date</th>
                      <th>Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedCustomer.orders?.length === 0 ? (
                      <tr>
                        <td colSpan={4} style={{ textAlign: 'center', padding: '2rem', color: '#8C7A70' }}>
                          No orders placed yet.
                        </td>
                      </tr>
                    ) : (
                      selectedCustomer.orders?.map((o) => (
                        <tr key={o.id}>
                          <td>
                            <strong>{o.order_number}</strong>
                          </td>
                          <td>{new Date(o.created_at).toLocaleDateString('en-IN')}</td>
                          <td>
                            <strong>{CURRENCY_SYMBOL}{o.total_amount}</strong>
                          </td>
                          <td>
                            <span className={`status-pill ${o.order_status}`}>{o.order_status}</span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="vendor-modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedCustomer(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: CREATE COUPON
         ===================================================================== */}
      {showCouponModal && (
        <div className="vendor-modal-backdrop" onClick={() => setShowCouponModal(false)}>
          <div className="vendor-modal" style={{ maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <div className="vendor-modal-header">
              <h3 className="vendor-modal-title">Create Discount Coupon</h3>
              <button
                type="button"
                className="vendor-modal-close"
                onClick={() => setShowCouponModal(false)}
                aria-label="Close"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <form onSubmit={handleCreateCoupon}>
              <div className="vendor-modal-body">
                <div className="vendor-form-group">
                  <label className="vendor-label">
                    Coupon Code <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    className="vendor-input"
                    placeholder="e.g. SWEET20"
                    required
                    style={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                  />
                </div>

                <div className="vendor-form-group">
                  <label className="vendor-label">Description</label>
                  <input
                    type="text"
                    className="vendor-input"
                    placeholder="e.g. 20% off festival celebration"
                    value={newCouponDescription}
                    onChange={(e) => setNewCouponDescription(e.target.value)}
                  />
                </div>

                <div className="vendor-form-grid">
                  <div className="vendor-form-group">
                    <label className="vendor-label">Discount Type</label>
                    <select
                      className="vendor-select"
                      value={newCouponType}
                      onChange={(e) => setNewCouponType(e.target.value as 'percentage' | 'fixed')}
                    >
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed Amount (₹)</option>
                    </select>
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">
                      Discount Value <span className="required">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      className="vendor-input"
                      placeholder={newCouponType === 'percentage' ? '15' : '100'}
                      required
                      value={newCouponValue}
                      onChange={(e) => setNewCouponValue(e.target.value)}
                    />
                  </div>
                </div>

                <div className="vendor-form-grid">
                  <div className="vendor-form-group">
                    <label className="vendor-label">Minimum Order Value ({CURRENCY_SYMBOL})</label>
                    <input
                      type="number"
                      min="0"
                      className="vendor-input"
                      value={newCouponMinCart}
                      onChange={(e) => setNewCouponMinCart(e.target.value)}
                    />
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">Expiry Date</label>
                    <input
                      type="date"
                      className="vendor-input"
                      value={newCouponExpiry}
                      onChange={(e) => setNewCouponExpiry(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="vendor-modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCouponModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Coupon
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: ADD / EDIT CATEGORY
         ===================================================================== */}
      {editingCategory && (
        <div className="vendor-modal-backdrop" onClick={() => !isSavingCategory && setEditingCategory(null)}>
          <div className="vendor-modal" style={{ maxWidth: '600px' }} onClick={(e) => e.stopPropagation()}>
            <div className="vendor-modal-header">
              <h3 className="vendor-modal-title">
                {editingCategory === 'new'
                  ? 'Add New Category'
                  : `Edit Category: ${typeof editingCategory === 'object' ? editingCategory.name : ''}`}
              </h3>
              <button
                type="button"
                className="vendor-modal-close"
                onClick={() => setEditingCategory(null)}
                disabled={isSavingCategory}
                aria-label="Close"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory}>
              <div className="vendor-modal-body">
                {categoryFormError && (
                  <div
                    style={{
                      background: '#FDE8E8',
                      border: '1px solid #F98080',
                      color: '#9B1C1C',
                      padding: '0.75rem 1rem',
                      borderRadius: '8px',
                      fontSize: '0.88rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                    }}
                  >
                    <i className="fas fa-exclamation-circle" />
                    <span>{categoryFormError}</span>
                  </div>
                )}

                <div className="vendor-form-grid">
                  <div className="vendor-form-group">
                    <label className="vendor-label">
                      Category Name <span className="required">*</span>
                    </label>
                    <input
                      type="text"
                      className="vendor-input"
                      placeholder="e.g. Celebration Balloons"
                      required
                      value={categoryFormName}
                      onChange={(e) => setCategoryFormName(e.target.value)}
                    />
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">
                      URL Slug <span style={{ fontSize: '0.78rem', color: '#8C7A70', fontWeight: 'normal' }}>(auto-generated if empty)</span>
                    </label>
                    <input
                      type="text"
                      className="vendor-input"
                      placeholder="e.g. celebration-balloons"
                      value={categoryFormSlug}
                      onChange={(e) => setCategoryFormSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '-'))}
                    />
                  </div>
                </div>

                <div className="vendor-form-grid">
                  <div className="vendor-form-group">
                    <label className="vendor-label">Parent Category</label>
                    <select
                      className="vendor-select"
                      value={categoryFormParentId}
                      onChange={(e) => setCategoryFormParentId(e.target.value === '' ? '' : Number(e.target.value))}
                    >
                      <option value="">-- None (Top-Level Category) --</option>
                      {categories
                        .filter((c) => editingCategory === 'new' || (typeof editingCategory === 'object' && c.id !== editingCategory.id))
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="vendor-form-group">
                    <label className="vendor-label">Display Order</label>
                    <input
                      type="number"
                      min="0"
                      className="vendor-input"
                      placeholder="0"
                      value={categoryFormDisplayOrder}
                      onChange={(e) => setCategoryFormDisplayOrder(e.target.value)}
                    />
                  </div>
                </div>

                <div className="vendor-form-group full-width">
                  <label className="vendor-label">Description</label>
                  <textarea
                    rows={2}
                    className="vendor-textarea"
                    placeholder="Brief description of products in this category..."
                    value={categoryFormDescription}
                    onChange={(e) => setCategoryFormDescription(e.target.value)}
                  />
                </div>

                <div className="vendor-form-group full-width">
                  <label className="vendor-label">Category Image</label>
                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <label className="btn btn-secondary" style={{ cursor: 'pointer', margin: 0, fontSize: '0.85rem' }}>
                      <i className="fas fa-upload" style={{ marginRight: '0.4rem' }} />
                      {categoryImageFile ? 'Change File' : 'Upload Image'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            if (file.size > 5 * 1024 * 1024) {
                              setCategoryFormError('Category image file size exceeds 5MB limit.');
                              return;
                            }
                            setCategoryFormError(null);
                            setCategoryImageFile(file);
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setCategoryImagePreview(reader.result as string);
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                    <span style={{ fontSize: '0.82rem', color: '#8C7A70' }}>OR Image URL:</span>
                    <input
                      type="text"
                      className="vendor-input"
                      placeholder="https://... or /assets/..."
                      style={{ flex: 1, minWidth: '180px' }}
                      value={categoryFormImageUrl}
                      onChange={(e) => {
                        setCategoryFormImageUrl(e.target.value);
                        if (!categoryImageFile) {
                          setCategoryImagePreview(e.target.value || null);
                        }
                      }}
                    />
                  </div>

                  {(categoryImagePreview || categoryFormImageUrl) && (
                    <div
                      style={{
                        marginTop: '0.75rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '1rem',
                        background: '#FAF6F2',
                        padding: '0.75rem',
                        borderRadius: '10px',
                        border: '1px solid #EFE4D6',
                      }}
                    >
                      <img
                        src={categoryImagePreview || categoryFormImageUrl}
                        alt="Category Preview"
                        style={{ width: '56px', height: '56px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #EFE4D6' }}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: 600, color: '#2D1E18', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {categoryImageFile ? categoryImageFile.name : 'Category Image'}
                        </p>
                        <span style={{ fontSize: '0.78rem', color: '#8C7A70' }}>
                          {categoryImageFile ? `${(categoryImageFile.size / 1024).toFixed(1)} KB` : 'Image URL specified'}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '0.35rem 0.65rem', fontSize: '0.78rem' }}
                        onClick={() => {
                          setCategoryImageFile(null);
                          setCategoryImagePreview(null);
                          setCategoryFormImageUrl('');
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>

                <div className="vendor-form-group full-width">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontWeight: 600, color: '#2D1E18' }}>
                    <input
                      type="checkbox"
                      checked={categoryFormIsActive}
                      onChange={(e) => setCategoryFormIsActive(e.target.checked)}
                      style={{ width: '18px', height: '18px', accentColor: '#3E0E6D' }}
                    />
                    <span>Active Category</span>
                  </label>
                  <span style={{ fontSize: '0.8rem', color: '#8C7A70', marginLeft: '1.75rem' }}>
                    Active categories and their products are immediately visible on the public customer storefront.
                  </span>
                </div>
              </div>

              <div className="vendor-modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditingCategory(null)}
                  disabled={isSavingCategory}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSavingCategory}
                >
                  {isSavingCategory ? (
                    <>
                      <i className="fas fa-spinner fa-spin" style={{ marginRight: '0.4rem' }} />
                      Saving...
                    </>
                  ) : editingCategory === 'new' ? (
                    'Create Category'
                  ) : (
                    'Save Changes'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: SAFE DELETE / REASSIGN CATEGORY
         ===================================================================== */}
      {deletingCategory && (
        <div className="vendor-modal-backdrop" onClick={() => !isDeletingCategory && !isReassigningProducts && setDeletingCategory(null)}>
          <div className="vendor-modal" style={{ maxWidth: '540px' }} onClick={(e) => e.stopPropagation()}>
            <div className="vendor-modal-header">
              <h3 className="vendor-modal-title">
                {(deletingCategory.product_count ?? 0) > 0
                  ? 'Cannot Delete Category'
                  : (deletingCategory.child_count ?? 0) > 0
                  ? 'Cannot Delete Category'
                  : 'Confirm Category Deletion'}
              </h3>
              <button
                type="button"
                className="vendor-modal-close"
                onClick={() => setDeletingCategory(null)}
                disabled={isDeletingCategory || isReassigningProducts}
                aria-label="Close"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <div className="vendor-modal-body">
              {(deletingCategory.product_count ?? 0) > 0 ? (
                <>
                  <div
                    style={{
                      background: '#FFF8E1',
                      border: '1px solid #F6C343',
                      borderRadius: '10px',
                      padding: '1rem',
                      color: '#855E00',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                      <i className="fas fa-shield-alt" style={{ fontSize: '1.1rem' }} />
                      <span>Protected Category: Has {deletingCategory.product_count} Active Product(s)</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.45 }}>
                      To prevent orphaned products or catalog corruption, categories containing products cannot be deleted. You can either <strong>deactivate</strong> this category or <strong>reassign its products</strong> to another category first.
                    </p>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
                    <div style={{ border: '1px solid #EFE6DC', borderRadius: '10px', padding: '1rem', background: '#FAF6F2' }}>
                      <h4 style={{ margin: '0 0 0.35rem', fontSize: '0.95rem', color: '#2D1E18' }}>Option 1: Deactivate Category</h4>
                      <p style={{ margin: '0 0 0.75rem', fontSize: '0.82rem', color: '#8C7A70' }}>
                        Hides this category from public customer navigation while preserving all product data safely in the admin console.
                      </p>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={async () => {
                          await handleToggleCategoryActive(deletingCategory);
                          setDeletingCategory(null);
                        }}
                      >
                        <i className="fas fa-eye-slash" style={{ marginRight: '0.4rem' }} />
                        {deletingCategory.is_active ? 'Deactivate Category' : 'Already Inactive'}
                      </button>
                    </div>

                    <div style={{ border: '1px solid #EFE6DC', borderRadius: '10px', padding: '1rem', background: '#FAF6F2' }}>
                      <h4 style={{ margin: '0 0 0.35rem', fontSize: '0.95rem', color: '#2D1E18' }}>Option 2: Reassign Products to Another Category</h4>
                      <p style={{ margin: '0 0 0.75rem', fontSize: '0.82rem', color: '#8C7A70' }}>
                        Atomically moves all {deletingCategory.product_count} product(s) to another category so this category can then be safely removed.
                      </p>
                      <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                        <select
                          className="vendor-select"
                          style={{ flex: 1, minWidth: '180px' }}
                          value={reassignTargetId}
                          onChange={(e) => setReassignTargetId(e.target.value === '' ? '' : Number(e.target.value))}
                        >
                          <option value="">-- Choose Target Category --</option>
                          {categories
                            .filter((c) => c.id !== deletingCategory.id)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.product_count ?? 0} products)
                              </option>
                            ))}
                        </select>
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={!reassignTargetId || isReassigningProducts}
                          onClick={handleReassignProducts}
                        >
                          {isReassigningProducts ? (
                            <>
                              <i className="fas fa-spinner fa-spin" style={{ marginRight: '0.4rem' }} />
                              Reassigning...
                            </>
                          ) : (
                            'Reassign Products'
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              ) : (deletingCategory.child_count ?? 0) > 0 ? (
                <div
                  style={{
                    background: '#FFF8E1',
                    border: '1px solid #F6C343',
                    borderRadius: '10px',
                    padding: '1rem',
                    color: '#855E00',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                    <i className="fas fa-exclamation-triangle" style={{ fontSize: '1.1rem' }} />
                    <span>Contains {deletingCategory.child_count} Subcategory(s)</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.45 }}>
                    This category is a parent to {deletingCategory.child_count} subcategories. Please reassign or delete the subcategories first before deleting <strong>"{deletingCategory.name}"</strong>.
                  </p>
                </div>
              ) : (
                <div>
                  <p style={{ margin: '0 0 1rem', fontSize: '0.95rem', color: '#2D1E18' }}>
                    Are you sure you want to permanently delete category <strong>"{deletingCategory.name}"</strong>?
                  </p>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#8C7A70' }}>
                    This category contains 0 products and 0 subcategories. This action cannot be undone.
                  </p>
                </div>
              )}
            </div>

            <div className="vendor-modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeletingCategory(null)}
                disabled={isDeletingCategory || isReassigningProducts}
              >
                Close
              </button>
              {(deletingCategory.product_count ?? 0) === 0 && (deletingCategory.child_count ?? 0) === 0 && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleDeleteCategory}
                  disabled={isDeletingCategory}
                >
                  {isDeletingCategory ? (
                    <>
                      <i className="fas fa-spinner fa-spin" style={{ marginRight: '0.4rem' }} />
                      Deleting...
                    </>
                  ) : (
                    'Delete Category'
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
