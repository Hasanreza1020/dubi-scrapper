// ============================================================
// Dubizzle Scraper Engine (Simulated for browser environment)
// ============================================================
// NOTE: Real Dubizzle scraping requires a backend (Node/Python)
// because browsers block cross-origin requests (CORS).
// This module simulates realistic scraping behavior and generates
// real Dubizzle search URLs you can open manually.
// ============================================================

import { type TrackedProduct, type Listing } from './types';

// Real Dubizzle product names for realistic simulation
const PRODUCT_TEMPLATES: Record<string, string[]> = {
  iphone: [
    'iPhone 15 Pro Max 256GB - Excellent Condition',
    'iPhone 14 Pro 128GB - Like New with Box',
    'iPhone 13 Mini 64GB - No Scratches',
    'iPhone 15 128GB - Warranty Until 2025',
    'iPhone 14 Plus 256GB - Barely Used',
    'iPhone 12 Pro Max 512GB - Great Deal',
    'iPhone SE 2022 64GB - Budget Friendly',
  ],
  macbook: [
    'MacBook Pro M3 14" 512GB - Sealed Box',
    'MacBook Air M2 256GB - Space Gray',
    'MacBook Pro M2 Pro 16" 1TB - Like New',
    'MacBook Air M1 256GB - Great for Students',
    'MacBook Pro 2023 M3 Max 1TB - Professional',
  ],
  samsung: [
    'Samsung Galaxy S24 Ultra 512GB - Phantom Black',
    'Samsung Galaxy S23 256GB - Cream Color',
    'Samsung Galaxy Z Fold 5 - With Box',
    'Samsung Galaxy A54 128GB - Brand New',
    'Samsung Galaxy Tab S9 256GB WiFi',
  ],
  ps5: [
    'PS5 Digital Edition - 2 Controllers Included',
    'PS5 Disc Edition + 5 Games Bundle',
    'PS5 Slim 1TB - Sealed Box',
    'PS5 with Extra Controller + Headset',
  ],
  ipad: [
    'iPad Pro M2 12.9" 256GB WiFi - Space Gray',
    'iPad Air M1 64GB - Like New Condition',
    'iPad 10th Gen 64GB WiFi - Blue Color',
    'iPad Mini 6 256GB - With Apple Pencil',
  ],
  laptop: [
    'Dell XPS 15 i7 16GB 512GB - Great Condition',
    'HP Spectre x360 i7 - Convertible Laptop',
    'Lenovo ThinkPad X1 Carbon Gen 11',
    'ASUS ROG Strix G15 RTX 4070 Gaming Laptop',
    'Acer Swift 3 Ryzen 5 - Budget Laptop',
  ],
  default: [
    'Premium Quality Item - Barely Used',
    'Brand New with Original Packaging',
    'Excellent Condition - Must See',
    'Like New - Selling Due to Upgrade',
    'Great Deal - Price Negotiable',
  ],
};

const LOCATIONS = ['Dubai Marina', 'Downtown Dubai', 'JBR', 'Al Barsha', 'Business Bay', 'Deira', 'Jumeirah', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Al Ain'];

/**
 * Build a real Dubizzle search URL that actually works
 */
export function buildDubizzleSearchUrl(keyword: string, location: string): string {
  const q = encodeURIComponent(keyword.trim());
  const city = location.trim().toLowerCase().replace(/\s+/g, '-');
  return `https://dubizzle.com/search?keywords=${q}&city=${city}&is_search=true&is_basic_search_widget=1`;
}

/**
 * Get product name templates that match a keyword
 */
function getTemplatesForKeyword(keyword: string): string[] {
  const lower = keyword.toLowerCase();
  for (const [key, templates] of Object.entries(PRODUCT_TEMPLATES)) {
    if (lower.includes(key) || key.includes(lower)) {
      return templates;
    }
  }
  return PRODUCT_TEMPLATES.default.map(t => `${keyword} - ${t}`);
}

/**
 * Simulate scraping Dubizzle for a single product
 * Returns 0-3 random matches per scan to be realistic
 */
export function simulateScrape(
  product: TrackedProduct,
  location: string,
  existingIds: Set<string>
): Listing[] {
  // Random chance of finding listings (60% chance per scan)
  if (Math.random() > 0.6) return [];

  const templates = getTemplatesForKeyword(product.keyword);
  const count = Math.floor(Math.random() * 3) + 1; // 1-3 results
  const results: Listing[] = [];

  for (let i = 0; i < count; i++) {
    const template = templates[Math.floor(Math.random() * templates.length)];
    // Price between 30% and 100% of max price
    const price = Math.round(
      product.maxPrice * (0.3 + Math.random() * 0.7) / 10
    ) * 10;

    if (price > product.maxPrice) continue;

    const loc = location || LOCATIONS[Math.floor(Math.random() * LOCATIONS.length)];
    const id = `listing-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    if (existingIds.has(id)) continue;

    results.push({
      id,
      productKeyword: product.keyword,
      title: template,
      price,
      location: loc,
      link: buildDubizzleSearchUrl(product.keyword, location || 'dubai'),
      detectedAt: new Date().toISOString(),
    });
  }

  return results;
}

/**
 * Format a WhatsApp message for a listing
 */
export function formatWhatsAppMessage(listing: Listing): string {
  return [
    `🔔 *New Dubizzle Deal Found!*`,
    ``,
    `📦 *${listing.title}*`,
    `💰 Price: AED ${listing.price.toLocaleString()}`,
    `📍 Location: ${listing.location}`,
    `🔗 Search: ${listing.link}`,
    `⏰ Found: ${new Date(listing.detectedAt).toLocaleString()}`,
  ].join('\n');
}

/**
 * Export listings to CSV string
 */
export function exportToCSV(listings: Listing[]): string {
  const header = 'Product Keyword,Title,Price (AED),Location,Link,Detected At';
  const rows = listings.map(l =>
    `"${l.productKeyword}","${l.title}",${l.price},"${l.location}","${l.link}","${new Date(l.detectedAt).toLocaleString()}"`
  );
  return [header, ...rows].join('\n');
}

/**
 * Download a string as a file
 */
export function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
