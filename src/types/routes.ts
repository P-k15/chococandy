/** Route configuration and navigation link descriptor types */
export type RouteLayoutKind = 'storefront' | 'auth' | 'splash';

export interface NavItem {
  readonly id: string;
  readonly label: string;
  readonly to: string;
  readonly iconClass: string;
  readonly exact?: boolean;
}

export interface RouteMeta {
  readonly path: string;
  readonly legacyPath?: string;
  readonly title: string;
  readonly layout: RouteLayoutKind;
  readonly authRequired: boolean;
  readonly description: string;
}
