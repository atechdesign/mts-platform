export interface News {
  readonly id: number;
  readonly cover_image: string;
  readonly title_la: string;
  readonly title_en: string;
  readonly content_la: string;
  readonly content_en: string;
  readonly publish: boolean;
  readonly publish_on: Date;
  readonly created_at: Date;
  readonly updated_at: Date;
}

export interface PortalHero {
  readonly title_lo?: string | null;
  readonly title_en?: string | null;
  readonly subtitle_lo?: string | null;
  readonly subtitle_en?: string | null;
  readonly cta_lo?: string | null;
  readonly cta_en?: string | null;
  readonly cta_link?: string | null;
}

export interface PortalLocalizedFeature {
  readonly lo?: string | null;
  readonly en?: string | null;
}

export interface PortalAbout {
  readonly title_lo?: string | null;
  readonly title_en?: string | null;
  readonly body_lo?: string | null;
  readonly body_en?: string | null;
  readonly features?: readonly PortalLocalizedFeature[] | null;
}

export interface PortalContact {
  readonly org_lo?: string | null;
  readonly org_en?: string | null;
  readonly address_lo?: string | null;
  readonly address_en?: string | null;
  readonly phone?: string | null;
  readonly email?: string | null;
  readonly hours?: string | null;
}

export interface PortalSocial {
  readonly facebook?: string | null;
  readonly line?: string | null;
  readonly youtube?: string | null;
}

export interface PortalStats {
  readonly active_permits?: number | string | null;
  readonly companies_count?: number | string | null;
  readonly provinces_covered?: number | string | null;
  readonly annual_revenue_kip?: number | string | null;
}

export interface Portal {
  readonly id?: number;
  readonly client_count?: string | null;
  readonly service_count?: string | null;
  readonly online_support?: string | null;
  readonly hero?: PortalHero | null;
  readonly about?: PortalAbout | null;
  readonly contact?: PortalContact | null;
  readonly social?: PortalSocial | null;
  readonly stats?: PortalStats | null;
  readonly created_at?: Date | string | null;
  readonly updated_at?: Date | string | null;
}
