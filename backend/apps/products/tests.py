"""Tests for Product models, public Product APIs, and idempotent catalog import."""
from decimal import Decimal
from io import StringIO

from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from apps.categories.models import Category
from apps.stores.models import ServiceablePincode, Store

from .models import Product, ProductImage, ProductSpecification
from .services.catalog_importer import import_catalog_data


class ProductModelTests(TestCase):
    def setUp(self) -> None:
        self.category = Category.objects.create(id=56, name='Deepa/Diya', slug='deepa-diya')

    def test_product_creation_with_nullable_fields_and_multiple_null_skus(self) -> None:
        p1 = Product.objects.create(
            external_id=None,
            name='Premium Pink Net Fabric Backdrop Curtain',
            slug='premium-pink-net-fabric-backdrop-curtain',
            sku=None,
            category=self.category,
            short_description=None,
            description=None,
            price=Decimal('149.00'),
            original_price=Decimal('199.00'),
            stock_quantity=None,
            rating_average=None,
            rating_count=0,
            is_available=False,
        )
        p2 = Product.objects.create(
            external_id=None,
            name='White Textile Backdrop',
            slug='white-textile-backdrop',
            sku='',  # blank normalized to None
            category=self.category,
            price=Decimal('149.00'),
            original_price=None,
            stock_quantity=None,
            rating_average=None,
        )
        self.assertIsNone(p1.external_id)
        self.assertIsNone(p1.sku)
        self.assertIsNone(p2.sku)
        self.assertEqual(p1.price, Decimal('149.00'))

    def test_unique_non_null_sku_and_images_and_specifications(self) -> None:
        p1 = Product.objects.create(
            external_id=175,
            name='Lavender Scented Tea Light Candles',
            slug='lavender-scented-tea-light-candles',
            sku='1168',
            category=self.category,
            price=Decimal('49.00'),
            original_price=Decimal('99.00'),
            stock_quantity=5,
        )
        with self.assertRaises(IntegrityError), transaction.atomic():
            Product.objects.create(
                name='Duplicate SKU Candle',
                slug='duplicate-sku-candle',
                sku='1168',
                category=self.category,
                price=Decimal('29.00'),
            )

        img1 = ProductImage.objects.create(
            product=p1,
            image_url='/assets/images/products/6ae9ebaed5cf2.jpeg',
            display_order=0,
            is_primary=True,
        )
        img2 = ProductImage.objects.create(
            product=p1,
            image_url='/assets/images/products/6ae9ebaed5e32.jpeg',
            display_order=1,
            is_primary=False,
        )
        self.assertEqual(list(p1.images.all()), [img1, img2])

        with self.assertRaises(IntegrityError), transaction.atomic():
            ProductImage.objects.create(
                product=p1,
                image_url='/assets/images/products/extra.jpeg',
                display_order=2,
                is_primary=True,
            )

        spec = ProductSpecification.objects.create(product=p1, name='Pack Size', value='10 Candles', display_order=0)
        self.assertEqual(p1.specifications.count(), 1)
        self.assertEqual(spec.value, '10 Candles')

        with self.assertRaises(IntegrityError), transaction.atomic():
            ProductSpecification.objects.create(product=p1, name='Pack Size', value='20 Candles')


class ProductApiTests(TestCase):
    def setUp(self) -> None:
        self.client = APIClient()
        self.cat_candles = Category.objects.create(id=56, name='Deepa/Diya', slug='deepa-diya', display_order=1)
        self.cat_balloons = Category.objects.create(
            id=12,
            name='Balloons Metallic',
            slug='balloons-metallic',
            display_order=2,
        )
        self.cat_inactive = Category.objects.create(
            id=90,
            name='Disabled Cat',
            slug='disabled-cat',
            is_active=False,
        )

        self.p_candles = Product.objects.create(
            external_id=175,
            name='Lavender Scented Tea Light Candles (Pack of 10)',
            slug='lavender-scented-tea-light-candles-pack-of-10',
            sku='1168',
            category=self.cat_candles,
            short_description='Relaxing floral aroma candles.',
            price=Decimal('49.00'),
            original_price=Decimal('99.00'),
            stock_quantity=5,
            delivery_estimate='within 1 Hour delivery',
            is_featured=True,
            is_available=True,
            is_active=True,
        )
        ProductImage.objects.create(
            product=self.p_candles,
            image_url='/assets/images/products/6ae9ebaed5cf2.jpeg',
            alt_text='Candle image 1',
            display_order=0,
            is_primary=True,
        )
        ProductImage.objects.create(
            product=self.p_candles,
            image_url='/assets/images/products/6ae9ebaed5e32.jpeg',
            alt_text='Candle image 2',
            display_order=1,
            is_primary=False,
        )
        ProductSpecification.objects.create(
            product=self.p_candles,
            name='Aroma',
            value='Calming Lavender',
            display_order=0,
        )

        self.p_balloon = Product.objects.create(
            external_id=20,
            name='Royal Blue Celebration Balloons (Pack of 20)',
            slug='royal-blue-celebration-balloons-pack-of-20',
            sku=None,
            category=self.cat_balloons,
            price=Decimal('29.00'),
            original_price=Decimal('49.00'),
            stock_quantity=None,
            is_available=True,
            is_active=True,
        )
        self.p_oos = Product.objects.create(
            external_id=None,
            name='Out of Stock Backdrop',
            slug='out-of-stock-backdrop',
            category=self.cat_balloons,
            price=Decimal('149.00'),
            stock_quantity=0,
            is_available=False,
            is_active=True,
        )
        self.p_inactive = Product.objects.create(
            external_id=999,
            name='Secret Inactive Product',
            slug='secret-inactive-product',
            category=self.cat_candles,
            price=Decimal('10.00'),
            is_active=False,
        )
        self.p_in_inactive_cat = Product.objects.create(
            external_id=998,
            name='Product Inside Disabled Category',
            slug='product-inside-disabled-cat',
            category=self.cat_inactive,
            price=Decimal('10.00'),
            is_active=True,
        )

    def test_product_listing_filtering_sorting_pagination_and_exclusions(self) -> None:
        resp = self.client.get('/api/products/?page_size=2&ordering=-price')
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data['count'], 3)
        self.assertEqual(data['total_pages'], 2)
        self.assertEqual(data['page'], 1)
        self.assertEqual([item['slug'] for item in data['results']], [
            'out-of-stock-backdrop',
            'lavender-scented-tea-light-candles-pack-of-10',
        ])

        page2 = self.client.get('/api/products/?page=2&page_size=2&ordering=-price').json()
        self.assertEqual([item['slug'] for item in page2['results']], ['royal-blue-celebration-balloons-pack-of-20'])

        by_cat = self.client.get('/api/products/?category_id=56').json()
        self.assertEqual([item['slug'] for item in by_cat['results']], [self.p_candles.slug])

        by_price = self.client.get('/api/products/?min_price=30&max_price=100').json()
        self.assertEqual([item['slug'] for item in by_price['results']], [self.p_candles.slug])

        by_sort_asc = self.client.get('/api/products/?ordering=price').json()
        self.assertEqual(by_sort_asc['results'][0]['slug'], self.p_balloon.slug)

        # Inactive products never exposed even when requesting ?is_active=false publicly
        hidden_attempt = self.client.get('/api/products/?is_active=false').json()
        self.assertEqual(hidden_attempt['count'], 0)

        # Public writes denied
        self.assertEqual(self.client.post('/api/products/', {}, format='json').status_code, 405)

    def test_product_invalid_query_params_rejected(self) -> None:
        self.assertEqual(self.client.get('/api/products/?min_price=abc').status_code, 400)
        self.assertEqual(self.client.get('/api/products/?min_price=-5').status_code, 400)
        self.assertEqual(self.client.get('/api/products/?min_price=100&max_price=50').status_code, 400)
        self.assertEqual(self.client.get('/api/products/?category_id=notanint').status_code, 400)
        self.assertEqual(self.client.get('/api/products/?ordering=unknown_sort').status_code, 400)
        self.assertEqual(self.client.get('/api/products/?is_available=maybe').status_code, 400)

    def test_product_detail_by_uuid_slug_external_id_images_specs_and_404(self) -> None:
        for identifier in (
            str(self.p_candles.id),
            self.p_candles.slug,
            str(self.p_candles.external_id),
        ):
            resp = self.client.get(f'/api/products/{identifier}/')
            self.assertEqual(resp.status_code, 200)
            payload = resp.json()
            self.assertEqual(payload['sku'], '1168')
            self.assertEqual(payload['discount_percent'], 51)
            self.assertEqual(len(payload['images']), 2)
            self.assertTrue(payload['images'][0]['is_primary'])
            self.assertEqual(
                payload['images'][0]['resolved_image_url'],
                'http://testserver/assets/images/products/6ae9ebaed5cf2.jpeg',
            )
            self.assertEqual(payload['specifications'][0]['name'], 'Aroma')

        # Truthful null preservation when fields omitted
        balloon_detail = self.client.get(f'/api/products/{self.p_balloon.slug}/').json()
        self.assertIsNone(balloon_detail['short_description'])
        self.assertIsNone(balloon_detail['stock_quantity'])
        self.assertEqual(balloon_detail['specifications'], [])

        # Inactive or unknown product returns 404
        self.assertEqual(self.client.get(f'/api/products/{self.p_inactive.slug}/').status_code, 404)
        self.assertEqual(self.client.get(f'/api/products/{self.p_in_inactive_cat.slug}/').status_code, 404)
        self.assertEqual(self.client.get('/api/products/does-not-exist/').status_code, 404)

    def test_product_search_name_sku_and_empty_query(self) -> None:
        by_name = self.client.get('/api/products/search/?q=Lavender').json()
        self.assertEqual(by_name['count'], 1)
        self.assertEqual(by_name['results'][0]['slug'], self.p_candles.slug)

        by_sku = self.client.get('/api/products/search/?q=1168').json()
        self.assertEqual(by_sku['count'], 1)
        self.assertEqual(by_sku['results'][0]['slug'], self.p_candles.slug)

        empty_q = self.client.get('/api/products/search/?q=')
        self.assertEqual(empty_q.status_code, 200)
        self.assertEqual(empty_q.json()['count'], 0)
        self.assertEqual(empty_q.json()['results'], [])

    def test_media_asset_url_is_served_by_configured_media_root(self) -> None:
        # Verify MEDIA_URL/MEDIA_ROOT resolve and serve real asset bytes without mutating global urls module.
        from django.conf import settings
        from django.test import RequestFactory
        from django.views.static import serve

        factory = RequestFactory()
        request = factory.get('/assets/images/products/6ae9ebaed5cf2.jpeg')
        resp = serve(request, 'images/products/6ae9ebaed5cf2.jpeg', document_root=settings.MEDIA_ROOT)
        try:
            self.assertEqual(resp.status_code, 200)
            self.assertTrue(resp['Content-Type'].startswith('image/'))
        finally:
            if hasattr(resp, 'file_to_stream') and resp.file_to_stream is not None:
                resp.file_to_stream.close()

    def test_product_list_avoids_n_plus_one_queries(self) -> None:
        # Constant 3 queries (COUNT + Product/Category join + ProductImage prefetch) regardless of item count.
        with self.assertNumQueries(3):
            resp = self.client.get('/api/products/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()['count'], 3)


class CatalogImportTests(TestCase):
    def test_full_catalog_import_and_idempotent_rerun(self) -> None:
        out1 = StringIO()
        call_command('import_catalog', stdout=out1)
        self.assertEqual(Category.objects.count(), 36)
        self.assertEqual(Store.objects.count(), 2)
        self.assertEqual(ServiceablePincode.objects.count(), 2)
        self.assertEqual(Product.objects.count(), 168)
        self.assertEqual(ProductImage.objects.count(), 169)
        self.assertEqual(ProductSpecification.objects.count(), 5)
        self.assertIn('rejected=0', out1.getvalue())

        # Preserved external IDs & relationships
        chitradurga = Store.objects.get(id=3)
        self.assertEqual(list(chitradurga.serviceable_pincodes.values_list('pincode', flat=True)), ['577501', '577502'])
        davangere = Store.objects.get(id=7)
        self.assertEqual(davangere.serviceable_pincodes.count(), 0)
        candle = Product.objects.get(slug='lavender-scented-tea-light-candles-pack-of-10')
        self.assertEqual(candle.category_id, 56)
        self.assertEqual(candle.images.count(), 2)
        self.assertEqual(candle.specifications.count(), 5)
        self.assertEqual(Product.objects.filter(external_id__isnull=True).count(), 2)

        # Repeated run creates 0 and updates 0
        out2 = StringIO()
        call_command('import_catalog', stdout=out2)
        output2 = out2.getvalue()
        self.assertIn('Products       discovered=168 created=0 updated=0 skipped=168 rejected=0', output2)
        self.assertIn('Categories     discovered=36 created=0 updated=0 skipped=36 rejected=0', output2)
        self.assertEqual(Product.objects.count(), 168)

        # Sequence reset allows creating new Category/Store without PK collision
        extra_cat = Category.objects.create(name='Future Extra Category', slug='future-extra-category')
        self.assertGreater(extra_cat.id, 56)

    def test_duplicate_invalid_records_and_existing_record_preservation(self) -> None:
        custom_cat = Category.objects.create(id=777, name='Existing Manual Cat', slug='existing-manual-cat')
        existing_store = Store.objects.create(
            id=3,
            name='CHITRADURGA',
            slug='chitradurga',
            city='Chitradurga Town',
            address='Existing Store Address',
        )
        custom_product = Product.objects.create(
            name='Existing Custom Product',
            slug='existing-custom-product',
            category=custom_cat,
            price=Decimal('199.00'),
        )

        report = import_catalog_data(
            categories=[
                {'id': 12, 'name': 'Balloons Metallic', 'imagePath': None, 'originalImageUrl': None},
                {'id': 12, 'name': 'Balloons Metallic', 'imagePath': None, 'originalImageUrl': None},  # dup in batch
            ],
            stores=[
                {'id': 3, 'name': 'CHITRADURGA', 'pincodes': ['577501', 'badpin']},
            ],
            products=[
                {
                    'id': 20,
                    'slug': 'valid-balloon',
                    'sku': '  ',  # blank normalized to None
                    'name': 'Valid Balloon',
                    'categoryId': 12,
                    'price': 29,
                    'originalPrice': 49,
                    'inStock': True,
                    'stock': None,
                    'images': [{'localPath': '/assets/images/products/6a8895c529076.jpeg', 'alt': 'Balloon'}],
                },
                {
                    'id': 20,
                    'slug': 'valid-balloon',
                    'name': 'Duplicate Balloon',
                    'categoryId': 12,
                    'price': 29,
                    'images': [],
                },
                {
                    'id': 21,
                    'slug': 'missing-cat-product',
                    'name': 'Orphan Product',
                    'categoryId': 99999,
                    'price': 50,
                    'images': [],
                },
                {
                    'id': 22,
                    'slug': 'negative-price-product',
                    'name': 'Bad Price',
                    'categoryId': 12,
                    'price': -10,
                    'images': [],
                },
            ],
        )

        self.assertEqual(report.categories.created, 1)
        self.assertEqual(report.categories.rejected, 1)
        self.assertEqual(report.stores.updated + report.stores.skipped, 1)
        self.assertEqual(report.pincodes.created, 1)
        self.assertEqual(report.pincodes.rejected, 1)
        self.assertEqual(report.products.created, 1)
        self.assertEqual(report.products.rejected, 3)

        # Existing manual records and enriched operator store fields stay intact
        existing_store.refresh_from_db()
        self.assertEqual(existing_store.city, 'Chitradurga Town')
        self.assertEqual(existing_store.address, 'Existing Store Address')
        self.assertTrue(Product.objects.filter(id=custom_product.id).exists())
        valid_prod = Product.objects.get(slug='valid-balloon')
        self.assertIsNone(valid_prod.sku)


class ProductGalleryScenariosTests(TestCase):
    """Automated tests for the 6 specific product image gallery scenarios."""

    def setUp(self) -> None:
        self.client = APIClient()
        self.category = Category.objects.create(name='Party Supplies', slug='party-supplies')

    def test_scenario_1_product_with_one_uploaded_image(self) -> None:
        """1. Product with one uploaded image produces exactly one gallery image."""
        product = Product.objects.create(
            name='Single Image Balloon',
            slug='single-image-balloon',
            category=self.category,
            price=Decimal('199.00'),
        )
        ProductImage.objects.create(
            product=product,
            image_url='/assets/images/products/single.jpg',
            alt_text='Single Image Balloon',
            display_order=0,
            is_primary=True,
        )

        resp = self.client.get(f'/api/products/{product.slug}/')
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertIsNotNone(data['primary_image'])
        self.assertEqual(data['primary_image']['image_url'], '/assets/images/products/single.jpg')
        self.assertEqual(len(data['images']), 1)
        self.assertEqual(data['images'][0]['image_url'], '/assets/images/products/single.jpg')
        self.assertTrue(data['images'][0]['is_primary'])

    def test_scenario_2_product_with_three_different_uploaded_images(self) -> None:
        """2. Product with three different uploaded images displays all valid images in order."""
        product = Product.objects.create(
            name='Three Images Banner',
            slug='three-images-banner',
            category=self.category,
            price=Decimal('299.00'),
        )
        ProductImage.objects.create(
            product=product,
            image_url='/assets/images/products/banner_1.jpg',
            alt_text='Banner Front',
            display_order=0,
            is_primary=True,
        )
        ProductImage.objects.create(
            product=product,
            image_url='/assets/images/products/banner_2.jpg',
            alt_text='Banner Side',
            display_order=1,
            is_primary=False,
        )
        ProductImage.objects.create(
            product=product,
            image_url='/assets/images/products/banner_3.jpg',
            alt_text='Banner Detail',
            display_order=2,
            is_primary=False,
        )

        resp = self.client.get(f'/api/products/{product.slug}/')
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertEqual(len(data['images']), 3)
        self.assertEqual(
            [img['image_url'] for img in data['images']],
            [
                '/assets/images/products/banner_1.jpg',
                '/assets/images/products/banner_2.jpg',
                '/assets/images/products/banner_3.jpg',
            ],
        )
        self.assertTrue(data['images'][0]['is_primary'])
        self.assertFalse(data['images'][1]['is_primary'])
        self.assertFalse(data['images'][2]['is_primary'])

    def test_scenario_3_product_with_duplicate_image_urls(self) -> None:
        """3. Product with duplicate image URLs does not render duplicates repeatedly."""
        product = Product.objects.create(
            name='Duplicate Image Cake Stand',
            slug='duplicate-image-cake-stand',
            category=self.category,
            price=Decimal('499.00'),
        )
        # Primary image
        ProductImage.objects.create(
            product=product,
            image_url='/assets/images/products/cake_stand.jpg',
            alt_text='Cake Stand Primary',
            display_order=0,
            is_primary=True,
        )
        # Multiple secondary records referencing identical URL
        ProductImage.objects.create(
            product=product,
            image_url='/assets/images/products/cake_stand.jpg',
            alt_text='Cake Stand Dupe 1',
            display_order=1,
            is_primary=False,
        )
        ProductImage.objects.create(
            product=product,
            image_url='/assets/images/products/cake_stand.jpg',
            alt_text='Cake Stand Dupe 2',
            display_order=2,
            is_primary=False,
        )

        resp = self.client.get(f'/api/products/{product.slug}/')
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        # Deduplicated to exactly 1 image
        self.assertEqual(len(data['images']), 1)
        self.assertEqual(data['images'][0]['image_url'], '/assets/images/products/cake_stand.jpg')

    def test_scenario_4_product_with_null_or_empty_image_entries(self) -> None:
        """4. Product with null or empty image entries excludes invalid entries."""
        product = Product.objects.create(
            name='Partially Empty Images',
            slug='partially-empty-images',
            category=self.category,
            price=Decimal('150.00'),
        )
        ProductImage.objects.create(
            product=product,
            image_url='/assets/images/products/valid_one.jpg',
            alt_text='Valid Image',
            display_order=0,
            is_primary=True,
        )
        ProductImage.objects.create(
            product=product,
            image_url='',
            alt_text='Empty URL Image',
            display_order=1,
            is_primary=False,
        )
        ProductImage.objects.create(
            product=product,
            image_url='   ',
            alt_text='Whitespace URL Image',
            display_order=2,
            is_primary=False,
        )

        resp = self.client.get(f'/api/products/{product.slug}/')
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        # Only the valid image is returned; empty/whitespace entries are excluded
        self.assertEqual(len(data['images']), 1)
        self.assertEqual(data['images'][0]['image_url'], '/assets/images/products/valid_one.jpg')

        # Product with ONLY empty images returns empty list and None primary_image
        empty_prod = Product.objects.create(
            name='All Empty Images',
            slug='all-empty-images',
            category=self.category,
            price=Decimal('150.00'),
        )
        ProductImage.objects.create(
            product=empty_prod,
            image_url='',
            alt_text='Empty',
            display_order=0,
            is_primary=True,
        )
        resp_empty = self.client.get(f'/api/products/{empty_prod.slug}/')
        self.assertEqual(resp_empty.status_code, 200)
        data_empty = resp_empty.json()
        self.assertIsNone(data_empty['primary_image'])
        self.assertEqual(data_empty['images'], [])

    def test_scenario_5_product_with_no_uploaded_images(self) -> None:
        """5. Product with no uploaded images returns empty images list and None primary."""
        product = Product.objects.create(
            name='No Images Gift Box',
            slug='no-images-gift-box',
            category=self.category,
            price=Decimal('350.00'),
        )

        resp = self.client.get(f'/api/products/{product.slug}/')
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertIsNone(data['primary_image'])
        self.assertEqual(data['images'], [])

    def test_scenario_6_product_whose_primary_image_appears_in_additional_images(self) -> None:
        """6. Product whose primary image also appears in additional image list is not duplicated."""
        product = Product.objects.create(
            name='Primary Repeated in Additional',
            slug='primary-repeated-in-additional',
            category=self.category,
            price=Decimal('550.00'),
        )
        # Primary image A
        ProductImage.objects.create(
            product=product,
            image_url='/assets/images/products/image_a.jpg',
            alt_text='Image A Primary',
            display_order=0,
            is_primary=True,
        )
        # Secondary image repeating URL A
        ProductImage.objects.create(
            product=product,
            image_url='/assets/images/products/image_a.jpg',
            alt_text='Image A Repeat',
            display_order=1,
            is_primary=False,
        )
        # Distinct secondary image B
        ProductImage.objects.create(
            product=product,
            image_url='/assets/images/products/image_b.jpg',
            alt_text='Image B',
            display_order=2,
            is_primary=False,
        )

        resp = self.client.get(f'/api/products/{product.slug}/')
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        # Primary image A is first, B is second, and A is NOT duplicated
        self.assertEqual(len(data['images']), 2)
        self.assertEqual(data['images'][0]['image_url'], '/assets/images/products/image_a.jpg')
        self.assertEqual(data['images'][1]['image_url'], '/assets/images/products/image_b.jpg')
        self.assertTrue(data['images'][0]['is_primary'])

    def test_scenario_7_windows_paths_and_hex_stem_duplicates_filtered(self) -> None:
        """7. Windows file paths and repeated hex stem uploads are safely filtered and deduplicated."""
        product = Product.objects.create(
            name='Candle Gold 8',
            slug='number-candle-wax-8',
            category=self.category,
            price=Decimal('150.00'),
        )
        # Valid asset
        ProductImage.objects.create(
            product=product,
            image_url='/assets/images/products/number-candle-wax-8_ef67a16d.png',
            alt_text='Candle 8',
            display_order=0,
            is_primary=True,
        )
        # Duplicate upload of same asset with different random hex hash
        ProductImage.objects.create(
            product=product,
            image_url='/assets/images/products/number-candle-wax-8_4438f669.png',
            alt_text='Candle 8 Duplicate',
            display_order=1,
            is_primary=False,
        )
        # Windows local file path from malformed CSV import
        ProductImage.objects.create(
            product=product,
            image_url=r'C:\Users\User\Desktop\CHOCOCANDY\UPLODED\No candles-Sku ready',
            alt_text='Candle 8 Windows Path',
            display_order=2,
            is_primary=False,
        )

        resp = self.client.get(f'/api/products/{product.slug}/')
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        # Only the first valid asset is returned; duplicate stem and windows path are filtered out
        self.assertEqual(len(data['images']), 1)
        self.assertEqual(data['images'][0]['image_url'], '/assets/images/products/number-candle-wax-8_ef67a16d.png')
        self.assertIsNotNone(data['primary_image'])
        self.assertEqual(data['primary_image']['image_url'], '/assets/images/products/number-candle-wax-8_ef67a16d.png')


