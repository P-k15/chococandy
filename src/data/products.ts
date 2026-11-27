import type { Product } from '@/types';

/**
 * All 168 products observed in https://decornxt.com/customer/products.php,
 * cross-referenced with featured status from https://decornxt.com/customer/index.php
 * and full product detail fields for slug 'lavender-scented-tea-light-candles-pack-of-10'
 * from https://decornxt.com/customer/product_detail.php.
 *
 * Unobserved fields (exact stock count on in-stock cards, SKU, descriptions,
 * deliveryEstimate, numeric ID on 2 Out-of-Stock cards) remain explicitly null.
 */
export const PRODUCTS: readonly Product[] = [
  {
    "id": 20,
    "slug": "royal-blue-celebration-balloons-pack-of-20",
    "sku": null,
    "name": "Royal Blue Celebration Balloons (Pack of 20)",
    "categoryId": 16,
    "categoryName": "Balloons Normal",
    "price": 29,
    "originalPrice": 49,
    "discountPercent": 41,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "royal-blue-celebration-balloons-pack-of-20-img-1",
        "filename": "6a8895c529076.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8895c529076.jpeg",
        "localPath": "/assets/images/products/6a8895c529076.jpeg",
        "alt": "Royal Blue Celebration Balloons (Pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 126,
    "slug": "gold-metallic-number-4-birthday-candle",
    "sku": null,
    "name": "Gold Metallic Number 4 Birthday Candle",
    "categoryId": 13,
    "categoryName": "Number Candles",
    "price": 25,
    "originalPrice": 49,
    "discountPercent": 49,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "gold-metallic-number-4-birthday-candle-img-1",
        "filename": "6a8c3658dc56d.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c3658dc56d.jpg",
        "localPath": "/assets/images/products/6a8c3658dc56d.jpg",
        "alt": "Gold Metallic Number 4 Birthday Candle"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 150,
    "slug": "royal-gold-crown-foil-balloon-22-inch-large-party-wall-decoration-balloon",
    "sku": null,
    "name": "Royal Gold Crown Foil Balloon (22 Inch) – Large Party & Wall Decoration Balloon",
    "categoryId": 50,
    "categoryName": "Foil Balloon",
    "price": 49,
    "originalPrice": 89,
    "discountPercent": 45,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "royal-gold-crown-foil-balloon-22-inch-large-party-wall-decoration-balloon-img-1",
        "filename": "6ab1735b11120.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ab1735b11120.jpeg",
        "localPath": "/assets/images/products/6ab1735b11120.jpeg",
        "alt": "Royal Gold Crown Foil Balloon (22 Inch) – Large Party & Wall Decoration Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 14,
    "slug": "happy-birthday16-inch-rose-gold-foil-balloon-banner-set",
    "sku": null,
    "name": "HAPPY BIRTHDAY16-Inch Rose Gold Foil Balloon Banner Set",
    "categoryId": 17,
    "categoryName": "Birthday Banners",
    "price": 99,
    "originalPrice": 199,
    "discountPercent": 50,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "happy-birthday16-inch-rose-gold-foil-balloon-banner-set-img-1",
        "filename": "6a88822543afd.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88822543afd.jpeg",
        "localPath": "/assets/images/products/6a88822543afd.jpeg",
        "alt": "HAPPY BIRTHDAY16-Inch Rose Gold Foil Balloon Banner Set"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 74,
    "slug": "16-inch-premium-shiny-gold-alphabet-z-foil-balloon",
    "sku": null,
    "name": "16-Inch Premium Shiny Gold Alphabet \"Z\" Foil Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-shiny-gold-alphabet-z-foil-balloon-img-1",
        "filename": "6a80aac2e079f.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a80aac2e079f.jpeg",
        "localPath": "/assets/images/products/6a80aac2e079f.jpeg",
        "alt": "16-Inch Premium Shiny Gold Alphabet \"Z\" Foil Balloon"
      }
    ],
    "ratingAverage": 5,
    "reviewCount": 1,
    "isFeatured": false
  },
  {
    "id": 127,
    "slug": "metallic-gold-3d-number-3-candle",
    "sku": null,
    "name": "Metallic Gold 3D Number 3 candle",
    "categoryId": 13,
    "categoryName": "Number Candles",
    "price": 25,
    "originalPrice": 49,
    "discountPercent": 49,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "metallic-gold-3d-number-3-candle-img-1",
        "filename": "6a8c373d4eca2.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c373d4eca2.jpg",
        "localPath": "/assets/images/products/6a8c373d4eca2.jpg",
        "alt": "Metallic Gold 3D Number 3 candle"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 59,
    "slug": "16-inch-premium-gold-foil-alphabet-letter-k-balloon",
    "sku": null,
    "name": "16-Inch Premium Gold Foil Alphabet Letter \"K\" Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-gold-foil-alphabet-letter-k-balloon-img-1",
        "filename": "6a888ca394c61.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888ca394c61.jpeg",
        "localPath": "/assets/images/products/6a888ca394c61.jpeg",
        "alt": "16-Inch Premium Gold Foil Alphabet Letter \"K\" Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 29,
    "slug": "sky-blue-celebration-balloons-pack-of-20",
    "sku": null,
    "name": "Sky Blue Celebration Balloons (Pack of 20)",
    "categoryId": 16,
    "categoryName": "Balloons Normal",
    "price": 29,
    "originalPrice": 49,
    "discountPercent": 41,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "sky-blue-celebration-balloons-pack-of-20-img-1",
        "filename": "6a88931eef2ff.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88931eef2ff.jpeg",
        "localPath": "/assets/images/products/6a88931eef2ff.jpeg",
        "alt": "Sky Blue Celebration Balloons (Pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 107,
    "slug": "16-inch-cursive-love-foil-balloon-red-letter-script-banner",
    "sku": null,
    "name": "16-Inch Cursive 'Love' Foil Balloon – Red Letter Script Banner",
    "categoryId": 50,
    "categoryName": "Foil Balloon",
    "price": 99,
    "originalPrice": 199,
    "discountPercent": 50,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-cursive-love-foil-balloon-red-letter-script-banner-img-1",
        "filename": "6a8833f030229.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8833f030229.jpg",
        "localPath": "/assets/images/products/6a8833f030229.jpg",
        "alt": "16-Inch Cursive 'Love' Foil Balloon – Red Letter Script Banner"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 71,
    "slug": "16-inch-premium-shiny-gold-foil-alphabet-letter-w-balloon",
    "sku": null,
    "name": "16-Inch Premium Shiny Gold Foil Alphabet Letter \"W\" Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-shiny-gold-foil-alphabet-letter-w-balloon-img-1",
        "filename": "6a81fea69e446.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a81fea69e446.jpeg",
        "localPath": "/assets/images/products/6a81fea69e446.jpeg",
        "alt": "16-Inch Premium Shiny Gold Foil Alphabet Letter \"W\" Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 62,
    "slug": "16-inch-premium-gold-foil-alphabet-letter-n-balloon",
    "sku": null,
    "name": "16-Inch Premium Gold Foil Alphabet Letter \"N\" Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-gold-foil-alphabet-letter-n-balloon-img-1",
        "filename": "6a888bbd0c56f.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888bbd0c56f.jpeg",
        "localPath": "/assets/images/products/6a888bbd0c56f.jpeg",
        "alt": "16-Inch Premium Gold Foil Alphabet Letter \"N\" Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 38,
    "slug": "black-metallic-balloons-pack-of-20",
    "sku": null,
    "name": "Black Metallic Balloons (Pack of 20)",
    "categoryId": 12,
    "categoryName": "Balloons Metallic",
    "price": 39,
    "originalPrice": 79,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "black-metallic-balloons-pack-of-20-img-1",
        "filename": "6a889075c8f12.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a889075c8f12.jpeg",
        "localPath": "/assets/images/products/6a889075c8f12.jpeg",
        "alt": "Black Metallic Balloons (Pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 70,
    "slug": "16-inch-metallic-gold-letter-v-foil-balloon",
    "sku": null,
    "name": "16-Inch Metallic Gold Letter \"V\" Foil Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-metallic-gold-letter-v-foil-balloon-img-1",
        "filename": "6a81fee6eacfb.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a81fee6eacfb.jpeg",
        "localPath": "/assets/images/products/6a81fee6eacfb.jpeg",
        "alt": "16-Inch Metallic Gold Letter \"V\" Foil Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 172,
    "slug": "sweet-strawberry-scented-tea-light-candles-pack-of-10",
    "sku": null,
    "name": "Sweet Strawberry Scented Tea Light Candles (Pack of 10)",
    "categoryId": 56,
    "categoryName": "Deepa/Diya",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "sweet-strawberry-scented-tea-light-candles-pack-of-10-img-1",
        "filename": "6ae9ea7d6dab6.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae9ea7d6dab6.jpeg",
        "localPath": "/assets/images/products/6ae9ea7d6dab6.jpeg",
        "alt": "Sweet Strawberry Scented Tea Light Candles (Pack of 10)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": true
  },
  {
    "id": 72,
    "slug": "16-inch-premium-gold-foil-alphabet-letter-x-balloons",
    "sku": null,
    "name": "16-Inch Premium Gold Foil Alphabet Letter \"X\" Balloons",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-gold-foil-alphabet-letter-x-balloons-img-1",
        "filename": "6a81fe78285e6.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a81fe78285e6.jpeg",
        "localPath": "/assets/images/products/6a81fe78285e6.jpeg",
        "alt": "16-Inch Premium Gold Foil Alphabet Letter \"X\" Balloons"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 34,
    "slug": "purple-metallic-balloons-pack-of-20",
    "sku": null,
    "name": "Purple Metallic Balloons (Pack of 20)",
    "categoryId": 12,
    "categoryName": "Balloons Metallic",
    "price": 39,
    "originalPrice": 79,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "purple-metallic-balloons-pack-of-20-img-1",
        "filename": "6a88913658fab.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88913658fab.jpeg",
        "localPath": "/assets/images/products/6a88913658fab.jpeg",
        "alt": "Purple Metallic Balloons (Pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 25,
    "slug": "light-pink-premium-balloons-pack-of-20",
    "sku": null,
    "name": "Light Pink premium Balloons (Pack of 20)",
    "categoryId": 16,
    "categoryName": "Balloons Normal",
    "price": 29,
    "originalPrice": 49,
    "discountPercent": 41,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "light-pink-premium-balloons-pack-of-20-img-1",
        "filename": "6a8893f19ec66.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8893f19ec66.jpeg",
        "localPath": "/assets/images/products/6a8893f19ec66.jpeg",
        "alt": "Light Pink premium Balloons (Pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 154,
    "slug": "traditional-rangoli-pattern-red-plastic-border",
    "sku": null,
    "name": "Traditional Rangoli Pattern Red Plastic Border",
    "categoryId": 54,
    "categoryName": "Rangoli Stickers",
    "price": 29,
    "originalPrice": 59,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "traditional-rangoli-pattern-red-plastic-border-img-1",
        "filename": "6ae34594d5e4f.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae34594d5e4f.jpeg",
        "localPath": "/assets/images/products/6ae34594d5e4f.jpeg",
        "alt": "Traditional Rangoli Pattern Red Plastic Border"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 112,
    "slug": "silver-metallic-foil-tinsel-fringe-curtain-5ft-x-2-5ft",
    "sku": null,
    "name": "Silver Metallic Foil Tinsel Fringe Curtain (5ft x 2.5ft)",
    "categoryId": 31,
    "categoryName": "Decoration Backdrops/Screen",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "silver-metallic-foil-tinsel-fringe-curtain-5ft-x-2-5ft-img-1",
        "filename": "6a88ffda2274a.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88ffda2274a.jpeg",
        "localPath": "/assets/images/products/6a88ffda2274a.jpeg",
        "alt": "Silver Metallic Foil Tinsel Fringe Curtain (5ft x 2.5ft)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 106,
    "slug": "baby-girl-foil-balloon-bouquet-set",
    "sku": null,
    "name": "Baby Girl Foil Balloon Bouquet Set",
    "categoryId": 24,
    "categoryName": "Wel come baby / Its a boy/girl",
    "price": 99,
    "originalPrice": 199,
    "discountPercent": 50,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "baby-girl-foil-balloon-bouquet-set-img-1",
        "filename": "6a88207b93d87.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88207b93d87.jpg",
        "localPath": "/assets/images/products/6a88207b93d87.jpg",
        "alt": "Baby Girl Foil Balloon Bouquet Set"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 57,
    "slug": "16-inch-premium-gold-foil-alphabet-balloon-letter-i",
    "sku": null,
    "name": "16-Inch Premium Gold Foil Alphabet Balloon – Letter \"I\"",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-gold-foil-alphabet-balloon-letter-i-img-1",
        "filename": "6a888d3a44bf0.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888d3a44bf0.jpeg",
        "localPath": "/assets/images/products/6a888d3a44bf0.jpeg",
        "alt": "16-Inch Premium Gold Foil Alphabet Balloon – Letter \"I\""
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 132,
    "slug": "elegant-satin-red-bride-to-be-sash-with-heart-accents",
    "sku": null,
    "name": "Elegant Satin Red \"Bride To Be\" Sash with Heart Accents",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "elegant-satin-red-bride-to-be-sash-with-heart-accents-img-1",
        "filename": "6a8c3e238dd12.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c3e238dd12.jpg",
        "localPath": "/assets/images/products/6a8c3e238dd12.jpg",
        "alt": "Elegant Satin Red \"Bride To Be\" Sash with Heart Accents"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 15,
    "slug": "happy-birthday-silver-metallic-foil-letter-balloon-16-inch",
    "sku": null,
    "name": "HAPPY BIRTHDAY Silver Metallic Foil Letter Balloon 16-Inch",
    "categoryId": 17,
    "categoryName": "Birthday Banners",
    "price": 99,
    "originalPrice": 199,
    "discountPercent": 50,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "happy-birthday-silver-metallic-foil-letter-balloon-16-inch-img-1",
        "filename": "6a88956b4e831.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88956b4e831.jpeg",
        "localPath": "/assets/images/products/6a88956b4e831.jpeg",
        "alt": "HAPPY BIRTHDAY Silver Metallic Foil Letter Balloon 16-Inch"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 49,
    "slug": "premium-golden-foil-letter-a-balloon-16-inch",
    "sku": null,
    "name": "Premium Golden Foil Letter 'A' Balloon - 16-Inch",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "premium-golden-foil-letter-a-balloon-16-inch-img-1",
        "filename": "6a888bde95873.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888bde95873.jpeg",
        "localPath": "/assets/images/products/6a888bde95873.jpeg",
        "alt": "Premium Golden Foil Letter 'A' Balloon - 16-Inch"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 142,
    "slug": "16-inch-silver-metallic-happy-anniversary-foil-balloon-letter-set",
    "sku": null,
    "name": "16-Inch Silver Metallic \"HAPPY ANNIVERSARY\" Foil Balloon Letter Set",
    "categoryId": 18,
    "categoryName": "Anniversary Banners",
    "price": 139,
    "originalPrice": 229,
    "discountPercent": 39,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-silver-metallic-happy-anniversary-foil-balloon-letter-set-img-1",
        "filename": "6a8c96fd33609.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c96fd33609.jpeg",
        "localPath": "/assets/images/products/6a8c96fd33609.jpeg",
        "alt": "16-Inch Silver Metallic \"HAPPY ANNIVERSARY\" Foil Balloon Letter Set"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 169,
    "slug": "water-sensor-led-diya-pack-of-6-flameless-smokeless-diwali-decor",
    "sku": null,
    "name": "Water Sensor LED Diya (Pack of 6) – Flameless & Smokeless Diwali Decor",
    "categoryId": 56,
    "categoryName": "Deepa/Diya",
    "price": 119,
    "originalPrice": 199,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "water-sensor-led-diya-pack-of-6-flameless-smokeless-diwali-decor-img-1",
        "filename": "6ae9d4fb3cfd5.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae9d4fb3cfd5.jpeg",
        "localPath": "/assets/images/products/6ae9d4fb3cfd5.jpeg",
        "alt": "Water Sensor LED Diya (Pack of 6) – Flameless & Smokeless Diwali Decor"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": true
  },
  {
    "id": 83,
    "slug": "metallic-gold-3d-number-8-birthday-cake-topper-candle",
    "sku": null,
    "name": "Metallic Gold 3D Number 8 Birthday Cake Topper Candle",
    "categoryId": 13,
    "categoryName": "Number Candles",
    "price": 25,
    "originalPrice": 49,
    "discountPercent": 49,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "metallic-gold-3d-number-8-birthday-cake-topper-candle-img-1",
        "filename": "6a8c240f0c46b.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c240f0c46b.jpg",
        "localPath": "/assets/images/products/6a8c240f0c46b.jpg",
        "alt": "Metallic Gold 3D Number 8 Birthday Cake Topper Candle"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 146,
    "slug": "gold-glitter-groom-to-be-party-banner",
    "sku": null,
    "name": "Gold Glitter \"Groom to Be\" Party Banner",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 89,
    "originalPrice": 199,
    "discountPercent": 55,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "gold-glitter-groom-to-be-party-banner-img-1",
        "filename": "6a9ad15255b69.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a9ad15255b69.jpeg",
        "localPath": "/assets/images/products/6a9ad15255b69.jpeg",
        "alt": "Gold Glitter \"Groom to Be\" Party Banner"
      }
    ],
    "ratingAverage": 4,
    "reviewCount": 1,
    "isFeatured": false
  },
  {
    "id": 128,
    "slug": "metallic-gold-3d-number-2-cake-candle",
    "sku": null,
    "name": "Metallic Gold 3D Number 2 Cake Candle",
    "categoryId": 13,
    "categoryName": "Number Candles",
    "price": 25,
    "originalPrice": 49,
    "discountPercent": 49,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "metallic-gold-3d-number-2-cake-candle-img-1",
        "filename": "6a8c37ee5cef2.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c37ee5cef2.jpg",
        "localPath": "/assets/images/products/6a8c37ee5cef2.jpg",
        "alt": "Metallic Gold 3D Number 2 Cake Candle"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 42,
    "slug": "gold-number-4-foil-balloon-16-inch",
    "sku": null,
    "name": "Gold Number 4 Foil Balloon - 16-Inch",
    "categoryId": 29,
    "categoryName": "Number Foil balloon",
    "price": 19,
    "originalPrice": 29,
    "discountPercent": 34,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "gold-number-4-foil-balloon-16-inch-img-1",
        "filename": "6a888fb9449a3.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888fb9449a3.jpeg",
        "localPath": "/assets/images/products/6a888fb9449a3.jpeg",
        "alt": "Gold Number 4 Foil Balloon - 16-Inch"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 26,
    "slug": "dark-pink-celebration-balloons-pack-of-20",
    "sku": null,
    "name": "Dark Pink Celebration Balloons (Pack of 20)",
    "categoryId": 16,
    "categoryName": "Balloons Normal",
    "price": 29,
    "originalPrice": 49,
    "discountPercent": 41,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "dark-pink-celebration-balloons-pack-of-20-img-1",
        "filename": "6a8893d2d0df3.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8893d2d0df3.jpeg",
        "localPath": "/assets/images/products/6a8893d2d0df3.jpeg",
        "alt": "Dark Pink Celebration Balloons (Pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 133,
    "slug": "white-bride-to-be-satin-sash-with-black-script-diamond-accents",
    "sku": null,
    "name": "White \"Bride To Be\" Satin Sash with Black Script & Diamond Accents",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "white-bride-to-be-satin-sash-with-black-script-diamond-accents-img-1",
        "filename": "6a8c3e8559ee7.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c3e8559ee7.jpg",
        "localPath": "/assets/images/products/6a8c3e8559ee7.jpg",
        "alt": "White \"Bride To Be\" Satin Sash with Black Script & Diamond Accents"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 54,
    "slug": "16-inch-metallic-gold-letter-f-foil-balloon",
    "sku": null,
    "name": "16-Inch Metallic Gold Letter \"F\" Foil Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-metallic-gold-letter-f-foil-balloon-img-1",
        "filename": "6a888dd7ded0c.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888dd7ded0c.jpeg",
        "localPath": "/assets/images/products/6a888dd7ded0c.jpeg",
        "alt": "16-Inch Metallic Gold Letter \"F\" Foil Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 43,
    "slug": "golden-number-5-foil-balloon-16-inch",
    "sku": null,
    "name": "Golden Number 5 Foil Balloon - 16 Inch",
    "categoryId": 29,
    "categoryName": "Number Foil balloon",
    "price": 19,
    "originalPrice": 29,
    "discountPercent": 34,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "golden-number-5-foil-balloon-16-inch-img-1",
        "filename": "6a888f94aefed.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888f94aefed.jpeg",
        "localPath": "/assets/images/products/6a888f94aefed.jpeg",
        "alt": "Golden Number 5 Foil Balloon - 16 Inch"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 33,
    "slug": "dark-blue-metallic-balloons-pack-of-20",
    "sku": null,
    "name": "Dark Blue metallic Balloons (Pack of 20)",
    "categoryId": 12,
    "categoryName": "Balloons Metallic",
    "price": 39,
    "originalPrice": 79,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "dark-blue-metallic-balloons-pack-of-20-img-1",
        "filename": "6a8891a5a6e44.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8891a5a6e44.jpeg",
        "localPath": "/assets/images/products/6a8891a5a6e44.jpeg",
        "alt": "Dark Blue metallic Balloons (Pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 22,
    "slug": "black-celebration-balloons-pack-of-20",
    "sku": null,
    "name": "Black Celebration Balloons (pack of 20)",
    "categoryId": 16,
    "categoryName": "Balloons Normal",
    "price": 29,
    "originalPrice": 49,
    "discountPercent": 41,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "black-celebration-balloons-pack-of-20-img-1",
        "filename": "6a8894badb54d.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8894badb54d.jpeg",
        "localPath": "/assets/images/products/6a8894badb54d.jpeg",
        "alt": "Black Celebration Balloons (pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 105,
    "slug": "gold-glitter-cursive-happy-birthday-bunting-banner",
    "sku": null,
    "name": "Gold Glitter Cursive \"Happy Birthday\" Bunting Banner",
    "categoryId": 17,
    "categoryName": "Birthday Banners",
    "price": 99,
    "originalPrice": 149,
    "discountPercent": 34,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "gold-glitter-cursive-happy-birthday-bunting-banner-img-1",
        "filename": "6a874d5f7f030.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a874d5f7f030.jpg",
        "localPath": "/assets/images/products/6a874d5f7f030.jpg",
        "alt": "Gold Glitter Cursive \"Happy Birthday\" Bunting Banner"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 92,
    "slug": "white-and-red-birthday-decor-kit",
    "sku": null,
    "name": "White and Red Birthday Decor Kit",
    "categoryId": 53,
    "categoryName": "Happy Birthday combo set",
    "price": 149,
    "originalPrice": 249,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "white-and-red-birthday-decor-kit-img-1",
        "filename": "6a86003c3de4c.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a86003c3de4c.jpg",
        "localPath": "/assets/images/products/6a86003c3de4c.jpg",
        "alt": "White and Red Birthday Decor Kit"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 109,
    "slug": "golden-metallic-foil-tinsel-fringe-curtain-5ft-x-2-5ft",
    "sku": null,
    "name": "Golden Metallic Foil Tinsel Fringe Curtain (5ft x 2.5ft)",
    "categoryId": 31,
    "categoryName": "Decoration Backdrops/Screen",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "golden-metallic-foil-tinsel-fringe-curtain-5ft-x-2-5ft-img-1",
        "filename": "6a88fe902824d.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88fe902824d.jpeg",
        "localPath": "/assets/images/products/6a88fe902824d.jpeg",
        "alt": "Golden Metallic Foil Tinsel Fringe Curtain (5ft x 2.5ft)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 117,
    "slug": "satin-blue-birthday-girl-celebration-sash",
    "sku": null,
    "name": "Satin Blue \"Birthday Girl\" Celebration Sash",
    "categoryId": 26,
    "categoryName": "Birthday Sash",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "satin-blue-birthday-girl-celebration-sash-img-1",
        "filename": "6a8b07b9b4faa.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8b07b9b4faa.jpg",
        "localPath": "/assets/images/products/6a8b07b9b4faa.jpg",
        "alt": "Satin Blue \"Birthday Girl\" Celebration Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 41,
    "slug": "gold-number-3-foil-balloon-16-inch",
    "sku": null,
    "name": "Gold Number 3 Foil Balloon - 16-Inch",
    "categoryId": 29,
    "categoryName": "Number Foil balloon",
    "price": 19,
    "originalPrice": 29,
    "discountPercent": 34,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "gold-number-3-foil-balloon-16-inch-img-1",
        "filename": "6a888fe14d3f7.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888fe14d3f7.jpeg",
        "localPath": "/assets/images/products/6a888fe14d3f7.jpeg",
        "alt": "Gold Number 3 Foil Balloon - 16-Inch"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 144,
    "slug": "red-glitter-happy-birthday-script-garland-banner",
    "sku": null,
    "name": "Red Glitter \"Happy Birthday\" Script Garland Banner",
    "categoryId": 17,
    "categoryName": "Birthday Banners",
    "price": 99,
    "originalPrice": 199,
    "discountPercent": 50,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "red-glitter-happy-birthday-script-garland-banner-img-1",
        "filename": "6a91899dc0e4e.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a91899dc0e4e.jpeg",
        "localPath": "/assets/images/products/6a91899dc0e4e.jpeg",
        "alt": "Red Glitter \"Happy Birthday\" Script Garland Banner"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 116,
    "slug": "elegant-black-gold-birthday-girl-satin-sash",
    "sku": null,
    "name": "Elegant Black & Gold \"Birthday Girl\" Satin Sash",
    "categoryId": 26,
    "categoryName": "Birthday Sash",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "elegant-black-gold-birthday-girl-satin-sash-img-1",
        "filename": "6a8afad7af7d2.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8afad7af7d2.jpg",
        "localPath": "/assets/images/products/6a8afad7af7d2.jpg",
        "alt": "Elegant Black & Gold \"Birthday Girl\" Satin Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 111,
    "slug": "vibrant-red-metallic-foil-tinsel-fringe-curtain-5ft-x-2-5ft",
    "sku": null,
    "name": "Vibrant Red Metallic Foil Tinsel Fringe Curtain (5ft x 2.5ft)",
    "categoryId": 31,
    "categoryName": "Decoration Backdrops/Screen",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "vibrant-red-metallic-foil-tinsel-fringe-curtain-5ft-x-2-5ft-img-1",
        "filename": "6a88ff6fd3768.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88ff6fd3768.jpeg",
        "localPath": "/assets/images/products/6a88ff6fd3768.jpeg",
        "alt": "Vibrant Red Metallic Foil Tinsel Fringe Curtain (5ft x 2.5ft)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 94,
    "slug": "baby-boy-premier-welcome-party-decoration-kit-blue-gold",
    "sku": null,
    "name": "Baby Boy Premier ‘Welcome’ Party Decoration Kit - Blue & Gold",
    "categoryId": 24,
    "categoryName": "Wel come baby / Its a boy/girl",
    "price": 299,
    "originalPrice": 499,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "baby-boy-premier-welcome-party-decoration-kit-blue-gold-img-1",
        "filename": "6a86625f4b5d2.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a86625f4b5d2.jpg",
        "localPath": "/assets/images/products/6a86625f4b5d2.jpg",
        "alt": "Baby Boy Premier ‘Welcome’ Party Decoration Kit - Blue & Gold"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 118,
    "slug": "pink-satin-birthday-girl-sash-with-flower-accents",
    "sku": null,
    "name": "Pink Satin \"Birthday Girl\" Sash with Flower Accents",
    "categoryId": 26,
    "categoryName": "Birthday Sash",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "pink-satin-birthday-girl-sash-with-flower-accents-img-1",
        "filename": "6a8b081753024.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8b081753024.jpg",
        "localPath": "/assets/images/products/6a8b081753024.jpg",
        "alt": "Pink Satin \"Birthday Girl\" Sash with Flower Accents"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 73,
    "slug": "16-premium-gold-foil-letter-y-balloon",
    "sku": null,
    "name": "16\" Premium Gold Foil Letter \"Y\" Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-premium-gold-foil-letter-y-balloon-img-1",
        "filename": "6a81fe58aa371.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a81fe58aa371.jpeg",
        "localPath": "/assets/images/products/6a81fe58aa371.jpeg",
        "alt": "16\" Premium Gold Foil Letter \"Y\" Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 162,
    "slug": "traditional-red-white-rangoli-stencil",
    "sku": null,
    "name": "Traditional Red & White Rangoli Stencil",
    "categoryId": 54,
    "categoryName": "Rangoli Stickers",
    "price": 39,
    "originalPrice": 69,
    "discountPercent": 43,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "traditional-red-white-rangoli-stencil-img-1",
        "filename": "6ae351bb36c42.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae351bb36c42.jpeg",
        "localPath": "/assets/images/products/6ae351bb36c42.jpeg",
        "alt": "Traditional Red & White Rangoli Stencil"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 10,
    "slug": "happy-birthday-white-gold-paper-banner",
    "sku": null,
    "name": "Happy Birthday White & Gold Paper Banner",
    "categoryId": 17,
    "categoryName": "Birthday Banners",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "happy-birthday-white-gold-paper-banner-img-1",
        "filename": "6a8881a471c6c.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8881a471c6c.jpeg",
        "localPath": "/assets/images/products/6a8881a471c6c.jpeg",
        "alt": "Happy Birthday White & Gold Paper Banner"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 51,
    "slug": "16-inch-premium-golden-letter-c-foil-balloon",
    "sku": null,
    "name": "16-Inch Premium Golden Letter 'C' Foil Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-golden-letter-c-foil-balloon-img-1",
        "filename": "6a888c2d4825d.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888c2d4825d.jpeg",
        "localPath": "/assets/images/products/6a888c2d4825d.jpeg",
        "alt": "16-Inch Premium Golden Letter 'C' Foil Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 36,
    "slug": "metallic-red-balloon-pack-of-20",
    "sku": null,
    "name": "Metallic Red Balloon (Pack of 20)",
    "categoryId": 12,
    "categoryName": "Balloons Metallic",
    "price": 39,
    "originalPrice": 79,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "metallic-red-balloon-pack-of-20-img-1",
        "filename": "6a8890e9a7f22.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8890e9a7f22.jpeg",
        "localPath": "/assets/images/products/6a8890e9a7f22.jpeg",
        "alt": "Metallic Red Balloon (Pack of 20)"
      }
    ],
    "ratingAverage": 5,
    "reviewCount": 1,
    "isFeatured": false
  },
  {
    "id": 18,
    "slug": "white-celebration-balloons-pack-of-20",
    "sku": null,
    "name": "White Celebration Balloons (Pack of 20)",
    "categoryId": 16,
    "categoryName": "Balloons Normal",
    "price": 29,
    "originalPrice": 49,
    "discountPercent": 41,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "white-celebration-balloons-pack-of-20-img-1",
        "filename": "6a889435e777f.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a889435e777f.jpeg",
        "localPath": "/assets/images/products/6a889435e777f.jpeg",
        "alt": "White Celebration Balloons (Pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 75,
    "slug": "bride-to-be-decoration-combo-kit-black-gold-theme-with-foil-fringe-curtains-champagne-bottle-balloon",
    "sku": null,
    "name": "Bride to Be Decoration Combo Kit – Black & Gold Theme with Foil Fringe Curtains & Champagne Bottle Balloon",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 299,
    "originalPrice": 499,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "bride-to-be-decoration-combo-kit-black-gold-theme-with-foil-fringe-curtains-champagne-bottle-balloon-img-1",
        "filename": "6a81c17492fd9.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a81c17492fd9.jpeg",
        "localPath": "/assets/images/products/6a81c17492fd9.jpeg",
        "alt": "Bride to Be Decoration Combo Kit – Black & Gold Theme with Foil Fringe Curtains & Champagne Bottle Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 13,
    "slug": "celebrationspark-premium-glitter-happy-birthday-banner",
    "sku": null,
    "name": "CelebrationSpark Premium Glitter \"Happy Birthday\" Banner",
    "categoryId": 17,
    "categoryName": "Birthday Banners",
    "price": 99,
    "originalPrice": 149,
    "discountPercent": 34,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "celebrationspark-premium-glitter-happy-birthday-banner-img-1",
        "filename": "6a80ad69c2208.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a80ad69c2208.jpeg",
        "localPath": "/assets/images/products/6a80ad69c2208.jpeg",
        "alt": "CelebrationSpark Premium Glitter \"Happy Birthday\" Banner"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 9,
    "slug": "happy-birthday-baby-pink-gold-paper-banner",
    "sku": null,
    "name": "Happy Birthday Baby Pink & Gold Paper Banner",
    "categoryId": 17,
    "categoryName": "Birthday Banners",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "happy-birthday-baby-pink-gold-paper-banner-img-1",
        "filename": "6a81c47c467ac.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a81c47c467ac.jpeg",
        "localPath": "/assets/images/products/6a81c47c467ac.jpeg",
        "alt": "Happy Birthday Baby Pink & Gold Paper Banner"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 136,
    "slug": "royal-blue-groom-to-be-celebration-satin-sash",
    "sku": null,
    "name": "Royal Blue \"Groom to Be\" Celebration Satin Sash",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "royal-blue-groom-to-be-celebration-satin-sash-img-1",
        "filename": "6a8c4002967cd.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c4002967cd.jpg",
        "localPath": "/assets/images/products/6a8c4002967cd.jpg",
        "alt": "Royal Blue \"Groom to Be\" Celebration Satin Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 11,
    "slug": "happy-birthday-black-gold-paper-banner",
    "sku": null,
    "name": "Happy Birthday Black & Gold Paper Banner",
    "categoryId": 17,
    "categoryName": "Birthday Banners",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "happy-birthday-black-gold-paper-banner-img-1",
        "filename": "6a8881e10acc4.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8881e10acc4.jpeg",
        "localPath": "/assets/images/products/6a8881e10acc4.jpeg",
        "alt": "Happy Birthday Black & Gold Paper Banner"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 63,
    "slug": "16-inch-gold-foil-letter-o-balloon",
    "sku": null,
    "name": "16-Inch Gold Foil Letter \"O\" Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-gold-foil-letter-o-balloon-img-1",
        "filename": "6a888b2f35111.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888b2f35111.jpeg",
        "localPath": "/assets/images/products/6a888b2f35111.jpeg",
        "alt": "16-Inch Gold Foil Letter \"O\" Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 95,
    "slug": "welcome-baby-girl-celebration-decoration-kit",
    "sku": null,
    "name": "Welcome Baby Girl Celebration Decoration Kit",
    "categoryId": 24,
    "categoryName": "Wel come baby / Its a boy/girl",
    "price": 299,
    "originalPrice": 499,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "welcome-baby-girl-celebration-decoration-kit-img-1",
        "filename": "6a866357d32d0.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a866357d32d0.jpg",
        "localPath": "/assets/images/products/6a866357d32d0.jpg",
        "alt": "Welcome Baby Girl Celebration Decoration Kit"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 174,
    "slug": "ocean-breeze-scented-tea-light-candles-pack-of-10",
    "sku": null,
    "name": "Ocean Breeze Scented Tea Light Candles (Pack of 10)",
    "categoryId": 56,
    "categoryName": "Deepa/Diya",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "ocean-breeze-scented-tea-light-candles-pack-of-10-img-1",
        "filename": "6ae9eb4c742d4.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae9eb4c742d4.jpeg",
        "localPath": "/assets/images/products/6ae9eb4c742d4.jpeg",
        "alt": "Ocean Breeze Scented Tea Light Candles (Pack of 10)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": true
  },
  {
    "id": 65,
    "slug": "16-inch-gold-foil-letter-q-balloon",
    "sku": null,
    "name": "16-Inch Gold Foil Letter 'Q' Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-gold-foil-letter-q-balloon-img-1",
        "filename": "6a888aec7757a.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888aec7757a.jpeg",
        "localPath": "/assets/images/products/6a888aec7757a.jpeg",
        "alt": "16-Inch Gold Foil Letter 'Q' Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 66,
    "slug": "16-inch-premium-shiny-gold-letter-r-foil-balloon",
    "sku": null,
    "name": "16-Inch Premium Shiny Gold Letter \"R\" Foil Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-shiny-gold-letter-r-foil-balloon-img-1",
        "filename": "6a888abb394d1.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888abb394d1.jpeg",
        "localPath": "/assets/images/products/6a888abb394d1.jpeg",
        "alt": "16-Inch Premium Shiny Gold Letter \"R\" Foil Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 110,
    "slug": "pink-metallic-foil-tinsel-fringe-curtain-5ft-x-2-5ft",
    "sku": null,
    "name": "Pink Metallic Foil Tinsel Fringe Curtain (5ft x 2.5ft)",
    "categoryId": 31,
    "categoryName": "Decoration Backdrops/Screen",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "pink-metallic-foil-tinsel-fringe-curtain-5ft-x-2-5ft-img-1",
        "filename": "6a88fef873f72.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88fef873f72.jpeg",
        "localPath": "/assets/images/products/6a88fef873f72.jpeg",
        "alt": "Pink Metallic Foil Tinsel Fringe Curtain (5ft x 2.5ft)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 56,
    "slug": "16-inch-metallic-gold-letter-h-foil-balloon",
    "sku": null,
    "name": "16-Inch Metallic Gold Letter \"H\" Foil Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-metallic-gold-letter-h-foil-balloon-img-1",
        "filename": "6a888d690bf23.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888d690bf23.jpeg",
        "localPath": "/assets/images/products/6a888d690bf23.jpeg",
        "alt": "16-Inch Metallic Gold Letter \"H\" Foil Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 82,
    "slug": "birthday-boy-premium-white-blue-satin-party-sash",
    "sku": null,
    "name": "Birthday Boy Premium White & Blue Satin Party Sash",
    "categoryId": 26,
    "categoryName": "Birthday Sash",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "birthday-boy-premium-white-blue-satin-party-sash-img-1",
        "filename": "6a85a33c7ec16.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a85a33c7ec16.jpg",
        "localPath": "/assets/images/products/6a85a33c7ec16.jpg",
        "alt": "Birthday Boy Premium White & Blue Satin Party Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 19,
    "slug": "red-celebration-balloons-pack-of-20",
    "sku": null,
    "name": "Red Celebration Balloons (Pack of 20)",
    "categoryId": 16,
    "categoryName": "Balloons Normal",
    "price": 29,
    "originalPrice": 49,
    "discountPercent": 41,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "red-celebration-balloons-pack-of-20-img-1",
        "filename": "6a8894503c15b.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8894503c15b.jpeg",
        "localPath": "/assets/images/products/6a8894503c15b.jpeg",
        "alt": "Red Celebration Balloons (Pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": null,
    "slug": "premium-pink-net-fabric-backdrop-curtain-for-party-decoration-20-ft-x-45-in",
    "sku": null,
    "name": "Premium Pink Net Fabric Backdrop Curtain for Party Decoration (20 Ft x 45 In)",
    "categoryId": 31,
    "categoryName": "Decoration Backdrops/Screen",
    "price": 149,
    "originalPrice": 199,
    "discountPercent": 25,
    "inStock": false,
    "stock": 0,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "premium-pink-net-fabric-backdrop-curtain-for-party-decoration-20-ft-x-45-in-img-1",
        "filename": "6a87238f6e141.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a87238f6e141.jpg",
        "localPath": "/assets/images/products/6a87238f6e141.jpg",
        "alt": "Premium Pink Net Fabric Backdrop Curtain for Party Decoration (20 Ft x 45 In)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 17,
    "slug": "metallic-gold-happy-birthday-foil-balloon-banner",
    "sku": null,
    "name": "Metallic Gold \"Happy Birthday\" Foil Balloon Banner",
    "categoryId": 17,
    "categoryName": "Birthday Banners",
    "price": 99,
    "originalPrice": 199,
    "discountPercent": 50,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "metallic-gold-happy-birthday-foil-balloon-banner-img-1",
        "filename": "6a889517ec34c.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a889517ec34c.jpeg",
        "localPath": "/assets/images/products/6a889517ec34c.jpeg",
        "alt": "Metallic Gold \"Happy Birthday\" Foil Balloon Banner"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 102,
    "slug": "self-adhesive-gum-tape-0-5-inch",
    "sku": null,
    "name": "Self-Adhesive Gum Tape – 0.5 Inch",
    "categoryId": 43,
    "categoryName": "White/Cello Tape",
    "price": 10,
    "originalPrice": null,
    "discountPercent": null,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "self-adhesive-gum-tape-0-5-inch-img-1",
        "filename": "6a8726223ab10.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8726223ab10.jpg",
        "localPath": "/assets/images/products/6a8726223ab10.jpg",
        "alt": "Self-Adhesive Gum Tape – 0.5 Inch"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 23,
    "slug": "yellow-sunshine-glow-bright-balloons-pack-of-20",
    "sku": null,
    "name": "Yellow Sunshine Glow Bright Balloons (Pack of 20)",
    "categoryId": 16,
    "categoryName": "Balloons Normal",
    "price": 29,
    "originalPrice": 49,
    "discountPercent": 41,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "yellow-sunshine-glow-bright-balloons-pack-of-20-img-1",
        "filename": "6a88947f859ec.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88947f859ec.jpeg",
        "localPath": "/assets/images/products/6a88947f859ec.jpeg",
        "alt": "Yellow Sunshine Glow Bright Balloons (Pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 44,
    "slug": "gold-number-6-foil-balloon-16-inch",
    "sku": null,
    "name": "Gold Number 6 Foil Balloon - 16 Inch",
    "categoryId": 29,
    "categoryName": "Number Foil balloon",
    "price": 19,
    "originalPrice": 29,
    "discountPercent": 34,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "gold-number-6-foil-balloon-16-inch-img-1",
        "filename": "6a888eac47a63.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888eac47a63.jpeg",
        "localPath": "/assets/images/products/6a888eac47a63.jpeg",
        "alt": "Gold Number 6 Foil Balloon - 16 Inch"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 53,
    "slug": "16-inch-premium-metallic-gold-letter-e-foil-balloon",
    "sku": null,
    "name": "16-Inch Premium Metallic Gold Letter \"E\" Foil Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-metallic-gold-letter-e-foil-balloon-img-1",
        "filename": "6a888dfbc1e2b.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888dfbc1e2b.jpeg",
        "localPath": "/assets/images/products/6a888dfbc1e2b.jpeg",
        "alt": "16-Inch Premium Metallic Gold Letter \"E\" Foil Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 46,
    "slug": "gold-number-8-foil-balloon-16-inch",
    "sku": null,
    "name": "Gold Number 8 Foil Balloon - 16 Inch",
    "categoryId": 29,
    "categoryName": "Number Foil balloon",
    "price": 19,
    "originalPrice": 29,
    "discountPercent": 34,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "gold-number-8-foil-balloon-16-inch-img-1",
        "filename": "6a888e8e637eb.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888e8e637eb.jpeg",
        "localPath": "/assets/images/products/6a888e8e637eb.jpeg",
        "alt": "Gold Number 8 Foil Balloon - 16 Inch"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 159,
    "slug": "traditional-rangoli-festive-floor-art-sticker-10-x-10",
    "sku": null,
    "name": "Traditional Rangoli & Festive Floor Art Sticker (10\" x 10\")",
    "categoryId": 54,
    "categoryName": "Rangoli Stickers",
    "price": 29,
    "originalPrice": 59,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "traditional-rangoli-festive-floor-art-sticker-10-x-10-img-1",
        "filename": "6ae34cb9de1d1.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae34cb9de1d1.jpeg",
        "localPath": "/assets/images/products/6ae34cb9de1d1.jpeg",
        "alt": "Traditional Rangoli & Festive Floor Art Sticker (10\" x 10\")"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 170,
    "slug": "retro-ring-decor-lantern-with-flameless-candle",
    "sku": null,
    "name": "Retro Ring Decor Lantern with Flameless Candle",
    "categoryId": 56,
    "categoryName": "Deepa/Diya",
    "price": 149,
    "originalPrice": 299,
    "discountPercent": 50,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "retro-ring-decor-lantern-with-flameless-candle-img-1",
        "filename": "6ae9d6a36b822.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae9d6a36b822.jpeg",
        "localPath": "/assets/images/products/6ae9d6a36b822.jpeg",
        "alt": "Retro Ring Decor Lantern with Flameless Candle"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": true
  },
  {
    "id": 24,
    "slug": "purple-balloons-pack-of-20",
    "sku": null,
    "name": "Purple Balloons (Pack of 20)",
    "categoryId": 16,
    "categoryName": "Balloons Normal",
    "price": 29,
    "originalPrice": 49,
    "discountPercent": 41,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "purple-balloons-pack-of-20-img-1",
        "filename": "6a8894158baa9.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8894158baa9.jpeg",
        "localPath": "/assets/images/products/6a8894158baa9.jpeg",
        "alt": "Purple Balloons (Pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 156,
    "slug": "traditional-rangoli-decorative-border-sticker",
    "sku": null,
    "name": "Traditional Rangoli & Decorative Border Sticker",
    "categoryId": 54,
    "categoryName": "Rangoli Stickers",
    "price": 29,
    "originalPrice": 59,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "traditional-rangoli-decorative-border-sticker-img-1",
        "filename": "6ae3477432ce3.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae3477432ce3.jpeg",
        "localPath": "/assets/images/products/6ae3477432ce3.jpeg",
        "alt": "Traditional Rangoli & Decorative Border Sticker"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 64,
    "slug": "16-inch-premium-shiny-gold-letter-p-foil-balloon",
    "sku": null,
    "name": "16-Inch Premium Shiny Gold Letter 'P' Foil Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-shiny-gold-letter-p-foil-balloon-img-1",
        "filename": "6a888b0f0f16c.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888b0f0f16c.jpeg",
        "localPath": "/assets/images/products/6a888b0f0f16c.jpeg",
        "alt": "16-Inch Premium Shiny Gold Letter 'P' Foil Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 85,
    "slug": "luxurious-happy-anniversary-party-celebration-set-all-in-one-decor-kit",
    "sku": null,
    "name": "Luxurious Happy Anniversary Party Celebration Set – All-in-One Decor Kit",
    "categoryId": 52,
    "categoryName": "Happy anniversary combo set",
    "price": 299,
    "originalPrice": 499,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "luxurious-happy-anniversary-party-celebration-set-all-in-one-decor-kit-img-1",
        "filename": "6a85b2c69cd93.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a85b2c69cd93.jpg",
        "localPath": "/assets/images/products/6a85b2c69cd93.jpg",
        "alt": "Luxurious Happy Anniversary Party Celebration Set – All-in-One Decor Kit"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 27,
    "slug": "lime-green-celebration-balloons-pack-of-20",
    "sku": null,
    "name": "Lime Green Celebration Balloons (Pack of 20)",
    "categoryId": 16,
    "categoryName": "Balloons Normal",
    "price": 29,
    "originalPrice": 49,
    "discountPercent": 41,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "lime-green-celebration-balloons-pack-of-20-img-1",
        "filename": "6a8893b1ed621.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8893b1ed621.jpeg",
        "localPath": "/assets/images/products/6a8893b1ed621.jpeg",
        "alt": "Lime Green Celebration Balloons (Pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 58,
    "slug": "16-inch-premium-shiny-gold-foil-letter-j-balloon",
    "sku": null,
    "name": "16-Inch Premium Shiny Gold Foil Letter \"J\" Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-shiny-gold-foil-letter-j-balloon-img-1",
        "filename": "6a888d0c03486.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888d0c03486.jpeg",
        "localPath": "/assets/images/products/6a888d0c03486.jpeg",
        "alt": "16-Inch Premium Shiny Gold Foil Letter \"J\" Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 149,
    "slug": "22-inch-standing-champagne-glass-cheers-foil-balloon",
    "sku": null,
    "name": "22-Inch Standing Champagne Glass \"Cheers\" Foil Balloon",
    "categoryId": 50,
    "categoryName": "Foil Balloon",
    "price": 49,
    "originalPrice": 89,
    "discountPercent": 45,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "22-inch-standing-champagne-glass-cheers-foil-balloon-img-1",
        "filename": "6ab16f8640a73.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ab16f8640a73.jpeg",
        "localPath": "/assets/images/products/6ab16f8640a73.jpeg",
        "alt": "22-Inch Standing Champagne Glass \"Cheers\" Foil Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 163,
    "slug": "vibrant-red-goddess-lakshmi-diwali-lantern-1-ft-traditional-hanging-kandil-with-tassel",
    "sku": null,
    "name": "Vibrant Red Goddess Lakshmi Diwali Lantern – 1 ft Traditional Hanging Kandil with Tassel",
    "categoryId": 55,
    "categoryName": "Akash butti",
    "price": 499,
    "originalPrice": 699,
    "discountPercent": 29,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "vibrant-red-goddess-lakshmi-diwali-lantern-1-ft-traditional-hanging-kandil-with-tassel-img-1",
        "filename": "6ae8a3b41c6c1.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae8a3b41c6c1.jpg",
        "localPath": "/assets/images/products/6ae8a3b41c6c1.jpg",
        "alt": "Vibrant Red Goddess Lakshmi Diwali Lantern – 1 ft Traditional Hanging Kandil with Tassel"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 134,
    "slug": "elegant-yellow-satin-bride-to-be-bachelorette-party-sash",
    "sku": null,
    "name": "Elegant Yellow Satin \"Bride to Be\" Bachelorette Party Sash",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "elegant-yellow-satin-bride-to-be-bachelorette-party-sash-img-1",
        "filename": "6a8c3ee32fade.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c3ee32fade.jpg",
        "localPath": "/assets/images/products/6a8c3ee32fade.jpg",
        "alt": "Elegant Yellow Satin \"Bride to Be\" Bachelorette Party Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 31,
    "slug": "metallic-pink-balloons-pack-of-20",
    "sku": null,
    "name": "Metallic Pink Balloons ( Pack of 20 )",
    "categoryId": 12,
    "categoryName": "Balloons Metallic",
    "price": 39,
    "originalPrice": 79,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "metallic-pink-balloons-pack-of-20-img-1",
        "filename": "6a8892834bb87.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8892834bb87.jpeg",
        "localPath": "/assets/images/products/6a8892834bb87.jpeg",
        "alt": "Metallic Pink Balloons ( Pack of 20 )"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": null,
    "slug": "20-foot-wide-white-textile-backdrop",
    "sku": null,
    "name": "20-foot wide white textile backdrop",
    "categoryId": 31,
    "categoryName": "Decoration Backdrops/Screen",
    "price": 149,
    "originalPrice": 299,
    "discountPercent": 50,
    "inStock": false,
    "stock": 0,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "20-foot-wide-white-textile-backdrop-img-1",
        "filename": "6a871eb276f4d.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a871eb276f4d.jpg",
        "localPath": "/assets/images/products/6a871eb276f4d.jpg",
        "alt": "20-foot wide white textile backdrop"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 166,
    "slug": "auspicious-lord-ganesha-festive-hanging-lantern-10-inch",
    "sku": null,
    "name": "Auspicious Lord Ganesha Festive Hanging Lantern (10 Inch)",
    "categoryId": 55,
    "categoryName": "Akash butti",
    "price": 349,
    "originalPrice": 500,
    "discountPercent": 30,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "auspicious-lord-ganesha-festive-hanging-lantern-10-inch-img-1",
        "filename": "6ae97ee51300f.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae97ee51300f.jpg",
        "localPath": "/assets/images/products/6ae97ee51300f.jpg",
        "alt": "Auspicious Lord Ganesha Festive Hanging Lantern (10 Inch)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 76,
    "slug": "rose-gold-black-bride-to-be-party-decoration-combo-kit-bachelorette-bridal-shower-set",
    "sku": null,
    "name": "Rose Gold & Black \"Bride To Be\" Party Decoration Combo Kit (Bachelorette & Bridal Shower Set)",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 299,
    "originalPrice": 499,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "rose-gold-black-bride-to-be-party-decoration-combo-kit-bachelorette-bridal-shower-set-img-1",
        "filename": "6a81c1ca51339.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a81c1ca51339.jpeg",
        "localPath": "/assets/images/products/6a81c1ca51339.jpeg",
        "alt": "Rose Gold & Black \"Bride To Be\" Party Decoration Combo Kit (Bachelorette & Bridal Shower Set)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 30,
    "slug": "metallic-rose-gold-balloon-pack-of-20",
    "sku": null,
    "name": "Metallic Rose Gold Balloon (Pack of 20)",
    "categoryId": 12,
    "categoryName": "Balloons Metallic",
    "price": 39,
    "originalPrice": 79,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "metallic-rose-gold-balloon-pack-of-20-img-1",
        "filename": "6a8892debbea8.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8892debbea8.jpeg",
        "localPath": "/assets/images/products/6a8892debbea8.jpeg",
        "alt": "Metallic Rose Gold Balloon (Pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 45,
    "slug": "golden-foil-number-balloon-number-7-16-inch",
    "sku": null,
    "name": "Golden Foil Number Balloon – Number 7 - 16-Inch",
    "categoryId": 29,
    "categoryName": "Number Foil balloon",
    "price": 19,
    "originalPrice": 29,
    "discountPercent": 34,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "golden-foil-number-balloon-number-7-16-inch-img-1",
        "filename": "6a808f2ad810e.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a808f2ad810e.jpg",
        "localPath": "/assets/images/products/6a808f2ad810e.jpg",
        "alt": "Golden Foil Number Balloon – Number 7 - 16-Inch"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 16,
    "slug": "happy-birthday-vibrant-red-foil-balloon-banner-16-inch",
    "sku": null,
    "name": "HAPPY BIRTHDAY Vibrant Red Foil Balloon Banner - 16-Inch",
    "categoryId": 17,
    "categoryName": "Birthday Banners",
    "price": 99,
    "originalPrice": 199,
    "discountPercent": 50,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "happy-birthday-vibrant-red-foil-balloon-banner-16-inch-img-1",
        "filename": "6a88954c86700.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88954c86700.jpeg",
        "localPath": "/assets/images/products/6a88954c86700.jpeg",
        "alt": "HAPPY BIRTHDAY Vibrant Red Foil Balloon Banner - 16-Inch"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 155,
    "slug": "traditional-maroon-white-decorative-rangoli-border-sticker",
    "sku": null,
    "name": "Traditional Maroon & White Decorative Rangoli Border Sticker",
    "categoryId": 54,
    "categoryName": "Rangoli Stickers",
    "price": 29,
    "originalPrice": 59,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "traditional-maroon-white-decorative-rangoli-border-sticker-img-1",
        "filename": "6ae3469ec5a53.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae3469ec5a53.jpeg",
        "localPath": "/assets/images/products/6ae3469ec5a53.jpeg",
        "alt": "Traditional Maroon & White Decorative Rangoli Border Sticker"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 79,
    "slug": "premium-satin-birthday-boy-sash-pink-royal-blue",
    "sku": null,
    "name": "Premium Satin \"Birthday Boy\" Sash (Pink & Royal Blue)",
    "categoryId": 26,
    "categoryName": "Birthday Sash",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "premium-satin-birthday-boy-sash-pink-royal-blue-img-1",
        "filename": "6a855062690ec.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a855062690ec.jpg",
        "localPath": "/assets/images/products/6a855062690ec.jpg",
        "alt": "Premium Satin \"Birthday Boy\" Sash (Pink & Royal Blue)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 48,
    "slug": "gold-number-0-foil-balloon-16-inch",
    "sku": null,
    "name": "Gold Number 0 Foil Balloon - 16 Inch",
    "categoryId": 29,
    "categoryName": "Number Foil balloon",
    "price": 19,
    "originalPrice": 29,
    "discountPercent": 34,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "gold-number-0-foil-balloon-16-inch-img-1",
        "filename": "6a888e4aca25a.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888e4aca25a.jpeg",
        "localPath": "/assets/images/products/6a888e4aca25a.jpeg",
        "alt": "Gold Number 0 Foil Balloon - 16 Inch"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 47,
    "slug": "gold-number-9-foil-balloon-16-inch",
    "sku": null,
    "name": "Gold Number 9 Foil Balloon - 16 Inch",
    "categoryId": 29,
    "categoryName": "Number Foil balloon",
    "price": 19,
    "originalPrice": 29,
    "discountPercent": 34,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "gold-number-9-foil-balloon-16-inch-img-1",
        "filename": "6a888e6f1e455.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888e6f1e455.jpeg",
        "localPath": "/assets/images/products/6a888e6f1e455.jpeg",
        "alt": "Gold Number 9 Foil Balloon - 16 Inch"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 84,
    "slug": "romantic-red-gold-happy-anniversary-decoration-kit-35-pcs-combo",
    "sku": null,
    "name": "Romantic Red & Gold Happy Anniversary Decoration Kit (35 Pcs Combo)",
    "categoryId": 52,
    "categoryName": "Happy anniversary combo set",
    "price": 299,
    "originalPrice": 499,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "romantic-red-gold-happy-anniversary-decoration-kit-35-pcs-combo-img-1",
        "filename": "6a85af2253499.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a85af2253499.jpg",
        "localPath": "/assets/images/products/6a85af2253499.jpg",
        "alt": "Romantic Red & Gold Happy Anniversary Decoration Kit (35 Pcs Combo)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 55,
    "slug": "16-inch-golden-foil-letter-g",
    "sku": null,
    "name": "16-Inch Golden Foil Letter \"G\"",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-golden-foil-letter-g-img-1",
        "filename": "6a888d966f8ff.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888d966f8ff.jpeg",
        "localPath": "/assets/images/products/6a888d966f8ff.jpeg",
        "alt": "16-Inch Golden Foil Letter \"G\""
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 160,
    "slug": "traditional-decorative-rangoli-floor",
    "sku": null,
    "name": "Traditional Decorative Rangoli Floor",
    "categoryId": 54,
    "categoryName": "Rangoli Stickers",
    "price": 29,
    "originalPrice": 59,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "traditional-decorative-rangoli-floor-img-1",
        "filename": "6ae34dd068706.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae34dd068706.jpeg",
        "localPath": "/assets/images/products/6ae34dd068706.jpeg",
        "alt": "Traditional Decorative Rangoli Floor"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 68,
    "slug": "16-inch-premium-gold-foil-letter-t-balloons",
    "sku": null,
    "name": "16-Inch Premium Gold Foil Letter \"T\" Balloons",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-gold-foil-letter-t-balloons-img-1",
        "filename": "6a88827521966.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88827521966.jpeg",
        "localPath": "/assets/images/products/6a88827521966.jpeg",
        "alt": "16-Inch Premium Gold Foil Letter \"T\" Balloons"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 175,
    "slug": "lavender-scented-tea-light-candles-pack-of-10",
    "sku": "1168",
    "name": "Lavender Scented Tea Light Candles (Pack of 10)",
    "categoryId": 56,
    "categoryName": "Deepa/Diya",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": 5,
    "shortDescription": "Bring a calming aura to any space with this pack of 10 premium lavender-scented tea light candles. Crafted to burn evenly while releasing a relaxing floral aroma, they are perfect for home decor, aromatherapy, evening relaxation, and special celebrations.",
    "descriptionBullets": [
      "🌸 Calming Lavender Aroma: Infused with the soothing scent of natural lavender to help relieve stress, promote relaxation, and create a tranquil ambience in your home.",
      "🕯️ Pack of 10 Tea Lights: Includes 10 individual purple tea light candles cleanly arranged in an attractive display pack.",
      "🔥 Long & Clean Burn: Made with quality wax and lead-free wicks for a steady, smokeless, and clean flame.",
      "🪔 Versatile Decor Essential: Ideal for decorative candle holders, aroma diffusers, bath settings, festive celebrations, or cozy evening lighting.",
      "🎁 Compact & Ready to Gift: Elegantly packaged, making it a great addition to party return gifts, hamper sets, or everyday home essentials."
    ],
    "deliveryEstimate": "within 1 Hour delivery",
    "images": [
      {
        "id": "lavender-scented-tea-light-candles-pack-of-10-img-1",
        "filename": "6ae9ebaed5cf2.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae9ebaed5cf2.jpeg",
        "localPath": "/assets/images/products/6ae9ebaed5cf2.jpeg",
        "alt": "Lavender Scented Tea Light Candles (Pack of 10)"
      },
      {
        "id": "lavender-scented-tea-light-candles-pack-of-10-img-2",
        "filename": "6ae9ebaed5e32.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae9ebaed5e32.jpeg",
        "localPath": "/assets/images/products/6ae9ebaed5e32.jpeg",
        "alt": "Lavender Scented Tea Light Candles (Pack of 10)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": true
  },
  {
    "id": 151,
    "slug": "premium-silver-foil-paper-plates-20-pcs-disposable-party-plates",
    "sku": null,
    "name": "Premium Silver Foil Paper Plates(20 Pcs) – Disposable Party Plates",
    "categoryId": 32,
    "categoryName": "Paper Plates",
    "price": 30,
    "originalPrice": 50,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "premium-silver-foil-paper-plates-20-pcs-disposable-party-plates-img-1",
        "filename": "6ab20f3cc2fff.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6ab20f3cc2fff.jpg",
        "localPath": "/assets/images/products/6ab20f3cc2fff.jpg",
        "alt": "Premium Silver Foil Paper Plates(20 Pcs) – Disposable Party Plates"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 161,
    "slug": "traditional-red-white-sacred-lotus-kolam-art-rangoli",
    "sku": null,
    "name": "Traditional Red & White Sacred Lotus Kolam Art Rangoli",
    "categoryId": 54,
    "categoryName": "Rangoli Stickers",
    "price": 29,
    "originalPrice": 59,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "traditional-red-white-sacred-lotus-kolam-art-rangoli-img-1",
        "filename": "6ae34f3016e1f.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae34f3016e1f.jpeg",
        "localPath": "/assets/images/products/6ae34f3016e1f.jpeg",
        "alt": "Traditional Red & White Sacred Lotus Kolam Art Rangoli"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 40,
    "slug": "gold-number-2-foil-balloon-16-inch",
    "sku": null,
    "name": "Gold Number 2 Foil Balloon - 16-Inch",
    "categoryId": 29,
    "categoryName": "Number Foil balloon",
    "price": 19,
    "originalPrice": 29,
    "discountPercent": 34,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "gold-number-2-foil-balloon-16-inch-img-1",
        "filename": "6a889000ee613.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a889000ee613.jpeg",
        "localPath": "/assets/images/products/6a889000ee613.jpeg",
        "alt": "Gold Number 2 Foil Balloon - 16-Inch"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 122,
    "slug": "metallic-gold-number-9-candle",
    "sku": null,
    "name": "Metallic Gold Number 9 Candle",
    "categoryId": 13,
    "categoryName": "Number Candles",
    "price": 25,
    "originalPrice": 49,
    "discountPercent": 49,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "metallic-gold-number-9-candle-img-1",
        "filename": "6a8c27c5d7a4d.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c27c5d7a4d.jpg",
        "localPath": "/assets/images/products/6a8c27c5d7a4d.jpg",
        "alt": "Metallic Gold Number 9 Candle"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 86,
    "slug": "black-gold-deluxe-birthday-party-decoration-kit",
    "sku": null,
    "name": "Black & Gold Deluxe Birthday Party Decoration Kit",
    "categoryId": 53,
    "categoryName": "Happy Birthday combo set",
    "price": 299,
    "originalPrice": 449,
    "discountPercent": 33,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "black-gold-deluxe-birthday-party-decoration-kit-img-1",
        "filename": "6a85e36e5d06e.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a85e36e5d06e.jpg",
        "localPath": "/assets/images/products/6a85e36e5d06e.jpg",
        "alt": "Black & Gold Deluxe Birthday Party Decoration Kit"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 77,
    "slug": "pink-gold-champagne-bottle-foil-balloon-23-inch",
    "sku": null,
    "name": "Pink & Gold Champagne Bottle Foil Balloon (23-inch)",
    "categoryId": 50,
    "categoryName": "Foil Balloon",
    "price": 59,
    "originalPrice": 99,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "pink-gold-champagne-bottle-foil-balloon-23-inch-img-1",
        "filename": "6a81c41f1719f.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a81c41f1719f.jpeg",
        "localPath": "/assets/images/products/6a81c41f1719f.jpeg",
        "alt": "Pink & Gold Champagne Bottle Foil Balloon (23-inch)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 157,
    "slug": "traditional-border-sticker-red-white",
    "sku": null,
    "name": "Traditional Border Sticker - Red & White",
    "categoryId": 54,
    "categoryName": "Rangoli Stickers",
    "price": 29,
    "originalPrice": 59,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "traditional-border-sticker-red-white-img-1",
        "filename": "6ae349bd41520.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae349bd41520.jpeg",
        "localPath": "/assets/images/products/6ae349bd41520.jpeg",
        "alt": "Traditional Border Sticker - Red & White"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 125,
    "slug": "metallic-gold-number-5-candle",
    "sku": null,
    "name": "Metallic Gold Number 5 Candle",
    "categoryId": 13,
    "categoryName": "Number Candles",
    "price": 25,
    "originalPrice": 49,
    "discountPercent": 49,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "metallic-gold-number-5-candle-img-1",
        "filename": "6a8c35ec513f2.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c35ec513f2.jpg",
        "localPath": "/assets/images/products/6a8c35ec513f2.jpg",
        "alt": "Metallic Gold Number 5 Candle"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 52,
    "slug": "16-inch-premium-golden-letter-d-foil-balloon",
    "sku": null,
    "name": "16-Inch Premium Golden Letter \"D\" Foil Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-golden-letter-d-foil-balloon-img-1",
        "filename": "6a888e24d54c6.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888e24d54c6.jpeg",
        "localPath": "/assets/images/products/6a888e24d54c6.jpeg",
        "alt": "16-Inch Premium Golden Letter \"D\" Foil Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 61,
    "slug": "16-inch-gold-foil-alphabet-letter-m-balloon",
    "sku": null,
    "name": "16-Inch Gold Foil Alphabet Letter \"M\" Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-gold-foil-alphabet-letter-m-balloon-img-1",
        "filename": "6a888c49312ce.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888c49312ce.jpeg",
        "localPath": "/assets/images/products/6a888c49312ce.jpeg",
        "alt": "16-Inch Gold Foil Alphabet Letter \"M\" Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 164,
    "slug": "royal-red-floral-festive-hanging-lantern-14",
    "sku": null,
    "name": "Royal Red Floral Festive Hanging Lantern (14\")",
    "categoryId": 55,
    "categoryName": "Akash butti",
    "price": 389,
    "originalPrice": 500,
    "discountPercent": 22,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "royal-red-floral-festive-hanging-lantern-14-img-1",
        "filename": "6ae979a1338c7.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae979a1338c7.jpg",
        "localPath": "/assets/images/products/6ae979a1338c7.jpg",
        "alt": "Royal Red Floral Festive Hanging Lantern (14\")"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 129,
    "slug": "metallic-gold-geometric-number-1-candle",
    "sku": null,
    "name": "Metallic Gold Geometric Number 1 Candle",
    "categoryId": 13,
    "categoryName": "Number Candles",
    "price": 25,
    "originalPrice": 49,
    "discountPercent": 49,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "metallic-gold-geometric-number-1-candle-img-1",
        "filename": "6a8c3848267cd.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c3848267cd.jpg",
        "localPath": "/assets/images/products/6a8c3848267cd.jpg",
        "alt": "Metallic Gold Geometric Number 1 Candle"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 78,
    "slug": "red-gold-birthday-boy-satin-party-sash",
    "sku": null,
    "name": "Red & Gold \"Birthday Boy\" Satin Party Sash",
    "categoryId": 26,
    "categoryName": "Birthday Sash",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "red-gold-birthday-boy-satin-party-sash-img-1",
        "filename": "6a84ab115200b.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a84ab115200b.jpg",
        "localPath": "/assets/images/products/6a84ab115200b.jpg",
        "alt": "Red & Gold \"Birthday Boy\" Satin Party Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 98,
    "slug": "bride-to-be-metallic-red-foil-balloon-banner-set-with-diamond-ring-16-inch",
    "sku": null,
    "name": "Bride To Be Metallic Red Foil Balloon Banner Set with Diamond Ring (16 Inch)",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 99,
    "originalPrice": 199,
    "discountPercent": 50,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "bride-to-be-metallic-red-foil-balloon-banner-set-with-diamond-ring-16-inch-img-1",
        "filename": "6a8704aea373a.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8704aea373a.jpg",
        "localPath": "/assets/images/products/6a8704aea373a.jpg",
        "alt": "Bride To Be Metallic Red Foil Balloon Banner Set with Diamond Ring (16 Inch)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 119,
    "slug": "red-gold-birthday-girl-satin-sash",
    "sku": null,
    "name": "Red & Gold \"Birthday Girl\" Satin Sash",
    "categoryId": 26,
    "categoryName": "Birthday Sash",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "red-gold-birthday-girl-satin-sash-img-1",
        "filename": "6a8b08726482a.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8b08726482a.jpg",
        "localPath": "/assets/images/products/6a8b08726482a.jpg",
        "alt": "Red & Gold \"Birthday Girl\" Satin Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 173,
    "slug": "rose-scented-tea-light-candles-pack-of-10",
    "sku": null,
    "name": "Rose Scented Tea Light Candles (Pack of 10)",
    "categoryId": 56,
    "categoryName": "Deepa/Diya",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "rose-scented-tea-light-candles-pack-of-10-img-1",
        "filename": "6ae9ead188eee.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae9ead188eee.jpeg",
        "localPath": "/assets/images/products/6ae9ead188eee.jpeg",
        "alt": "Rose Scented Tea Light Candles (Pack of 10)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": true
  },
  {
    "id": 80,
    "slug": "premium-black-gold-satin-birthday-boy-sash",
    "sku": null,
    "name": "Premium Black & Gold Satin \"Birthday Boy\" Sash",
    "categoryId": 26,
    "categoryName": "Birthday Sash",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "premium-black-gold-satin-birthday-boy-sash-img-1",
        "filename": "6a85517d96923.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a85517d96923.jpg",
        "localPath": "/assets/images/products/6a85517d96923.jpg",
        "alt": "Premium Black & Gold Satin \"Birthday Boy\" Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 123,
    "slug": "golden-faceted-7-birthday-candle",
    "sku": null,
    "name": "Golden Faceted 7 Birthday Candle",
    "categoryId": 13,
    "categoryName": "Number Candles",
    "price": 25,
    "originalPrice": 49,
    "discountPercent": 49,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "golden-faceted-7-birthday-candle-img-1",
        "filename": "6a8c2947a4bf5.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c2947a4bf5.jpg",
        "localPath": "/assets/images/products/6a8c2947a4bf5.jpg",
        "alt": "Golden Faceted 7 Birthday Candle"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 143,
    "slug": "rose-gold-glitter-bride-to-be-bachelorette-party-banner",
    "sku": null,
    "name": "Rose Gold Glitter \"Bride to Be\" Bachelorette Party Banner",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 99,
    "originalPrice": 199,
    "discountPercent": 50,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "rose-gold-glitter-bride-to-be-bachelorette-party-banner-img-1",
        "filename": "6a9188861c188.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a9188861c188.jpeg",
        "localPath": "/assets/images/products/6a9188861c188.jpeg",
        "alt": "Rose Gold Glitter \"Bride to Be\" Bachelorette Party Banner"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 99,
    "slug": "30-cm-party-paper-confetti-popper",
    "sku": null,
    "name": "30 cm Party Paper Confetti Popper",
    "categoryId": 33,
    "categoryName": "Party poppers",
    "price": 39,
    "originalPrice": 89,
    "discountPercent": 56,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "30-cm-party-paper-confetti-popper-img-1",
        "filename": "6a870a5ab321a.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a870a5ab321a.jpg",
        "localPath": "/assets/images/products/6a870a5ab321a.jpg",
        "alt": "30 cm Party Paper Confetti Popper"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 67,
    "slug": "16-inch-premium-shiny-gold-foil-alphabet-letter-s-balloon",
    "sku": null,
    "name": "16-Inch Premium Shiny Gold Foil Alphabet Letter \"S\" Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-shiny-gold-foil-alphabet-letter-s-balloon-img-1",
        "filename": "6a8882a32456c.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8882a32456c.jpeg",
        "localPath": "/assets/images/products/6a8882a32456c.jpeg",
        "alt": "16-Inch Premium Shiny Gold Foil Alphabet Letter \"S\" Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 168,
    "slug": "automatic-water-activated-led-diya-2-pcs",
    "sku": null,
    "name": "Automatic Water-Activated LED Diya(2 pcs)",
    "categoryId": 56,
    "categoryName": "Deepa/Diya",
    "price": 49,
    "originalPrice": 69,
    "discountPercent": 29,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "automatic-water-activated-led-diya-2-pcs-img-1",
        "filename": "6ae9d3b32db5a.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae9d3b32db5a.jpeg",
        "localPath": "/assets/images/products/6ae9d3b32db5a.jpeg",
        "alt": "Automatic Water-Activated LED Diya(2 pcs)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": true
  },
  {
    "id": 87,
    "slug": "navy-blue-metallic-silver-birthday-party-decoration-combo-kit",
    "sku": null,
    "name": "Navy Blue & Metallic Silver Birthday Party Decoration Combo Kit",
    "categoryId": 53,
    "categoryName": "Happy Birthday combo set",
    "price": 299,
    "originalPrice": 499,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "navy-blue-metallic-silver-birthday-party-decoration-combo-kit-img-1",
        "filename": "6a85f8c4d4253.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a85f8c4d4253.jpg",
        "localPath": "/assets/images/products/6a85f8c4d4253.jpg",
        "alt": "Navy Blue & Metallic Silver Birthday Party Decoration Combo Kit"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 60,
    "slug": "16-inch-premium-shiny-gold-foil-letter-l-balloon",
    "sku": null,
    "name": "16-Inch Premium Shiny Gold Foil Letter \"L\" Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-shiny-gold-foil-letter-l-balloon-img-1",
        "filename": "6a888c7d1e351.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888c7d1e351.jpeg",
        "localPath": "/assets/images/products/6a888c7d1e351.jpeg",
        "alt": "16-Inch Premium Shiny Gold Foil Letter \"L\" Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 137,
    "slug": "premium-black-gold-groom-to-be-satin-sash",
    "sku": null,
    "name": "Premium Black & Gold \"Groom To Be\" Satin Sash",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "premium-black-gold-groom-to-be-satin-sash-img-1",
        "filename": "6a8c40ce9464c.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c40ce9464c.jpg",
        "localPath": "/assets/images/products/6a8c40ce9464c.jpg",
        "alt": "Premium Black & Gold \"Groom To Be\" Satin Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 124,
    "slug": "golden-metallic-number-6-candle",
    "sku": null,
    "name": "Golden Metallic Number 6 Candle",
    "categoryId": 13,
    "categoryName": "Number Candles",
    "price": 25,
    "originalPrice": 49,
    "discountPercent": 49,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "golden-metallic-number-6-candle-img-1",
        "filename": "6a8c2a1381350.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c2a1381350.jpg",
        "localPath": "/assets/images/products/6a8c2a1381350.jpg",
        "alt": "Golden Metallic Number 6 Candle"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 69,
    "slug": "16-inch-shiny-gold-letter-u-mylar-foil-balloon",
    "sku": null,
    "name": "16-Inch Shiny Gold Letter \"U\" Mylar Foil Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-shiny-gold-letter-u-mylar-foil-balloon-img-1",
        "filename": "6a81ff1370e8c.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a81ff1370e8c.jpeg",
        "localPath": "/assets/images/products/6a81ff1370e8c.jpeg",
        "alt": "16-Inch Shiny Gold Letter \"U\" Mylar Foil Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 120,
    "slug": "pink-ribbon-birthday-girl-party-sash",
    "sku": null,
    "name": "Pink Ribbon \"Birthday Girl\" Party Sash",
    "categoryId": 26,
    "categoryName": "Birthday Sash",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "pink-ribbon-birthday-girl-party-sash-img-1",
        "filename": "6a8b08cb616c1.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8b08cb616c1.jpg",
        "localPath": "/assets/images/products/6a8b08cb616c1.jpg",
        "alt": "Pink Ribbon \"Birthday Girl\" Party Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 8,
    "slug": "happy-birthday-dark-pink-gold-paper-banner",
    "sku": null,
    "name": "Happy Birthday Dark Pink & Gold Paper Banner",
    "categoryId": 17,
    "categoryName": "Birthday Banners",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "happy-birthday-dark-pink-gold-paper-banner-img-1",
        "filename": "6a81c457184f2.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a81c457184f2.jpeg",
        "localPath": "/assets/images/products/6a81c457184f2.jpeg",
        "alt": "Happy Birthday Dark Pink & Gold Paper Banner"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 121,
    "slug": "gold-metallic-number-0-candle",
    "sku": null,
    "name": "Gold Metallic Number 0 Candle",
    "categoryId": 13,
    "categoryName": "Number Candles",
    "price": 25,
    "originalPrice": 49,
    "discountPercent": 49,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "gold-metallic-number-0-candle-img-1",
        "filename": "6a8c275f7b53b.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c275f7b53b.jpg",
        "localPath": "/assets/images/products/6a8c275f7b53b.jpg",
        "alt": "Gold Metallic Number 0 Candle"
      }
    ],
    "ratingAverage": 5,
    "reviewCount": 1,
    "isFeatured": false
  },
  {
    "id": 37,
    "slug": "gold-metallic-balloon-pack-of-20",
    "sku": null,
    "name": "Gold Metallic Balloon (pack of 20)",
    "categoryId": 12,
    "categoryName": "Balloons Metallic",
    "price": 39,
    "originalPrice": 79,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "gold-metallic-balloon-pack-of-20-img-1",
        "filename": "6a8890ba74c75.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8890ba74c75.jpeg",
        "localPath": "/assets/images/products/6a8890ba74c75.jpeg",
        "alt": "Gold Metallic Balloon (pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 148,
    "slug": "mom-to-be-black-gold-decoration-kit",
    "sku": null,
    "name": "Mom to Be Black & Gold Decoration Kit",
    "categoryId": 21,
    "categoryName": "Mom To be",
    "price": 349,
    "originalPrice": 599,
    "discountPercent": 42,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "mom-to-be-black-gold-decoration-kit-img-1",
        "filename": "6aa16cbc78886.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6aa16cbc78886.jpeg",
        "localPath": "/assets/images/products/6aa16cbc78886.jpeg",
        "alt": "Mom to Be Black & Gold Decoration Kit"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 131,
    "slug": "elegant-pink-black-script-bride-to-be-satin-sash",
    "sku": null,
    "name": "Elegant Pink & Black Script \"Bride To Be\" Satin Sash",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "elegant-pink-black-script-bride-to-be-satin-sash-img-1",
        "filename": "6a8c3dcc04a6e.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c3dcc04a6e.jpg",
        "localPath": "/assets/images/products/6a8c3dcc04a6e.jpg",
        "alt": "Elegant Pink & Black Script \"Bride To Be\" Satin Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 88,
    "slug": "royal-gold-white-birthday-celebration-decor-set",
    "sku": null,
    "name": "Royal Gold & White Birthday Celebration Decor Set",
    "categoryId": 53,
    "categoryName": "Happy Birthday combo set",
    "price": 299,
    "originalPrice": 499,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "royal-gold-white-birthday-celebration-decor-set-img-1",
        "filename": "6a85fa7ba4ab9.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a85fa7ba4ab9.jpg",
        "localPath": "/assets/images/products/6a85fa7ba4ab9.jpg",
        "alt": "Royal Gold & White Birthday Celebration Decor Set"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 103,
    "slug": "it-s-a-boy-shower-dangler-favor-set",
    "sku": null,
    "name": "It's a Boy! Shower Dangler & Favor Set",
    "categoryId": 24,
    "categoryName": "Wel come baby / Its a boy/girl",
    "price": 179,
    "originalPrice": 299,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "it-s-a-boy-shower-dangler-favor-set-img-1",
        "filename": "6a87414a2d922.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a87414a2d922.jpg",
        "localPath": "/assets/images/products/6a87414a2d922.jpg",
        "alt": "It's a Boy! Shower Dangler & Favor Set"
      }
    ],
    "ratingAverage": 5,
    "reviewCount": 1,
    "isFeatured": false
  },
  {
    "id": 21,
    "slug": "orange-celebration-balloons-pack-of-20",
    "sku": null,
    "name": "Orange Celebration Balloons (Pack of 20)",
    "categoryId": 16,
    "categoryName": "Balloons Normal",
    "price": 29,
    "originalPrice": 49,
    "discountPercent": 41,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "orange-celebration-balloons-pack-of-20-img-1",
        "filename": "6a88959189ea1.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88959189ea1.jpeg",
        "localPath": "/assets/images/products/6a88959189ea1.jpeg",
        "alt": "Orange Celebration Balloons (Pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 138,
    "slug": "elegant-groom-to-be-pink-navy-satin-sash",
    "sku": null,
    "name": "Elegant \"Groom to Be\" Pink & Navy Satin Sash",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "elegant-groom-to-be-pink-navy-satin-sash-img-1",
        "filename": "6a8c41f0b2eac.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c41f0b2eac.jpg",
        "localPath": "/assets/images/products/6a8c41f0b2eac.jpg",
        "alt": "Elegant \"Groom to Be\" Pink & Navy Satin Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 113,
    "slug": "sparkle-gold-crown-headband",
    "sku": null,
    "name": "Sparkle Gold Crown Headband",
    "categoryId": 39,
    "categoryName": "Crowns",
    "price": 99,
    "originalPrice": 199,
    "discountPercent": 50,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "sparkle-gold-crown-headband-img-1",
        "filename": "6a8949977520f.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8949977520f.jpg",
        "localPath": "/assets/images/products/6a8949977520f.jpg",
        "alt": "Sparkle Gold Crown Headband"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 147,
    "slug": "mom-to-be-decoration-kit",
    "sku": null,
    "name": "Mom To Be Decoration Kit",
    "categoryId": 21,
    "categoryName": "Mom To be",
    "price": 349,
    "originalPrice": 599,
    "discountPercent": 42,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "mom-to-be-decoration-kit-img-1",
        "filename": "6aa15549943f6.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6aa15549943f6.jpeg",
        "localPath": "/assets/images/products/6aa15549943f6.jpeg",
        "alt": "Mom To Be Decoration Kit"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 167,
    "slug": "traditional-red-gold-floral-hanging-lantern",
    "sku": null,
    "name": "Traditional Red & Gold Floral Hanging Lantern",
    "categoryId": 55,
    "categoryName": "Akash butti",
    "price": 349,
    "originalPrice": 500,
    "discountPercent": 30,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "traditional-red-gold-floral-hanging-lantern-img-1",
        "filename": "6ae9808a9c70f.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae9808a9c70f.jpg",
        "localPath": "/assets/images/products/6ae9808a9c70f.jpg",
        "alt": "Traditional Red & Gold Floral Hanging Lantern"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 12,
    "slug": "happy-birthday-red-gold-paper-banner",
    "sku": null,
    "name": "Happy Birthday Red & Gold Paper Banner",
    "categoryId": 17,
    "categoryName": "Birthday Banners",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "happy-birthday-red-gold-paper-banner-img-1",
        "filename": "6a8881fee3b97.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8881fee3b97.jpeg",
        "localPath": "/assets/images/products/6a8881fee3b97.jpeg",
        "alt": "Happy Birthday Red & Gold Paper Banner"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 108,
    "slug": "royal-blue-metallic-foil-tinsel-fringe-curtain-5ft-x-2-5ft",
    "sku": null,
    "name": "Royal Blue Metallic Foil Tinsel Fringe Curtain (5ft x 2.5ft)",
    "categoryId": 31,
    "categoryName": "Decoration Backdrops/Screen",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "royal-blue-metallic-foil-tinsel-fringe-curtain-5ft-x-2-5ft-img-1",
        "filename": "6a88fded64b2f.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88fded64b2f.jpeg",
        "localPath": "/assets/images/products/6a88fded64b2f.jpeg",
        "alt": "Royal Blue Metallic Foil Tinsel Fringe Curtain (5ft x 2.5ft)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 89,
    "slug": "regal-blue-theme-birthday-celebration-combo",
    "sku": null,
    "name": "Regal Blue Theme Birthday Celebration Combo",
    "categoryId": 53,
    "categoryName": "Happy Birthday combo set",
    "price": 149,
    "originalPrice": 249,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "regal-blue-theme-birthday-celebration-combo-img-1",
        "filename": "6a85fc332aba9.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a85fc332aba9.jpg",
        "localPath": "/assets/images/products/6a85fc332aba9.jpg",
        "alt": "Regal Blue Theme Birthday Celebration Combo"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 158,
    "slug": "traditional-red-decorative-plastic-border-strip-30-2-inches",
    "sku": null,
    "name": "Traditional Red Decorative Plastic Border Strip – 30 × 2 Inches",
    "categoryId": 54,
    "categoryName": "Rangoli Stickers",
    "price": 29,
    "originalPrice": 59,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "traditional-red-decorative-plastic-border-strip-30-2-inches-img-1",
        "filename": "6ae34ade41cd4.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae34ade41cd4.jpeg",
        "localPath": "/assets/images/products/6ae34ade41cd4.jpeg",
        "alt": "Traditional Red Decorative Plastic Border Strip – 30 × 2 Inches"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 139,
    "slug": "royal-yellow-navy-blue-groom-to-be-party-sash",
    "sku": null,
    "name": "Royal Yellow & Navy Blue \"Groom to Be\" Party Sash",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "royal-yellow-navy-blue-groom-to-be-party-sash-img-1",
        "filename": "6a8c428d7b4a0.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c428d7b4a0.jpg",
        "localPath": "/assets/images/products/6a8c428d7b4a0.jpg",
        "alt": "Royal Yellow & Navy Blue \"Groom to Be\" Party Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 171,
    "slug": "apple-scented-tea-light-candles-set-of-10",
    "sku": null,
    "name": "Apple Scented Tea Light Candles (Set of 10)",
    "categoryId": 56,
    "categoryName": "Deepa/Diya",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "apple-scented-tea-light-candles-set-of-10-img-1",
        "filename": "6ae9e468b15f1.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae9e468b15f1.jpeg",
        "localPath": "/assets/images/products/6ae9e468b15f1.jpeg",
        "alt": "Apple Scented Tea Light Candles (Set of 10)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": true
  },
  {
    "id": 28,
    "slug": "dark-green-latex-balloons-pack-of-20",
    "sku": null,
    "name": "Dark Green Latex Balloons (pack of 20)",
    "categoryId": 16,
    "categoryName": "Balloons Normal",
    "price": 29,
    "originalPrice": 49,
    "discountPercent": 41,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "dark-green-latex-balloons-pack-of-20-img-1",
        "filename": "6a889383a8482.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a889383a8482.jpeg",
        "localPath": "/assets/images/products/6a889383a8482.jpeg",
        "alt": "Dark Green Latex Balloons (pack of 20)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 81,
    "slug": "bright-yellow-royal-blue-birthday-boy-satin-party-sash",
    "sku": null,
    "name": "Bright Yellow & Royal Blue \"Birthday Boy\" Satin Party Sash",
    "categoryId": 26,
    "categoryName": "Birthday Sash",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "bright-yellow-royal-blue-birthday-boy-satin-party-sash-img-1",
        "filename": "6a85a237bd204.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a85a237bd204.jpg",
        "localPath": "/assets/images/products/6a85a237bd204.jpg",
        "alt": "Bright Yellow & Royal Blue \"Birthday Boy\" Satin Party Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 114,
    "slug": "crystal-heart-royal-tiara-crown-headband-gold-color",
    "sku": null,
    "name": "Crystal Heart Royal Tiara & Crown Headband(gold color)",
    "categoryId": 39,
    "categoryName": "Crowns",
    "price": 129,
    "originalPrice": 249,
    "discountPercent": 48,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "crystal-heart-royal-tiara-crown-headband-gold-color-img-1",
        "filename": "6a894f5797b8e.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a894f5797b8e.jpg",
        "localPath": "/assets/images/products/6a894f5797b8e.jpg",
        "alt": "Crystal Heart Royal Tiara & Crown Headband(gold color)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 165,
    "slug": "traditional-goddess-lakshmi-yellow-paper-lantern-12-inch",
    "sku": null,
    "name": "Traditional Goddess Lakshmi Yellow Paper Lantern (12-Inch)",
    "categoryId": 55,
    "categoryName": "Akash butti",
    "price": 299,
    "originalPrice": 400,
    "discountPercent": 25,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "traditional-goddess-lakshmi-yellow-paper-lantern-12-inch-img-1",
        "filename": "6ae97d04a9fee.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae97d04a9fee.jpg",
        "localPath": "/assets/images/products/6ae97d04a9fee.jpg",
        "alt": "Traditional Goddess Lakshmi Yellow Paper Lantern (12-Inch)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 35,
    "slug": "silver-metallic-balloons-pack-of-20",
    "sku": null,
    "name": "Silver Metallic Balloons (Pack of 20 )",
    "categoryId": 12,
    "categoryName": "Balloons Metallic",
    "price": 39,
    "originalPrice": 79,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "silver-metallic-balloons-pack-of-20-img-1",
        "filename": "6a889111e5e58.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a889111e5e58.jpeg",
        "localPath": "/assets/images/products/6a889111e5e58.jpeg",
        "alt": "Silver Metallic Balloons (Pack of 20 )"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 90,
    "slug": "royal-purple-gold-birthday-party-decoration-kit",
    "sku": null,
    "name": "Royal Purple & Gold Birthday Party Decoration Kit",
    "categoryId": 53,
    "categoryName": "Happy Birthday combo set",
    "price": 149,
    "originalPrice": 249,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "royal-purple-gold-birthday-party-decoration-kit-img-1",
        "filename": "6a85fd5706b56.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a85fd5706b56.jpg",
        "localPath": "/assets/images/products/6a85fd5706b56.jpg",
        "alt": "Royal Purple & Gold Birthday Party Decoration Kit"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 140,
    "slug": "red-happy-anniversary-foil-alphabet-balloon-banner-set-16-inch",
    "sku": null,
    "name": "Red \"HAPPY ANNIVERSARY\" Foil Alphabet Balloon Banner Set (16-Inch)",
    "categoryId": 18,
    "categoryName": "Anniversary Banners",
    "price": 139,
    "originalPrice": 229,
    "discountPercent": 39,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "red-happy-anniversary-foil-alphabet-balloon-banner-set-16-inch-img-1",
        "filename": "6a8c964677125.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c964677125.jpeg",
        "localPath": "/assets/images/products/6a8c964677125.jpeg",
        "alt": "Red \"HAPPY ANNIVERSARY\" Foil Alphabet Balloon Banner Set (16-Inch)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 104,
    "slug": "it-s-a-girl-theme-baby-shower-welcome-baby-wall-decoration-cutouts",
    "sku": null,
    "name": "It's A Girl\" Theme Baby Shower & Welcome Baby Wall Decoration Cutouts",
    "categoryId": 24,
    "categoryName": "Wel come baby / Its a boy/girl",
    "price": 179,
    "originalPrice": 299,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "it-s-a-girl-theme-baby-shower-welcome-baby-wall-decoration-cutouts-img-1",
        "filename": "6a874250c2d36.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a874250c2d36.jpg",
        "localPath": "/assets/images/products/6a874250c2d36.jpg",
        "alt": "It's A Girl\" Theme Baby Shower & Welcome Baby Wall Decoration Cutouts"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 50,
    "slug": "16-inch-premium-metallic-gold-letter-b-foil-balloon",
    "sku": null,
    "name": "16-Inch Premium Metallic Gold Letter \"B\" Foil Balloon",
    "categoryId": 30,
    "categoryName": "Alphabets Foil Balloons",
    "price": 19,
    "originalPrice": 39,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "16-inch-premium-metallic-gold-letter-b-foil-balloon-img-1",
        "filename": "6a888bfe8e358.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a888bfe8e358.jpeg",
        "localPath": "/assets/images/products/6a888bfe8e358.jpeg",
        "alt": "16-Inch Premium Metallic Gold Letter \"B\" Foil Balloon"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 32,
    "slug": "mix-color-latex-balloons-pack-of-20",
    "sku": null,
    "name": "Mix Color Latex Balloons ( Pack of 20 )",
    "categoryId": 16,
    "categoryName": "Balloons Normal",
    "price": 29,
    "originalPrice": 49,
    "discountPercent": 41,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "mix-color-latex-balloons-pack-of-20-img-1",
        "filename": "6a8891cb0a4ef.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8891cb0a4ef.jpeg",
        "localPath": "/assets/images/products/6a8891cb0a4ef.jpeg",
        "alt": "Mix Color Latex Balloons ( Pack of 20 )"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 97,
    "slug": "safari-wild-one-birthday-decorations-jungle-balloon-garland-kit",
    "sku": null,
    "name": "Safari Wild One Birthday Decorations – Jungle Balloon Garland Kit",
    "categoryId": 53,
    "categoryName": "Happy Birthday combo set",
    "price": 349,
    "originalPrice": 499,
    "discountPercent": 30,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "safari-wild-one-birthday-decorations-jungle-balloon-garland-kit-img-1",
        "filename": "6a86b4ef74793.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a86b4ef74793.jpg",
        "localPath": "/assets/images/products/6a86b4ef74793.jpg",
        "alt": "Safari Wild One Birthday Decorations – Jungle Balloon Garland Kit"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 152,
    "slug": "balloon-decorating-strip-tape",
    "sku": null,
    "name": "Balloon Decorating Strip Tape",
    "categoryId": 35,
    "categoryName": "Arch Tape",
    "price": 29,
    "originalPrice": 49,
    "discountPercent": 41,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "balloon-decorating-strip-tape-img-1",
        "filename": "6acb6f6c9d793.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6acb6f6c9d793.jpg",
        "localPath": "/assets/images/products/6acb6f6c9d793.jpg",
        "alt": "Balloon Decorating Strip Tape"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 93,
    "slug": "haldi-ceremony-decoration-kit",
    "sku": null,
    "name": "Haldi Ceremony Decoration Kit",
    "categoryId": 23,
    "categoryName": "Haladi Ceremony",
    "price": 299,
    "originalPrice": 499,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "haldi-ceremony-decoration-kit-img-1",
        "filename": "6a86613f0590c.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a86613f0590c.jpg",
        "localPath": "/assets/images/products/6a86613f0590c.jpg",
        "alt": "Haldi Ceremony Decoration Kit"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 135,
    "slug": "royal-red-gold-groom-to-be-satin-party-sash",
    "sku": null,
    "name": "Royal Red & Gold \"Groom to Be\" Satin Party Sash",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "royal-red-gold-groom-to-be-satin-party-sash-img-1",
        "filename": "6a8c3f6be20bb.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c3f6be20bb.jpg",
        "localPath": "/assets/images/products/6a8c3f6be20bb.jpg",
        "alt": "Royal Red & Gold \"Groom to Be\" Satin Party Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 145,
    "slug": "black-gold-groom-to-be-party-decoration",
    "sku": null,
    "name": "Black & Gold \"Groom to Be\" Party Decoration",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 99,
    "originalPrice": 199,
    "discountPercent": 50,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "black-gold-groom-to-be-party-decoration-img-1",
        "filename": "6a9193ae1bfd1.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a9193ae1bfd1.jpeg",
        "localPath": "/assets/images/products/6a9193ae1bfd1.jpeg",
        "alt": "Black & Gold \"Groom to Be\" Party Decoration"
      }
    ],
    "ratingAverage": 5,
    "reviewCount": 1,
    "isFeatured": false
  },
  {
    "id": 39,
    "slug": "premium-gold-number-1-foil-balloon-16-inch",
    "sku": null,
    "name": "Premium Gold Number 1 Foil Balloon - 16-Inch",
    "categoryId": 29,
    "categoryName": "Number Foil balloon",
    "price": 19,
    "originalPrice": 29,
    "discountPercent": 34,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "premium-gold-number-1-foil-balloon-16-inch-img-1",
        "filename": "6a88902c5841a.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a88902c5841a.jpeg",
        "localPath": "/assets/images/products/6a88902c5841a.jpeg",
        "alt": "Premium Gold Number 1 Foil Balloon - 16-Inch"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 130,
    "slug": "elegant-black-white-bride-to-be-satin-sash",
    "sku": null,
    "name": "Elegant Black & White \"Bride To Be\" Satin Sash",
    "categoryId": 20,
    "categoryName": "Bride / Groom To Be",
    "price": 49,
    "originalPrice": 99,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "elegant-black-white-bride-to-be-satin-sash-img-1",
        "filename": "6a8c3d69c1f44.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c3d69c1f44.jpg",
        "localPath": "/assets/images/products/6a8c3d69c1f44.jpg",
        "alt": "Elegant Black & White \"Bride To Be\" Satin Sash"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 141,
    "slug": "gold-happy-anniversary-foil-alphabet-balloon-banner-set-16-inch",
    "sku": null,
    "name": "Gold \"HAPPY ANNIVERSARY\" Foil Alphabet Balloon Banner Set (16-Inch)",
    "categoryId": 18,
    "categoryName": "Anniversary Banners",
    "price": 139,
    "originalPrice": 229,
    "discountPercent": 39,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "gold-happy-anniversary-foil-alphabet-balloon-banner-set-16-inch-img-1",
        "filename": "6a8c96a257310.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6a8c96a257310.jpeg",
        "localPath": "/assets/images/products/6a8c96a257310.jpeg",
        "alt": "Gold \"HAPPY ANNIVERSARY\" Foil Alphabet Balloon Banner Set (16-Inch)"
      }
    ],
    "ratingAverage": 5,
    "reviewCount": 1,
    "isFeatured": false
  },
  {
    "id": 115,
    "slug": "imperial-gold-crown",
    "sku": null,
    "name": "Imperial Gold Crown",
    "categoryId": 39,
    "categoryName": "Crowns",
    "price": 69,
    "originalPrice": 149,
    "discountPercent": 54,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "imperial-gold-crown-img-1",
        "filename": "6a89a5f25576d.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a89a5f25576d.jpg",
        "localPath": "/assets/images/products/6a89a5f25576d.jpg",
        "alt": "Imperial Gold Crown"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 91,
    "slug": "black-and-gold-birthday-party-decoration-set",
    "sku": null,
    "name": "Black and Gold Birthday Party Decoration Set",
    "categoryId": 53,
    "categoryName": "Happy Birthday combo set",
    "price": 149,
    "originalPrice": 249,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "black-and-gold-birthday-party-decoration-set-img-1",
        "filename": "6a85fe932449f.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a85fe932449f.jpg",
        "localPath": "/assets/images/products/6a85fe932449f.jpg",
        "alt": "Black and Gold Birthday Party Decoration Set"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 96,
    "slug": "party-magical-unicorn-theme-kids-birthday-combo-set",
    "sku": null,
    "name": "Party Magical Unicorn Theme Kids Birthday Combo Set",
    "categoryId": 53,
    "categoryName": "Happy Birthday combo set",
    "price": 299,
    "originalPrice": 499,
    "discountPercent": 40,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "party-magical-unicorn-theme-kids-birthday-combo-set-img-1",
        "filename": "6a86a08625f34.jpg",
        "originalUrl": "https://decornxt.com/uploads/products/6a86a08625f34.jpg",
        "localPath": "/assets/images/products/6a86a08625f34.jpg",
        "alt": "Party Magical Unicorn Theme Kids Birthday Combo Set"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  },
  {
    "id": 153,
    "slug": "traditional-border-rangoli-sticker-30-x-2-inches",
    "sku": null,
    "name": "Traditional Border Rangoli Sticker (30 x 2 Inches)",
    "categoryId": 54,
    "categoryName": "Rangoli Stickers",
    "price": 29,
    "originalPrice": 59,
    "discountPercent": 51,
    "inStock": true,
    "stock": null,
    "shortDescription": null,
    "descriptionBullets": null,
    "deliveryEstimate": null,
    "images": [
      {
        "id": "traditional-border-rangoli-sticker-30-x-2-inches-img-1",
        "filename": "6ae34330b1995.jpeg",
        "originalUrl": "https://decornxt.com/uploads/products/6ae34330b1995.jpeg",
        "localPath": "/assets/images/products/6ae34330b1995.jpeg",
        "alt": "Traditional Border Rangoli Sticker (30 x 2 Inches)"
      }
    ],
    "ratingAverage": null,
    "reviewCount": 0,
    "isFeatured": false
  }
];
