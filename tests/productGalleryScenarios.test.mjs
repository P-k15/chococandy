import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { after, before, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  flushAsyncTicks,
  installTestDomEnvironment,
} from './helpers/domShim.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const require = createRequire(path.join(projectRoot, 'package.json'));
const { createServer } = require('vite');

describe('CHOCOCANDY Product Image Gallery — 6 Required Scenarios', () => {
  let viteServer;
  let env;
  let React;
  let createRoot;
  let catalogApiModule;
  let zoomableGalleryModule;

  before(async () => {
    env = installTestDomEnvironment();
    viteServer = await createServer({
      root: projectRoot,
      server: { middlewareMode: true, hmr: false },
      ssr: {
        resolve: { conditions: ['import', 'module', 'default'], externalConditions: ['import', 'node'] },
      },
      appType: 'custom',
      logLevel: 'silent',
    });

    React = require('react');
    ({ createRoot } = require('react-dom/client'));
    catalogApiModule = await viteServer.ssrLoadModule('/src/services/api/catalog.ts');
    zoomableGalleryModule = await viteServer.ssrLoadModule('/src/components/product/ZoomableGallery.tsx');
  });

  after(async () => {
    if (viteServer) {
      await viteServer.close();
    }
  });

  beforeEach(() => {
    while (env.document.body.firstChild) {
      env.document.body.removeChild(env.document.body.firstChild);
    }
  });

  describe('Part A: mapApiProduct Data Sanitization and Deduplication', () => {
    it('Scenario 1: Product with one uploaded image maps to exactly one gallery image', () => {
      const apiProduct = {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Single Image Balloon',
        slug: 'single-image-balloon',
        price: '199.00',
        primary_image: {
          id: 'img-1',
          image_url: '/assets/images/products/single.jpg',
          resolved_image_url: '/assets/images/products/single.jpg',
          alt_text: 'Single Image Balloon',
        },
        images: [
          {
            id: 'img-1',
            image_url: '/assets/images/products/single.jpg',
            resolved_image_url: '/assets/images/products/single.jpg',
            alt_text: 'Single Image Balloon',
          },
        ],
      };

      const product = catalogApiModule.mapApiProduct(apiProduct);
      assert.equal(product.images.length, 1);
      assert.equal(product.images[0].localPath, '/assets/images/products/single.jpg');
    });

    it('Scenario 2: Product with three different uploaded images maps all 3 in order', () => {
      const apiProduct = {
        id: '22222222-2222-4222-8222-222222222222',
        name: 'Three Images Banner',
        slug: 'three-images-banner',
        price: '299.00',
        primary_image: {
          id: 'img-1',
          image_url: '/assets/images/products/banner_1.jpg',
          resolved_image_url: '/assets/images/products/banner_1.jpg',
          alt_text: 'Banner 1',
        },
        images: [
          {
            id: 'img-1',
            image_url: '/assets/images/products/banner_1.jpg',
            resolved_image_url: '/assets/images/products/banner_1.jpg',
            alt_text: 'Banner 1',
          },
          {
            id: 'img-2',
            image_url: '/assets/images/products/banner_2.jpg',
            resolved_image_url: '/assets/images/products/banner_2.jpg',
            alt_text: 'Banner 2',
          },
          {
            id: 'img-3',
            image_url: '/assets/images/products/banner_3.jpg',
            resolved_image_url: '/assets/images/products/banner_3.jpg',
            alt_text: 'Banner 3',
          },
        ],
      };

      const product = catalogApiModule.mapApiProduct(apiProduct);
      assert.equal(product.images.length, 3);
      assert.equal(product.images[0].localPath, '/assets/images/products/banner_1.jpg');
      assert.equal(product.images[1].localPath, '/assets/images/products/banner_2.jpg');
      assert.equal(product.images[2].localPath, '/assets/images/products/banner_3.jpg');
    });

    it('Scenario 3: Product with duplicate image URLs produces only unique images', () => {
      const apiProduct = {
        id: '33333333-3333-4333-8333-333333333333',
        name: 'Dupe Image Stand',
        slug: 'dupe-image-stand',
        price: '499.00',
        primary_image: {
          id: 'img-primary',
          image_url: '/assets/images/products/cake_stand.jpg',
          resolved_image_url: '/assets/images/products/cake_stand.jpg',
          alt_text: 'Cake Stand',
        },
        images: [
          {
            id: 'img-copy-1',
            image_url: '/assets/images/products/cake_stand.jpg',
            resolved_image_url: '/assets/images/products/cake_stand.jpg',
            alt_text: 'Cake Stand Copy 1',
          },
          {
            id: 'img-copy-2',
            image_url: '/assets/images/products/cake_stand.jpg',
            resolved_image_url: '/assets/images/products/cake_stand.jpg',
            alt_text: 'Cake Stand Copy 2',
          },
          {
            id: 'img-copy-3',
            image_url: '/assets/images/products/cake_stand.jpg',
            resolved_image_url: '/assets/images/products/cake_stand.jpg',
            alt_text: 'Cake Stand Copy 3',
          },
        ],
      };

      const product = catalogApiModule.mapApiProduct(apiProduct);
      assert.equal(product.images.length, 1);
      assert.equal(product.images[0].localPath, '/assets/images/products/cake_stand.jpg');
    });

    it('Scenario 4: Product with null or empty image entries excludes invalid entries', () => {
      const apiProduct = {
        id: '44444444-4444-4444-8444-444444444444',
        name: 'Empty Image Test',
        slug: 'empty-image-test',
        price: '150.00',
        primary_image: null,
        images: [
          {
            id: 'valid-img',
            image_url: '/assets/images/products/valid.jpg',
            resolved_image_url: '/assets/images/products/valid.jpg',
            alt_text: 'Valid',
          },
          {
            id: 'empty-url',
            image_url: '',
            resolved_image_url: null,
            alt_text: 'Empty',
          },
          {
            id: 'whitespace-url',
            image_url: '   ',
            resolved_image_url: '',
            alt_text: 'Whitespace',
          },
        ],
      };

      const product = catalogApiModule.mapApiProduct(apiProduct);
      assert.equal(product.images.length, 1);
      assert.equal(product.images[0].localPath, '/assets/images/products/valid.jpg');
    });

    it('Scenario 5: Product with no uploaded images returns empty images array', () => {
      const apiProduct = {
        id: '55555555-5555-4555-8555-555555555555',
        name: 'No Image Product',
        slug: 'no-image-product',
        price: '350.00',
        primary_image: null,
        images: [],
      };

      const product = catalogApiModule.mapApiProduct(apiProduct);
      assert.equal(product.images.length, 0);
    });

    it('Scenario 6: Product whose primary image also appears in additional image list does not duplicate it', () => {
      const apiProduct = {
        id: '66666666-6666-4666-8666-666666666666',
        name: 'Primary in Additional',
        slug: 'primary-in-additional',
        price: '550.00',
        primary_image: {
          id: 'img-a',
          image_url: '/assets/images/products/image_a.jpg',
          resolved_image_url: '/assets/images/products/image_a.jpg',
          alt_text: 'Image A Primary',
        },
        images: [
          {
            id: 'img-b',
            image_url: '/assets/images/products/image_b.jpg',
            resolved_image_url: '/assets/images/products/image_b.jpg',
            alt_text: 'Image B',
          },
          {
            id: 'img-a-repeat',
            image_url: '/assets/images/products/image_a.jpg',
            resolved_image_url: '/assets/images/products/image_a.jpg',
            alt_text: 'Image A Repeat',
          },
        ],
      };

      const product = catalogApiModule.mapApiProduct(apiProduct);
      assert.equal(product.images.length, 2);
      assert.equal(product.images[0].localPath, '/assets/images/products/image_a.jpg');
      assert.equal(product.images[1].localPath, '/assets/images/products/image_b.jpg');
    });

    it('Scenario 7: Windows paths and duplicate stem uploads are filtered and collapsed to 1', () => {
      const apiProduct = {
        id: '77777777-7777-4777-8777-777777777777',
        name: 'Candle 8',
        slug: 'number-candle-wax-8',
        price: '150.00',
        primary_image: {
          id: 'img-1',
          image_url: '/assets/images/products/number-candle-wax-8_ef67a16d.png',
          resolved_image_url: '/assets/images/products/number-candle-wax-8_ef67a16d.png',
          alt_text: 'Candle 8',
        },
        images: [
          {
            id: 'img-1',
            image_url: '/assets/images/products/number-candle-wax-8_ef67a16d.png',
            resolved_image_url: '/assets/images/products/number-candle-wax-8_ef67a16d.png',
            alt_text: 'Candle 8',
          },
          {
            id: 'img-2',
            image_url: '/assets/images/products/number-candle-wax-8_4438f669.png',
            resolved_image_url: '/assets/images/products/number-candle-wax-8_4438f669.png',
            alt_text: 'Candle 8 Duplicate Stem',
          },
          {
            id: 'img-3',
            image_url: 'C:\\Users\\User\\Desktop\\CHOCOCANDY\\UPLODED\\No candles-Sku ready',
            resolved_image_url: null,
            alt_text: 'Windows Path',
          },
        ],
      };

      const product = catalogApiModule.mapApiProduct(apiProduct);
      assert.equal(product.images.length, 1, 'Should filter out windows path and duplicate stem');
      assert.equal(product.images[0].localPath, '/assets/images/products/number-candle-wax-8_ef67a16d.png');
    });
  });

  describe('Part B: ZoomableGallery UI Rendering', () => {
    it('Scenario 1: Single image renders on main stage without redundant thumbnail buttons', async () => {
      const images = [
        {
          id: 'single-img-1',
          filename: 'single.jpg',
          originalUrl: 'https://chococandy.in/media/products/single.jpg',
          localPath: '/assets/images/products/single.jpg',
          alt: 'Single Image Balloon',
        },
      ];

      const container = env.document.createElement('div');
      env.document.body.appendChild(container);
      const root = createRoot(container);
      await React.act(async () => {
        root.render(
          React.createElement(zoomableGalleryModule.ZoomableGallery, {
            images,
            productName: 'Single Image Balloon',
          })
        );
        await flushAsyncTicks(30);
      });

      const mainStage = container.querySelector('.zoom-gallery-stage');
      assert.ok(mainStage, 'Main gallery stage must be rendered');

      const thumbsContainer = container.querySelector('.zoom-gallery-thumbs');
      assert.equal(thumbsContainer, null, 'No thumbnail bar should render when only 1 image exists');
    });

    it('Scenario 2: Three different images render main stage and 3 thumbnail buttons', async () => {
      const images = [
        {
          id: 'img-1',
          filename: 'banner_1.jpg',
          originalUrl: '/media/banner_1.jpg',
          localPath: '/assets/images/products/banner_1.jpg',
          alt: 'Banner 1',
        },
        {
          id: 'img-2',
          filename: 'banner_2.jpg',
          originalUrl: '/media/banner_2.jpg',
          localPath: '/assets/images/products/banner_2.jpg',
          alt: 'Banner 2',
        },
        {
          id: 'img-3',
          filename: 'banner_3.jpg',
          originalUrl: '/media/banner_3.jpg',
          localPath: '/assets/images/products/banner_3.jpg',
          alt: 'Banner 3',
        },
      ];

      const container = env.document.createElement('div');
      env.document.body.appendChild(container);
      const root = createRoot(container);
      await React.act(async () => {
        root.render(
          React.createElement(zoomableGalleryModule.ZoomableGallery, {
            images,
            productName: 'Three Images Banner',
          })
        );
        await flushAsyncTicks(30);
      });

      const thumbsContainer = container.querySelector('.zoom-gallery-thumbs');
      assert.ok(thumbsContainer, 'Thumbnail bar must be rendered for multi-image products');

      const thumbButtons = container.querySelectorAll('.zoom-gallery-thumb-btn');
      assert.equal(thumbButtons.length, 3, 'Must render exactly 3 thumbnail buttons');
    });

    it('Scenario 3: Duplicate images in images prop are defensively deduplicated', async () => {
      const images = [
        {
          id: 'img-1',
          filename: 'dupe.jpg',
          originalUrl: '/media/dupe.jpg',
          localPath: '/assets/images/products/dupe.jpg',
          alt: 'Dupe 1',
        },
        {
          id: 'img-2',
          filename: 'dupe.jpg',
          originalUrl: '/media/dupe.jpg',
          localPath: '/assets/images/products/dupe.jpg',
          alt: 'Dupe 2',
        },
      ];

      const container = env.document.createElement('div');
      env.document.body.appendChild(container);
      const root = createRoot(container);
      await React.act(async () => {
        root.render(
          React.createElement(zoomableGalleryModule.ZoomableGallery, {
            images,
            productName: 'Dupe Product',
          })
        );
        await flushAsyncTicks(30);
      });

      // Deduplicated to 1 image -> thumbnail bar hidden
      const thumbsContainer = container.querySelector('.zoom-gallery-thumbs');
      assert.equal(thumbsContainer, null, 'Duplicate images deduplicated to 1 -> no redundant thumbnail bar');
    });

    it('Scenario 4: Null or empty images in prop are excluded', async () => {
      const images = [
        {
          id: 'img-1',
          filename: 'valid.jpg',
          originalUrl: '/media/valid.jpg',
          localPath: '/assets/images/products/valid.jpg',
          alt: 'Valid',
        },
        {
          id: 'img-blank',
          filename: '',
          originalUrl: '',
          localPath: null,
          alt: 'Blank',
        },
      ];

      const container = env.document.createElement('div');
      env.document.body.appendChild(container);
      const root = createRoot(container);
      await React.act(async () => {
        root.render(
          React.createElement(zoomableGalleryModule.ZoomableGallery, {
            images,
            productName: 'Blank Filter Product',
          })
        );
        await flushAsyncTicks(30);
      });

      const thumbsContainer = container.querySelector('.zoom-gallery-thumbs');
      assert.equal(thumbsContainer, null, 'Blank entry excluded -> 1 valid image -> no thumbnail bar');
    });

    it('Scenario 5: No images renders exactly one fallback placeholder and zero thumbnails', async () => {
      const container = env.document.createElement('div');
      env.document.body.appendChild(container);
      const root = createRoot(container);
      await React.act(async () => {
        root.render(
          React.createElement(zoomableGalleryModule.ZoomableGallery, {
            images: [],
            productName: 'Empty Product',
          })
        );
        await flushAsyncTicks(30);
      });

      const fallbackLabel = container.querySelector('.asset-unavailable-label');
      assert.ok(fallbackLabel, 'Must render fallback label');
      assert.equal(fallbackLabel.textContent, 'No product images available');

      const thumbsContainer = container.querySelector('.zoom-gallery-thumbs');
      assert.equal(thumbsContainer, null, 'Must NOT render thumbnail container when no images exist');
    });

    it('Scenario 6: Primary image repeated in images list produces 2 unique thumbnails', async () => {
      const images = [
        {
          id: 'img-a',
          filename: 'a.jpg',
          originalUrl: '/media/a.jpg',
          localPath: '/assets/images/products/a.jpg',
          alt: 'A',
        },
        {
          id: 'img-a-repeat',
          filename: 'a.jpg',
          originalUrl: '/media/a.jpg',
          localPath: '/assets/images/products/a.jpg',
          alt: 'A Repeat',
        },
        {
          id: 'img-b',
          filename: 'b.jpg',
          originalUrl: '/media/b.jpg',
          localPath: '/assets/images/products/b.jpg',
          alt: 'B',
        },
      ];

      const container = env.document.createElement('div');
      env.document.body.appendChild(container);
      const root = createRoot(container);
      await React.act(async () => {
        root.render(
          React.createElement(zoomableGalleryModule.ZoomableGallery, {
            images,
            productName: 'Primary Repeated Product',
          })
        );
        await flushAsyncTicks(30);
      });

      const thumbButtons = container.querySelectorAll('.zoom-gallery-thumb-btn');
      assert.equal(thumbButtons.length, 2, 'Must render exactly 2 thumbnails (A and B), no duplicate of A');
    });

    it('Scenario 7: Windows paths and duplicate stems in ZoomableGallery are filtered down to single image with no thumbnails', async () => {
      const images = [
        {
          id: 'img-1',
          filename: 'number-candle-wax-8_ef67a16d.png',
          originalUrl: '/media/products/number-candle-wax-8_ef67a16d.png',
          localPath: '/assets/images/products/number-candle-wax-8_ef67a16d.png',
          alt: 'Candle 8',
        },
        {
          id: 'img-2',
          filename: 'number-candle-wax-8_4438f669.png',
          originalUrl: '/media/products/number-candle-wax-8_4438f669.png',
          localPath: '/assets/images/products/number-candle-wax-8_4438f669.png',
          alt: 'Candle 8 Duplicate Stem',
        },
        {
          id: 'img-3',
          filename: 'No candles-Sku ready',
          originalUrl: 'C:\\Users\\User\\Desktop\\CHOCOCANDY\\UPLODED\\No candles-Sku ready',
          localPath: null,
          alt: 'Windows Path',
        },
      ];

      const container = env.document.createElement('div');
      env.document.body.appendChild(container);
      const root = createRoot(container);
      await React.act(async () => {
        root.render(
          React.createElement(zoomableGalleryModule.ZoomableGallery, {
            images,
            productName: 'Candle 8',
          })
        );
        await flushAsyncTicks(30);
      });

      const thumbsContainer = container.querySelector('.zoom-gallery-thumbs');
      assert.equal(thumbsContainer, null, 'Must NOT render thumbnails when only 1 distinct valid image remains');

      const mainImg = container.querySelector('.zoom-gallery-main-img');
      assert.ok(mainImg, 'Must render the single valid image on stage');
      assert.equal(mainImg.getAttribute('src'), '/assets/images/products/number-candle-wax-8_ef67a16d.png');
    });
  });
});
