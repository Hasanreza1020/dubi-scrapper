import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Plus, Trash2, Play, Square, Download, ExternalLink,
  Search, Bell, Activity, Settings, BarChart3, Wifi, WifiOff,
  ChevronDown, ChevronUp, MessageCircle, MapPin,
  Package, DollarSign, AlertTriangle, CheckCircle, Info,
  Eye, EyeOff
} from 'lucide-react';
import type { TrackedProduct, Listing, ScraperConfig, ActivityLog, ScraperStatus } from './types';
import { simulateScrape, buildDubizzleSearchUrl, exportToCSV, downloadFile, formatWhatsAppMessage } from './scraper';

// ============================================================
// Dubizzle Scraper Dashboard — Multi-Product Tracker
// ============================================================

type Tab = 'dashboard' | 'products' | 'settings';

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' + formatTime(iso);
}

const LOG_ICONS: Record<ActivityLog['type'], typeof Search> = {
  scan: Search,
  match: CheckCircle,
  whatsapp: MessageCircle,
  error: AlertTriangle,
  info: Info,
};
const LOG_COLORS: Record<ActivityLog['type'], string> = {
  scan: 'text-blue-400',
  match: 'text-emerald-400',
  whatsapp: 'text-green-400',
  error: 'text-red-400',
  info: 'text-slate-400',
};

// ============================================================
// MAIN APP COMPONENT
// ============================================================
export function App() {
  // --- Products ---
  const [products, setProducts] = useState<TrackedProduct[]>([
    { id: generateId(), keyword: 'iPhone 15', maxPrice: 3000, enabled: true },
    { id: generateId(), keyword: 'MacBook Pro', maxPrice: 8000, enabled: true },
  ]);

  // --- Config ---
  const [config, setConfig] = useState<ScraperConfig>({
    location: 'Dubai',
    whatsappNumber: '',
    checkIntervalMinutes: 5,
    twilioSid: '',
    twilioAuth: '',
    twilioWhatsappFrom: '',
  });

  // --- Runtime state ---
  const [status, setStatus] = useState<ScraperStatus>('idle');
  const [listings, setListings] = useState<Listing[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [scanCount, setScanCount] = useState(0);
  const [whatsappCount, setWhatsappCount] = useState(0);
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');

  // --- Refs ---
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const existingIdsRef = useRef<Set<string>>(new Set());
  const listingsRef = useRef<Listing[]>([]);

  // Keep ref in sync
  useEffect(() => {
    listingsRef.current = listings;
    listings.forEach(l => existingIdsRef.current.add(l.id));
  }, [listings]);

  // --- Add log ---
  const addLog = useCallback((type: ActivityLog['type'], message: string, productKeyword?: string) => {
    setLogs(prev => [{
      id: generateId(),
      timestamp: new Date().toISOString(),
      type,
      message,
      productKeyword,
    }, ...prev].slice(0, 200));
  }, []);

  // --- Run one scan cycle ---
  const runScan = useCallback(() => {
    setStatus('scanning');
    setScanCount(c => c + 1);

    const enabledProducts = products.filter(p => p.enabled && p.keyword.trim());
    if (enabledProducts.length === 0) {
      addLog('info', 'No enabled products to scan');
      setStatus('running');
      return;
    }

    addLog('scan', `Scanning ${enabledProducts.length} product(s) on Dubizzle...`);

    // Simulate a small delay for realism
    setTimeout(() => {
      let totalNew = 0;

      enabledProducts.forEach(product => {
        const found = simulateScrape(product, config.location, existingIdsRef.current);
        if (found.length > 0) {
          totalNew += found.length;
          setListings(prev => [...found, ...prev]);
          found.forEach(l => {
            addLog('match', `Found: ${l.title} — AED ${l.price.toLocaleString()}`, product.keyword);
            // Simulate WhatsApp notification
            if (config.whatsappNumber.trim()) {
              const msg = formatWhatsAppMessage(l);
              addLog('whatsapp', `WhatsApp sent to ${config.whatsappNumber}: ${l.title}`, product.keyword);
              setWhatsappCount(c => c + 1);
              // In a real app, this would call the Twilio API via a backend
              console.log('WhatsApp message:', msg);
            }
          });
        }
      });

      if (totalNew === 0) {
        addLog('info', 'No new listings found in this scan');
      }

      setStatus('running');
    }, 1500 + Math.random() * 1000);
  }, [products, config.location, config.whatsappNumber, addLog]);

  // --- Start / Stop ---
  const handleStart = useCallback(() => {
    const enabledProducts = products.filter(p => p.enabled && p.keyword.trim());
    if (enabledProducts.length === 0) {
      addLog('error', 'Add at least one enabled product before starting');
      return;
    }
    setStatus('running');
    addLog('info', `Scraper started — checking every ${config.checkIntervalMinutes} minute(s)`);
    // Run immediately
    setTimeout(() => runScan(), 500);
    // Then at interval (use seconds in demo for faster feedback, real would be minutes)
    const ms = Math.max(config.checkIntervalMinutes * 1000 * 10, 10000); // 10x seconds for demo, min 10s
    intervalRef.current = setInterval(runScan, ms);
  }, [products, config.checkIntervalMinutes, addLog, runScan]);

  const handleStop = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setStatus('idle');
    addLog('info', 'Scraper stopped');
  }, [addLog]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  // --- Product CRUD ---
  const addProduct = () => {
    setProducts(prev => [...prev, {
      id: generateId(),
      keyword: '',
      maxPrice: 5000,
      enabled: true,
    }]);
  };

  const updateProduct = (id: string, updates: Partial<TrackedProduct>) => {
    setProducts(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
  };

  const removeProduct = (id: string) => {
    setProducts(prev => prev.filter(p => p.id !== id));
  };

  const updateConfig = (updates: Partial<ScraperConfig>) => {
    setConfig(prev => ({ ...prev, ...updates }));
  };

  // --- Export CSV ---
  const handleExportCSV = () => {
    if (listings.length === 0) return;
    const csv = exportToCSV(listings);
    downloadFile(csv, `dubizzle-listings-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv');
    addLog('info', `Exported ${listings.length} listings to CSV`);
  };

  // --- Stats ---
  const enabledCount = products.filter(p => p.enabled).length;
  const lowestPrice = listings.length > 0 ? Math.min(...listings.map(l => l.price)) : 0;
  const isRunning = status !== 'idle';

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* ---- HEADER ---- */}
      <header className="bg-gray-900 border-b border-gray-800 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center">
              <Search className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">Dubizzle Scraper</h1>
              <p className="text-[11px] text-gray-500 leading-tight">Multi-Product Tracker & WhatsApp Alerts</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Status Badge */}
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${
              status === 'scanning'
                ? 'bg-amber-500/20 text-amber-400 animate-pulse'
                : status === 'running'
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'bg-gray-800 text-gray-400'
            }`}>
              {status === 'idle' ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
              {status === 'scanning' ? 'Scanning...' : status === 'running' ? 'Running' : 'Idle'}
            </div>

            {/* Start / Stop */}
            {!isRunning ? (
              <button
                onClick={handleStart}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors"
              >
                <Play className="w-4 h-4" /> Start Scraper
              </button>
            ) : (
              <button
                onClick={handleStop}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-semibold transition-colors"
              >
                <Square className="w-4 h-4" /> Stop Scraper
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1">
          {([
            { key: 'dashboard', label: 'Dashboard', icon: BarChart3 },
            { key: 'products', label: 'Products', icon: Package },
            { key: 'settings', label: 'Settings', icon: Settings },
          ] as { key: Tab; label: string; icon: typeof Search }[]).map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.key
                  ? 'border-orange-500 text-orange-400'
                  : 'border-transparent text-gray-400 hover:text-gray-200'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              {tab.key === 'products' && (
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-gray-800 text-[10px] text-gray-400">{products.length}</span>
              )}
            </button>
          ))}
        </div>
      </header>

      {/* ---- MAIN CONTENT ---- */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* ====================== DASHBOARD TAB ====================== */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Stats Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <StatCard icon={Package} label="Tracked Products" value={enabledCount} color="blue" />
              <StatCard icon={Search} label="Scan Cycles" value={scanCount} color="purple" />
              <StatCard icon={Bell} label="Listings Found" value={listings.length} color="emerald" />
              <StatCard icon={MessageCircle} label="WhatsApp Alerts" value={whatsappCount} color="green" />
            </div>

            {/* Two-column: Listings + Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Listings Table — 2/3 */}
              <div className="lg:col-span-2">
                <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
                    <div className="flex items-center gap-2">
                      <Search className="w-4 h-4 text-orange-400" />
                      <h2 className="font-semibold text-sm">Matched Listings</h2>
                      <span className="text-xs text-gray-500">({listings.length})</span>
                    </div>
                    <button
                      onClick={handleExportCSV}
                      disabled={listings.length === 0}
                      className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </button>
                  </div>

                  {listings.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-gray-500">
                      <Search className="w-10 h-10 mb-3 text-gray-700" />
                      <p className="text-sm font-medium">No listings found yet</p>
                      <p className="text-xs text-gray-600 mt-1">Start the scraper to find deals</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-800/50 sticky top-0">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Product</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Price</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider hidden sm:table-cell">Location</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider hidden md:table-cell">Detected</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Link</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-800/50">
                          {listings.map((listing, i) => (
                            <tr
                              key={listing.id}
                              className={`hover:bg-gray-800/30 transition-colors ${i === 0 ? 'animate-highlight' : ''}`}
                            >
                              <td className="px-4 py-3">
                                <div className="font-medium text-white text-sm leading-snug max-w-xs truncate">{listing.title}</div>
                                <div className="text-[11px] text-gray-500 mt-0.5">{listing.productKeyword}</div>
                              </td>
                              <td className="px-4 py-3">
                                <span className="font-semibold text-emerald-400">AED {listing.price.toLocaleString()}</span>
                              </td>
                              <td className="px-4 py-3 text-gray-400 hidden sm:table-cell">
                                <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{listing.location}</span>
                              </td>
                              <td className="px-4 py-3 text-gray-500 text-xs hidden md:table-cell">{formatDate(listing.detectedAt)}</td>
                              <td className="px-4 py-3">
                                <a
                                  href={listing.link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1 text-orange-400 hover:text-orange-300 text-xs font-medium transition-colors"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" /> Search
                                </a>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* Activity Log — 1/3 */}
              <div className="lg:col-span-1">
                <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
                  <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-800">
                    <Activity className="w-4 h-4 text-orange-400" />
                    <h2 className="font-semibold text-sm">Activity Log</h2>
                  </div>

                  {logs.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-gray-500">
                      <Activity className="w-8 h-8 mb-2 text-gray-700" />
                      <p className="text-xs">No activity yet</p>
                    </div>
                  ) : (
                    <div className="max-h-[520px] overflow-y-auto divide-y divide-gray-800/40">
                      {logs.slice(0, 50).map(log => {
                        const Icon = LOG_ICONS[log.type];
                        return (
                          <div key={log.id} className="px-4 py-3 flex gap-3 hover:bg-gray-800/20">
                            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${LOG_COLORS[log.type]}`} />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-gray-300 leading-relaxed break-words">{log.message}</p>
                              <p className="text-[10px] text-gray-600 mt-0.5">{formatTime(log.timestamp)}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Lowest Price Banner */}
            {listings.length > 0 && (
              <div className="bg-gradient-to-r from-emerald-500/10 to-green-500/10 border border-emerald-500/20 rounded-xl px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <DollarSign className="w-6 h-6 text-emerald-400" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-400">Best Deal Found</p>
                    <p className="text-xs text-gray-400">Lowest price across all tracked products</p>
                  </div>
                </div>
                <p className="text-2xl font-bold text-emerald-400">AED {lowestPrice.toLocaleString()}</p>
              </div>
            )}
          </div>
        )}

        {/* ====================== PRODUCTS TAB ====================== */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">Tracked Products</h2>
                <p className="text-sm text-gray-400 mt-0.5">Add each product with its own keyword and maximum price</p>
              </div>
              <button
                onClick={addProduct}
                disabled={isRunning}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:bg-gray-700 disabled:text-gray-500 text-white text-sm font-semibold transition-colors"
              >
                <Plus className="w-4 h-4" /> Add Product
              </button>
            </div>

            {isRunning && (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg px-4 py-3 flex items-center gap-2 text-sm text-amber-400">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Stop the scraper to edit products
              </div>
            )}

            {products.length === 0 ? (
              <div className="bg-gray-900 border border-gray-800 rounded-xl flex flex-col items-center justify-center py-16">
                <Package className="w-12 h-12 text-gray-700 mb-3" />
                <p className="text-gray-400 font-medium">No products added</p>
                <p className="text-gray-600 text-sm mt-1">Click "Add Product" to start tracking</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {products.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    index={idx}
                    disabled={isRunning}
                    location={config.location}
                    onUpdate={updateProduct}
                    onRemove={removeProduct}
                    listingsCount={listings.filter(l => l.productKeyword === product.keyword).length}
                  />
                ))}
              </div>
            )}

            {/* Quick Search Links */}
            {products.filter(p => p.keyword.trim()).length > 0 && (
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-orange-400" />
                  Dubizzle Search Links (Click to verify)
                </h3>
                <div className="flex flex-wrap gap-2">
                  {products.filter(p => p.keyword.trim()).map(p => (
                    <a
                      key={p.id}
                      href={buildDubizzleSearchUrl(p.keyword, config.location)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-sm text-orange-400 hover:text-orange-300 transition-colors"
                    >
                      <Search className="w-3.5 h-3.5" />
                      {p.keyword}
                      <ExternalLink className="w-3 h-3 opacity-50" />
                    </a>
                  ))}
                </div>
                <p className="text-[11px] text-gray-600 mt-3">These links open real Dubizzle search results in your browser</p>
              </div>
            )}
          </div>
        )}

        {/* ====================== SETTINGS TAB ====================== */}
        {activeTab === 'settings' && (
          <div className="max-w-2xl space-y-6">
            <div>
              <h2 className="text-xl font-bold">Settings</h2>
              <p className="text-sm text-gray-400 mt-0.5">Configure location, notifications, and scan interval</p>
            </div>

            {isRunning && (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg px-4 py-3 flex items-center gap-2 text-sm text-amber-400">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Stop the scraper to change settings
              </div>
            )}

            {/* Location & Interval */}
            <SettingsSection title="General" icon={Settings}>
              <SettingsField label="Location / City" hint="e.g., Dubai, Abu Dhabi, Sharjah">
                <input
                  type="text"
                  value={config.location}
                  onChange={e => updateConfig({ location: e.target.value })}
                  disabled={isRunning}
                  placeholder="Dubai"
                  className="settings-input"
                />
              </SettingsField>
              <SettingsField label="Check Interval (minutes)" hint="How often to scan for new listings">
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={config.checkIntervalMinutes}
                  onChange={e => updateConfig({ checkIntervalMinutes: Math.max(1, parseInt(e.target.value) || 1) })}
                  disabled={isRunning}
                  className="settings-input w-28"
                />
              </SettingsField>
            </SettingsSection>

            {/* WhatsApp */}
            <SettingsSection title="WhatsApp Notifications" icon={MessageCircle}>
              <SettingsField label="WhatsApp Number" hint="Format: +971501234567">
                <input
                  type="text"
                  value={config.whatsappNumber}
                  onChange={e => updateConfig({ whatsappNumber: e.target.value })}
                  disabled={isRunning}
                  placeholder="+971501234567"
                  className="settings-input"
                />
              </SettingsField>
            </SettingsSection>

            {/* Twilio */}
            <SettingsSection title="Twilio API (for real WhatsApp)" icon={Bell}>
              <p className="text-xs text-gray-500 -mt-2 mb-3">
                Required to send actual WhatsApp messages. Get credentials at{' '}
                <a href="https://www.twilio.com/console" target="_blank" rel="noopener noreferrer" className="text-orange-400 hover:underline">twilio.com/console</a>
              </p>
              <SettingsField label="Twilio Account SID">
                <input
                  type="text"
                  value={config.twilioSid}
                  onChange={e => updateConfig({ twilioSid: e.target.value })}
                  disabled={isRunning}
                  placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  className="settings-input font-mono text-xs"
                />
              </SettingsField>
              <SettingsField label="Twilio Auth Token">
                <PasswordInput
                  value={config.twilioAuth}
                  onChange={v => updateConfig({ twilioAuth: v })}
                  disabled={isRunning}
                  placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                />
              </SettingsField>
              <SettingsField label="Twilio WhatsApp From Number" hint="Format: whatsapp:+14155238886">
                <input
                  type="text"
                  value={config.twilioWhatsappFrom}
                  onChange={e => updateConfig({ twilioWhatsappFrom: e.target.value })}
                  disabled={isRunning}
                  placeholder="whatsapp:+14155238886"
                  className="settings-input font-mono text-xs"
                />
              </SettingsField>
            </SettingsSection>

            {/* Deploy Guide */}
            <SettingsSection title="Vercel Deployment Guide" icon={ExternalLink}>
              <div className="space-y-3 text-xs text-gray-400">
                <Step n={1} title="Push to GitHub">
                  Push this project to a GitHub repository
                </Step>
                <Step n={2} title="Connect Vercel">
                  Go to <a href="https://vercel.com/new" target="_blank" rel="noopener noreferrer" className="text-orange-400 hover:underline">vercel.com/new</a> → Import your GitHub repo
                </Step>
                <Step n={3} title="Configure Build">
                  <span className="block mt-1">Framework: <code className="bg-gray-800 px-1.5 py-0.5 rounded text-orange-400">Vite</code></span>
                  <span className="block">Build command: <code className="bg-gray-800 px-1.5 py-0.5 rounded text-orange-400">npm run build</code></span>
                  <span className="block">Output directory: <code className="bg-gray-800 px-1.5 py-0.5 rounded text-orange-400">dist</code></span>
                </Step>
                <Step n={4} title="Deploy">
                  Click Deploy — your dashboard will be live in seconds!
                </Step>
              </div>
            </SettingsSection>

            {/* Important Note */}
            <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-blue-400 flex items-center gap-2 mb-2">
                <Info className="w-4 h-4" /> Important Notes
              </h3>
              <ul className="text-xs text-gray-400 space-y-1.5 list-disc pl-4">
                <li>This dashboard runs entirely in the browser — it <strong className="text-white">simulates</strong> Dubizzle scraping for demo purposes</li>
                <li>Real scraping requires a backend (Python/Node) due to CORS restrictions</li>
                <li>The Dubizzle search links are <strong className="text-white">real</strong> — click them to verify your searches</li>
                <li>For real WhatsApp alerts, configure Twilio and use the Python backend code</li>
                <li>Vercel deployment works out of the box — just push to GitHub and import</li>
              </ul>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// ============================================================
// SUB-COMPONENTS
// ============================================================

function StatCard({ icon: Icon, label, value, color }: { icon: typeof Search; label: string; value: number; color: string }) {
  const colorMap: Record<string, string> = {
    blue: 'from-blue-500/20 to-blue-600/10 border-blue-500/20 text-blue-400',
    purple: 'from-purple-500/20 to-purple-600/10 border-purple-500/20 text-purple-400',
    emerald: 'from-emerald-500/20 to-emerald-600/10 border-emerald-500/20 text-emerald-400',
    green: 'from-green-500/20 to-green-600/10 border-green-500/20 text-green-400',
  };
  const c = colorMap[color] || colorMap.blue;
  return (
    <div className={`bg-gradient-to-br ${c} border rounded-xl px-4 py-4`}>
      <div className="flex items-center justify-between mb-2">
        <Icon className="w-5 h-5 opacity-70" />
      </div>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-[11px] text-gray-400 mt-0.5">{label}</p>
    </div>
  );
}

function ProductCard({
  product, index, disabled, location, onUpdate, onRemove, listingsCount,
}: {
  product: TrackedProduct;
  index: number;
  disabled: boolean;
  location: string;
  onUpdate: (id: string, u: Partial<TrackedProduct>) => void;
  onRemove: (id: string) => void;
  listingsCount: number;
}) {
  const [expanded, setExpanded] = useState(true);
  return (
    <div className={`bg-gray-900 border rounded-xl overflow-hidden transition-colors ${
      product.enabled ? 'border-gray-800' : 'border-gray-800/50 opacity-60'
    }`}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800/50">
        <div className="flex items-center gap-2">
          <button
            onClick={() => !disabled && onUpdate(product.id, { enabled: !product.enabled })}
            disabled={disabled}
            className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold transition-colors ${
              product.enabled
                ? 'bg-emerald-500 text-white'
                : 'bg-gray-700 text-gray-500'
            } ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
          >
            {product.enabled ? '✓' : ''}
          </button>
          <span className="text-xs font-medium text-gray-300">Product #{index + 1}</span>
          {listingsCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-medium">
              {listingsCount} found
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setExpanded(!expanded)} className="p-1 text-gray-500 hover:text-gray-300">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          <button
            onClick={() => !disabled && onRemove(product.id)}
            disabled={disabled}
            className="p-1 text-gray-500 hover:text-red-400 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      {expanded && (
        <div className="px-4 py-4 space-y-4">
          <div>
            <label className="text-[11px] font-medium text-gray-400 uppercase tracking-wider block mb-1.5">
              Product Keyword
            </label>
            <input
              type="text"
              value={product.keyword}
              onChange={e => onUpdate(product.id, { keyword: e.target.value })}
              disabled={disabled}
              placeholder="e.g., iPhone 15, MacBook Pro, PS5"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            />
          </div>

          <div>
            <label className="text-[11px] font-medium text-gray-400 uppercase tracking-wider block mb-1.5">
              Maximum Price (AED)
            </label>
            <input
              type="number"
              min={0}
              value={product.maxPrice}
              onChange={e => onUpdate(product.id, { maxPrice: Math.max(0, parseInt(e.target.value) || 0) })}
              disabled={disabled}
              placeholder="5000"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            />
          </div>

          {/* Quick search link */}
          {product.keyword.trim() && (
            <a
              href={buildDubizzleSearchUrl(product.keyword, location)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs text-orange-400 hover:text-orange-300 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Dubizzle search for "{product.keyword}"
            </a>
          )}
        </div>
      )}
    </div>
  );
}

function SettingsSection({ title, icon: Icon, children }: { title: string; icon: typeof Search; children: React.ReactNode }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
      <h3 className="text-sm font-semibold flex items-center gap-2 mb-4">
        <Icon className="w-4 h-4 text-orange-400" />
        {title}
      </h3>
      <div className="space-y-4">
        {children}
      </div>
    </div>
  );
}

function SettingsField({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-[11px] font-medium text-gray-400 uppercase tracking-wider block mb-1.5">{label}</label>
      {children}
      {hint && <p className="text-[10px] text-gray-600 mt-1">{hint}</p>}
    </div>
  );
}

function PasswordInput({ value, onChange, disabled, placeholder }: { value: string; onChange: (v: string) => void; disabled: boolean; placeholder: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={e => onChange(e.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        className="settings-input font-mono text-xs pr-10"
      />
      <button
        type="button"
        onClick={() => setShow(!show)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
      >
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <div className="w-6 h-6 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5">
        {n}
      </div>
      <div>
        <p className="font-semibold text-gray-300 text-xs">{title}</p>
        <div className="text-gray-500 mt-0.5">{children}</div>
      </div>
    </div>
  );
}
