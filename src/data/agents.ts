// Advisor shapes only. Advisors come from the API (AdvisorProfile); the built-in demo advisors were removed.
export interface AgentListing {
  id: number;
  title: string;
  price: string;
  location: string;
  type: string;
  beds: number;
  image: string;
}

export type AgentSubscriptionTier = "FREE_VERIFIED" | "CITY_SPOTLIGHT" | "PRO_ADVISOR";

export interface Agent {
  id: string;
  slug?: string;
  name: string;
  role: string;
  agency: string;
  reraId: string;
  /** Advisor said they are RERA registered: only then is the RERA tag shown. */
  reraRegistered?: boolean;
  avatar: string;
  coverImage?: string;
  city: string;
  cityName?: string;
  /** ISO country of the advisor; missing = India. */
  countryCode?: string | null;
  area: string;
  primaryArea?: string;
  experience: string;
  experienceYears?: number;
  tours: string;
  listingsCount: number;
  rating: string;
  reviewsCount: number;
  focus: string;
  phone: string;
  email: string;
  badge: "Top Rated" | "Premier Agent" | "Top Producer" | "Super Agent" | "Fast Responder";
  services: string[];
  languages: string[];
  bio: string;
  responseTime: string;
  responseTimeText?: string;
  featuredOrder?: number;
  isBoosted?: boolean;
  featuredListings: AgentListing[];
  reviews: {
    author: string;
    date: string;
    rating: number;
    comment: string;
  }[];
  subscriptionTier: AgentSubscriptionTier;
  isHomepageFeatured: boolean;
}
