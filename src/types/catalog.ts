/** Product catalog, category, and review types grounded in REA evidence */
export interface Category {
  readonly id: number;
  readonly name: string;
  readonly itemCount: number;
  readonly imagePath: string | null;
  readonly originalImageUrl: string | null;
  readonly slug?: string;
}

export interface ProductImage {
  readonly id: string;
  readonly filename: string;
  readonly originalUrl: string;
  readonly localPath: string | null;
  readonly alt: string;
}

export interface ProductReview {
  readonly id: string;
  readonly authorName: string;
  readonly rating: number;
  readonly comment: string;
  readonly createdAt: string;
}

export interface Product {
  /** Null when unavailable in card HTML (observed on Out of Stock items). */
  readonly id: number | null;
  readonly slug: string;
  /** Observed on product_detail.php; null for cards not individually opened. */
  readonly sku: string | null;
  readonly name: string;
  readonly categoryId: number;
  readonly categoryName: string;
  readonly price: number;
  readonly originalPrice: number | null;
  readonly discountPercent: number | null;
  readonly inStock: boolean;
  /** Exact stock unit count when observed (e.g. 5 on detail, 0 on Out of Stock), null otherwise. */
  readonly stock: number | null;
  readonly shortDescription: string | null;
  readonly descriptionBullets: readonly string[] | null;
  readonly deliveryEstimate: string | null;
  readonly images: readonly ProductImage[];
  readonly ratingAverage: number | null;
  readonly reviewCount: number;
  readonly isFeatured: boolean;
  readonly backendId?: string;
  readonly categorySlug?: string | null;
  readonly description?: string | null;
  readonly specifications?: readonly {
    readonly id: string;
    readonly name: string;
    readonly value: string;
    readonly displayOrder: number;
  }[];
}

export interface CatalogFilterParams {
  readonly categoryId?: number;
  readonly search?: string;
  readonly featuredOnly?: boolean;
}
