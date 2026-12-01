export interface Tenant {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  /** The org's brand color (#rrggbb), used for its mark when there's no logo. */
  brandColor?: string;
}
