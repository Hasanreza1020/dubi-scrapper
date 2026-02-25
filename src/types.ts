// ============================================================
// Type definitions for Dubizzle Scraper Dashboard
// ============================================================

/** A single product to track — each has its own keyword and max price */
export interface TrackedProduct {
  id: string;
  keyword: string;
  maxPrice: number;
  enabled: boolean;
}

/** A matched listing found by the scraper */
export interface Listing {
  id: string;
  productKeyword: string;
  title: string;
  price: number;
  location: string;
  link: string;
  detectedAt: string;
  imageUrl?: string;
}

/** Global scraper configuration */
export interface ScraperConfig {
  location: string;
  whatsappNumber: string;
  checkIntervalMinutes: number;
  twilioSid: string;
  twilioAuth: string;
  twilioWhatsappFrom: string;
}

/** Activity log entry */
export interface ActivityLog {
  id: string;
  timestamp: string;
  type: 'scan' | 'match' | 'whatsapp' | 'error' | 'info';
  message: string;
  productKeyword?: string;
}

/** Scraper runtime status */
export type ScraperStatus = 'idle' | 'running' | 'scanning';
