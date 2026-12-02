import { useState, useRef, useMemo, useEffect } from 'react';
import { 
  Search, 
  Disc, 
  Check, 
  Flag, 
  Plus, 
  X, 
  LayoutDashboard, 
  Users, 
  Contact,
  Package,
  Save,
  History as HistoryIcon,
  Trash2,
  Printer,
  Settings,
  ExternalLink,
  Calendar,
  RefreshCw,
  Sparkles,
  Loader2,
  Inbox,
  AlertTriangle,
  HelpCircle
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import './App.css';
import { MONTHS } from './constants';
import { MUSIC_QUOTES } from './quotes';
import type { Subscriber, Catalog, HistoryEntry, SubscriptionType, DeliveryMethod } from './types';
import { isActiveForMonth, isNewThisMonth, isLapsingThisMonth, statusFor, fmt, getCurrentMonth, getDaysUntilRenewal, calculateEndMonth, addMonthsToYm } from './utils';
import MonthSelector from './MonthSelector';
import HowToGuide from './HowToGuide';
import logo from './assets/logo.png';
import { supabase } from './supabase';
import SupabaseMigration from './SupabaseMigration';

// Helper for tailwind-like class merging
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type Tab = 'dashboard' | 'incoming' | 'catalog' | 'contacts' | 'add' | 'history' | 'settings' | 'attention' | 'howto';
type SubTab = 'all' | 'term' | 'monthly' | 'flagged';

interface EditSubscriberFormProps {
  sub: Subscriber;
  onSave: (
    id: string, 
    billing: string, 
    billingEmail: string, 
    recipient: string, 
    recipientEmail: string, 
    order: string, 
    type: string, 
    delivery: string, 
    start: string, 
    end: string | null, 
    signupDate: string | null
  ) => void;
}

const EditSubscriberForm: React.FC<EditSubscriberFormProps> = ({ sub, onSave }) => {
  const [billing, setBilling] = useState(sub.billing);
  const [billingEmail, setBillingEmail] = useState(sub.billingEmail || '');
  const [recipient, setRecipient] = useState(sub.recipient);
  const [recipientEmail, setRecipientEmail] = useState(sub.recipientEmail || '');
  const [order, setOrder] = useState(sub.order);
  const [type, setType] = useState<SubscriptionType>(sub.type);
  const [delivery, setDelivery] = useState(sub.delivery);
  const [signupDate, setSignupDate] = useState(sub.signupDate || '');
  const [start, setStart] = useState(sub.start);
  
  // If sub.end is missing/open on a fixed-term sub, auto-calculate it
  const initialEnd = sub.end || (sub.type !== 'monthly' ? calculateEndMonth(sub.start, sub.type) : '');
  const [end, setEnd] = useState<string>(initialEnd || '');

  // Keep in sync if sub changes
  useEffect(() => {
    setBilling(sub.billing);
    setBillingEmail(sub.billingEmail || '');
    setRecipient(sub.recipient);
    setRecipientEmail(sub.recipientEmail || '');
    setOrder(sub.order);
    setType(sub.type);
    setDelivery(sub.delivery);
    setSignupDate(sub.signupDate || '');
    setStart(sub.start);
    const calculated = sub.end || (sub.type !== 'monthly' ? calculateEndMonth(sub.start, sub.type) : '');
    setEnd(calculated || '');
  }, [sub]);

  const handleTypeChange = (newType: SubscriptionType) => {
    setType(newType);
    if (newType === 'monthly') {
      setEnd('');
    } else {
      const calculated = calculateEndMonth(start, newType);
      if (calculated) setEnd(calculated);
    }
  };

  const handleStartChange = (newStart: string) => {
    setStart(newStart);
    if (type !== 'monthly') {
      const calculated = calculateEndMonth(newStart, type);
      if (calculated) setEnd(calculated);
    }
  };

  return (
    <div className="form-body" style={{ padding: 0 }}>
      <div className="form-row">
        <div className="form-field">
          <label className="form-label">Billing Name</label>
          <input className="form-input" value={billing} onChange={(e) => setBilling(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">Billing Email</label>
          <input className="form-input" value={billingEmail} onChange={(e) => setBillingEmail(e.target.value)} />
        </div>
      </div>
      <div className="form-row">
        <div className="form-field">
          <label className="form-label">Recipient Name</label>
          <input className="form-input" value={recipient} onChange={(e) => setRecipient(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">Recipient Email</label>
          <input className="form-input" value={recipientEmail} onChange={(e) => setRecipientEmail(e.target.value)} />
        </div>
      </div>
      <div className="form-row">
        <div className="form-field">
          <label className="form-label">Order #</label>
          <input className="form-input" value={order} onChange={(e) => setOrder(e.target.value)} />
        </div>
        <div className="form-field">
          <label className="form-label">Type</label>
          <select className="form-select" value={type} onChange={(e) => handleTypeChange(e.target.value as SubscriptionType)}>
            <option value="3-month">3-month</option>
            <option value="6-month">6-month</option>
            <option value="12-month">12-month</option>
            <option value="monthly">monthly</option>
          </select>
        </div>
      </div>
      <div className="form-row">
        <div className="form-field">
          <label className="form-label">Delivery</label>
          <select className="form-select" value={delivery} onChange={(e) => setDelivery(e.target.value as any)}>
            <option value="ship">ship</option>
            <option value="pickup">pickup</option>
          </select>
        </div>
        <div className="form-field">
          <label className="form-label">Signup Date</label>
          <input className="form-input" type="date" value={signupDate} onChange={(e) => setSignupDate(e.target.value)} />
        </div>
      </div>
      <div className="form-row">
        <div className="form-field">
          <label className="form-label">Start Month</label>
          <MonthSelector value={start} onChange={handleStartChange} />
        </div>
        <div className="form-field">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label className="form-label">End Month</label>
            {type !== 'monthly' && (
              <span style={{ fontSize: 10, color: 'var(--green)', fontFamily: 'DM Mono,monospace', fontWeight: 600 }}>
                Auto-calculated
              </span>
            )}
          </div>
          {type === 'monthly' ? (
            <div style={{ padding: '8px 12px', background: 'var(--surface2)', border: '1px solid var(--border2)', borderRadius: 6, fontSize: 12, color: 'var(--text3)', fontFamily: 'DM Mono,monospace' }}>
              Open / Recurring (No end date)
            </div>
          ) : (
            <div>
              <MonthSelector 
                value={end} 
                onChange={(val) => setEnd(val)} 
                showQuickPills={false} 
              />
              {start && end && (
                <div style={{ fontSize: 11, color: 'var(--text3)', fontFamily: 'DM Mono,monospace', marginTop: 4 }}>
                  {fmt(start)} → {fmt(end)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <button 
        className="ship-btn"
        style={{ marginTop: 16, background: 'var(--text3)' }}
        onClick={() => {
          onSave(
            sub.id,
            billing,
            billingEmail,
            recipient,
            recipientEmail,
            order,
            type,
            delivery,
            start,
            type === 'monthly' ? null : (end || null),
            signupDate || null
          );
        }}
      >
        <Save size={14} style={{ marginRight: 6, display: 'inline' }} />
        Save Subscriber Changes
      </button>
    </div>
  );
};


function App() {
  const [loading, setLoading] = useState(true);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [catalogData, setCatalogData] = useState<Catalog>({});
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [dbMonths, setDbMonths] = useState<string[]>(MONTHS);
  const [isBulkLoading, setIsBulkLoading] = useState(false);
  const [incomingOrders, setIncomingOrders] = useState<any[]>([]);
  const [isFetchingBC, setIsFetchingBC] = useState(false);
  const [auditResults, setAuditResults] = useState<Record<string, any>>({});

  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const [viewMode, setViewMode] = useState<'shipping' | 'directory'>('shipping');
  const [subTab, setSubTab] = useState<SubTab>("all");
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [filter, setFilter] = useState("all");
  const [searchQ, setSearchQ] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [detailSub, setDetailSub] = useState<Subscriber | null>(null);
  const [detailCatalogMonth, setDetailCatalogMonth] = useState<string | null>(null);
  const [isGift, setIsGift] = useState(false);
  const [bcStoreUrl, setBcStoreUrl] = useState(() => localStorage.getItem('bcStoreUrl') || "");
  const [renewalUrl, setRenewalUrl] = useState(() => localStorage.getItem('renewalUrl') || "");
  const searchRef = useRef<HTMLInputElement>(null);

  // Add Subscriber Form state
  const [newBilling, setNewBilling] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newOrder, setNewOrder] = useState("");
  const [newType, setNewType] = useState<SubscriptionType>("6-month");
  const [newDelivery, setNewDelivery] = useState<DeliveryMethod>("ship");
  const [newStart, setNewStart] = useState<string>(() => getCurrentMonth());
  const [newEnd, setNewEnd] = useState<string | null>(() => calculateEndMonth(getCurrentMonth(), "6-month"));
  const [newRecipient, setNewRecipient] = useState("");
  const [newRecipientEmail, setNewRecipientEmail] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newSignupDate, setNewSignupDate] = useState("");
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [isAddSubmitting, setIsAddSubmitting] = useState(false);
  const [selectedAttentionIds, setSelectedAttentionIds] = useState<Set<string>>(new Set());
  const [selectedMonthlyIds, setSelectedMonthlyIds] = useState<Set<string>>(new Set());

  const toggleAttentionSelection = (id: string) => {
    setSelectedAttentionIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleMonthlySelection = (id: string) => {
    setSelectedMonthlyIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleNewTypeChange = (type: SubscriptionType) => {
    setNewType(type);
    if (type === 'monthly') {
      setNewEnd(null);
    } else {
      setNewEnd(calculateEndMonth(newStart, type));
    }
  };

  const handleNewStartChange = (startMonth: string) => {
    setNewStart(startMonth);
    if (newType !== 'monthly') {
      setNewEnd(calculateEndMonth(startMonth, newType));
    }
  };

  const handleAddSubscriberSubmit = async () => {
    if (!newBilling.trim()) {
      alert("Billing Name is required.");
      return;
    }
    if (!newStart) {
      alert("Start Month is required.");
      return;
    }

    setIsAddSubmitting(true);
    try {
      const recipientName = isGift ? (newRecipient.trim() || newBilling) : newBilling;
      const recipientEmail = isGift ? (newRecipientEmail.trim() || newEmail) : newEmail;
      const finalEnd = newType === 'monthly' ? null : (newEnd || calculateEndMonth(newStart, newType));

      const { error } = await supabase.from('subscribers').insert({
        billing_name: newBilling,
        billing_email: newEmail,
        order_id: newOrder,
        recipient_name: recipientName,
        recipient_email: recipientEmail,
        subscription_type: newType,
        delivery_method: newDelivery,
        start_month: newStart,
        end_month: finalEnd,
        notes: newNotes,
        signup_date: newSignupDate || null
      });

      if (error) {
        alert('Error adding subscriber: ' + error.message);
      } else {
        logAction("Added Subscriber", `New subscriber ${newBilling} added (Order #${newOrder})`, 'subscriber');
        alert("Subscriber added successfully!");
        
        // Reset form
        setNewBilling("");
        setNewEmail("");
        setNewOrder("");
        setNewRecipient("");
        setNewRecipientEmail("");
        setNewNotes("");
        setNewSignupDate("");
        setIsGift(false);
        const cur = getCurrentMonth();
        setNewStart(cur);
        setNewEnd(calculateEndMonth(cur, newType));

        fetchData();
        setActiveTab("dashboard");
        setViewMode("directory");
      }
    } catch (e: any) {
      console.error(e);
      alert("Unexpected error: " + e.message);
    } finally {
      setIsAddSubmitting(false);
    }
  };

  const autoFillMissingEndDates = async () => {
    const toFix = subscribers.filter(s => s.type !== 'monthly' && (!s.end || s.end === 'null' || s.end.trim() === ''));
    if (toFix.length === 0) {
      alert("All fixed-term subscribers already have end dates populated!");
      return;
    }
    
    if (!confirm(`Found ${toFix.length} fixed-term subscribers with missing end dates (displaying as "Open").\n\nWould you like to automatically calculate and save their end dates based on duration?`)) {
      return;
    }

    setIsAutoFilling(true);
    try {
      const updates = toFix.map(s => {
        const calculated = calculateEndMonth(s.start, s.type);
        return {
          id: s.id,
          end: calculated
        };
      }).filter(u => u.end !== null);

      // Optimistic update
      setSubscribers(prev => prev.map(s => {
        const found = updates.find(u => u.id === s.id);
        return found ? { ...s, end: found.end } : s;
      }));

      // Update in Supabase
      await Promise.all(updates.map(u => 
        supabase.from('subscribers').update({ end_month: u.end }).eq('id', u.id)
      ));

      logAction("Auto-Filled End Dates", `Calculated and saved end dates for ${updates.length} fixed-term subscribers`, 'subscriber');
      alert(`Successfully updated ${updates.length} subscribers with calculated end dates!`);
    } catch (e: any) {
      console.error("Error auto-filling end dates:", e);
      alert("Error updating end dates: " + e.message);
      fetchData();
    } finally {
      setIsAutoFilling(false);
    }
  };

  const zenQuote = useMemo(() => {
    return MUSIC_QUOTES[Math.floor(Math.random() * MUSIC_QUOTES.length)];
  }, []);

  const saveGlobalSettings = async (bcUrl: string, rUrl: string) => {
    const { error } = await supabase.from('app_config').upsert([
      { key: 'bc_store_url', value: bcUrl },
      { key: 'renewal_url', value: rUrl }
    ]);
    
    if (error) {
      alert("Error saving global settings: " + error.message);
    } else {
      logAction("Updated Settings", "Global application settings were updated.", 'catalog');
      alert("Settings saved successfully across all devices!");
    }
  };

  const fetchIncomingOrders = async () => {
    setIsFetchingBC(true);
    try {
      const { data, error } = await supabase.functions.invoke('bigcommerce-bridge', {
        body: { action: 'fetch_recent' }
      });
      
      if (error) {
        // Check if the error has a body/message from our function
        const msg = error.message || "Connection failed";
        throw new Error(msg);
      }
      
      if (!data || data.error) {
        throw new Error(data?.error || "No data returned from BigCommerce");
      }
      
      // Filter out orders that are already in our database
      const existingOrders = new Set(subscribers.map(s => s.order?.toString().replace('#', '')));
      const filtered = data.filter((o: any) => !existingOrders.has(o.id.toString()));
      setIncomingOrders(filtered);
    } catch (e: any) {
      console.error("Error fetching BC orders:", e);
      alert(`Error: ${e.message}. \n\nPlease ensure your BigCommerce Keys are correct in Supabase Secrets.`);
    } finally {
      setIsFetchingBC(false);
    }
  };

  const checkOrderStatus = async (sub: Subscriber) => {
    if (!sub.order || sub.order === "INSTORE") return;
    
    // Optimistic loading state
    setAuditResults(prev => ({ ...prev, [sub.id]: { status: 'checking...' } }));

    try {
      const orderId = sub.order.toString().replace('#', '');
      const { data, error } = await supabase.functions.invoke('bigcommerce-bridge', {
        body: { action: 'check_status', orderId }
      });
      
      if (error) throw error;
      if (data.error) throw new Error(data.error);
      
      const status = data.status || 'Unknown';
      const shipments = data.shipments || [];
      const tracking = shipments.length > 0 ? shipments[0].tracking_number : undefined;

      setAuditResults(prev => ({ 
        ...prev, 
        [sub.id]: { status, tracking, shipments } 
      }));
    } catch (e: any) {
      console.error("Audit error:", e);
      setAuditResults(prev => ({ ...prev, [sub.id]: { status: 'Error' } }));
    }
  };

  // Load subscribers from the database (also used for quiet auto-refresh)
  const loadSubscribers = async () => {
    const { data: subData } = await supabase
      .from('subscribers')
      .select('*')
      .order('created_at', { ascending: false });

    if (subData) {
      setSubscribers(subData.map(s => ({
        id: s.id,
        order: s.order_id,
        billing: s.billing_name,
        billingEmail: s.billing_email,
        recipient: s.recipient_name,
        recipientEmail: s.recipient_email,
        type: s.subscription_type as any,
        delivery: s.delivery_method as any,
        start: s.start_month,
        end: s.end_month,
        notes: s.notes,
        flag: s.is_flagged,
        signupDate: s.signup_date,
        shipped_months: s.shipped_months || [],
        monthly_notes: s.monthly_notes || {},
        tracking: s.tracking || {},
        address_override: s.address_override || null
      })));
    }
    return subData;
  };

  // Fetch Data
  const fetchData = async () => {
    setLoading(true);
    
    // 1. Subscribers
    const subData = await loadSubscribers();
    if (subData) saveDailySnapshot(subData);

    // 2. Catalog
    const { data: catData } = await supabase.from('catalog').select('*');
    if (catData) {
      const newCatalog: Catalog = {};
      const fetchedMonths: string[] = [];
      catData.forEach(c => {
        fetchedMonths.push(c.month);
        newCatalog[c.month] = {
          artist: c.artist,
          album: c.album,
          label: c.label,
          contact: c.contact_info,
          notes: c.notes,
          wholesaleCost: c.wholesale_cost,
          predictedNew: c.predicted_new,
          damageBuffer: c.damage_buffer,
          shopExtras: c.shop_extras,
          jxnSubs: c.jxn_subs,
          workflow: c.workflow || {}
        };
      });
      
      // Merge with default months and sort
      const allUniqueMonths = Array.from(new Set([...MONTHS, ...fetchedMonths])).sort();
      setDbMonths(allUniqueMonths);
      setCatalogData(newCatalog);
    }

    // 3. History
    const { data: histData } = await supabase
      .from('history')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
      
    if (histData) {
      setHistory(histData.map(h => ({
        id: h.id,
        timestamp: h.created_at,
        action: h.action,
        details: h.details,
        staffMember: h.staff_member,
        category: h.category as any
      })));
    }

    // 4. App Config
    const { data: configData } = await supabase.from('app_config').select('*');
    if (configData) {
      const bcUrl = configData.find(c => c.key === 'bc_store_url')?.value;
      const rUrl = configData.find(c => c.key === 'renewal_url')?.value;
      
      if (bcUrl) setBcStoreUrl(bcUrl);
      if (rUrl) setRenewalUrl(rUrl);
      
      // Migration check: if DB is missing these but local storage has them, save them to DB
      if (!bcUrl && localStorage.getItem('bcStoreUrl')) {
        await supabase.from('app_config').upsert({ key: 'bc_store_url', value: localStorage.getItem('bcStoreUrl') || "" });
      }
      if (!rUrl && localStorage.getItem('renewalUrl')) {
        await supabase.from('app_config').upsert({ key: 'renewal_url', value: localStorage.getItem('renewalUrl') || "" });
      }
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Keep computers in sync: quietly reload subscribers every minute and when you come back to the tab
  useEffect(() => {
    const refresh = () => { if (!document.hidden) loadSubscribers(); };
    const timer = setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);

  // Center the selected month in the month strip (scrolls only the strip, never the page)
  const monthScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = monthScrollRef.current;
    const btn = box?.querySelector<HTMLElement>('.month-btn.active');
    if (box && btn) box.scrollLeft = btn.offsetLeft - box.clientWidth / 2 + btn.clientWidth / 2;
  }, [selectedMonth, activeTab, dbMonths.length]);

  // ── Daily backup of shipped status (kept 14 days, stored in app_config) ──
  const [snapshotKeys, setSnapshotKeys] = useState<string[]>([]);
  const [restoreKey, setRestoreKey] = useState('');
  const [restorePreview, setRestorePreview] = useState<{ month: string; changes: { sub: Subscriber; toShipped: boolean }[] } | null>(null);

  const saveDailySnapshot = async (rows: any[]) => {
    const { data } = await supabase.from('app_config').select('key').like('key', 'snapshot_%');
    if (!data) return;
    let keys = data.map(k => k.key as string);
    const todayKey = `snapshot_${new Date().toLocaleDateString('en-CA')}`; // YYYY-MM-DD local
    if (!keys.includes(todayKey)) {
      const value = JSON.stringify(Object.fromEntries(rows.map(r => [r.id, r.shipped_months || []])));
      const { error } = await supabase.from('app_config').upsert({ key: todayKey, value });
      if (!error) keys.push(todayKey);
    }
    keys.sort().reverse();
    const old = keys.slice(14);
    if (old.length) await supabase.from('app_config').delete().in('key', old);
    keys = keys.slice(0, 14);
    setSnapshotKeys(keys);
    setRestoreKey(k => k || keys[0] || '');
  };

  const previewRestore = async () => {
    if (!restoreKey) return;
    const { data } = await supabase.from('app_config').select('value').eq('key', restoreKey).single();
    if (!data) { alert("Couldn't load that backup."); return; }
    const snap: Record<string, string[]> = JSON.parse(data.value);
    const month = selectedMonth;
    const changes = subscribers
      .filter(s => s.id in snap)
      .map(s => ({ sub: s, was: snap[s.id].includes(month), now: (s.shipped_months || []).includes(month) }))
      .filter(x => x.was !== x.now)
      .map(x => ({ sub: x.sub, toShipped: x.was }));
    setRestorePreview({ month, changes });
  };

  const applyRestore = async () => {
    if (!restorePreview) return;
    const { month, changes } = restorePreview;
    if (!confirm(`Restore ${changes.length} subscriber(s) for ${fmt(month)} to how they were on ${restoreKey.replace('snapshot_', '')}?`)) return;
    const updates = changes.map(({ sub, toShipped }) => {
      const cur = sub.shipped_months || [];
      const next = toShipped ? Array.from(new Set([...cur, month])) : cur.filter(m => m !== month);
      return { sub, next };
    });
    await Promise.all(updates.map(u => supabase.from('subscribers').update({ shipped_months: u.next }).eq('id', u.sub.id)));
    const map = new Map(updates.map(u => [u.sub.id, u.next]));
    setSubscribers(prev => prev.map(s => map.has(s.id) ? { ...s, shipped_months: map.get(s.id)! } : s));
    logAction("Restored Shipped Status", `Restored ${changes.length} for ${fmt(month)} from backup ${restoreKey.replace('snapshot_', '')}`, 'shipping');
    setRestorePreview(null);
    alert(`✅ Restored ${changes.length} subscriber(s).`);
  };

  const m = selectedMonth;

  // New month helper
  function getNextMonthString(lastMonth: string) {
    const [y, m] = lastMonth.split('-').map(Number);
    let nextY = y;
    let nextM = m + 1;
    if (nextM > 12) {
      nextM = 1;
      nextY++;
    }
    return `${nextY}-${nextM.toString().padStart(2, '0')}`;
  }

  async function addMonth() {
    const lastMonth = dbMonths[dbMonths.length - 1];
    const newMonth = getNextMonthString(lastMonth);
    
    if (!confirm(`Add ${fmt(newMonth)} to the catalog?`)) return;

    // Optimistic update
    setDbMonths(prev => [...prev, newMonth].sort());
    setCatalogData(prev => ({
      ...prev,
      [newMonth]: { artist: "TBD", album: "TBD", label: "TBD", wholesaleCost: 0 }
    }));

    const { error } = await supabase.from('catalog').insert({
      month: newMonth,
      artist: 'TBD',
      album: 'TBD',
      label: 'TBD',
      wholesale_cost: 0
    });

    if (error) {
      alert("Error adding month: " + error.message);
      fetchData(); // Rollback
    } else {
      logAction("Added Month", `New month ${fmt(newMonth)} added to catalog.`, 'catalog');
      setSelectedMonth(newMonth);
    }
  }
  
  // Derived State
  const activeSubs = useMemo(() => subscribers.filter(s => isActiveForMonth(s, m)), [subscribers, m]);
  const shipSubs = useMemo(() => activeSubs.filter(s => s.delivery === "ship"), [activeSubs]);
  const pickupSubs = useMemo(() => activeSubs.filter(s => s.delivery === "pickup"), [activeSubs]);
  const newSubs = useMemo(() => activeSubs.filter(s => isNewThisMonth(s, m)), [activeSubs, m]);
  const lapsingSubs = useMemo(() => activeSubs.filter(s => isLapsingThisMonth(s, m)), [activeSubs, m]);
  const lapsedCount = useMemo(() => subscribers.filter(s => s.end && s.end < m).length, [subscribers, m]);

  // "Shipped" logic is now derived from the subscriber's data
  const shipped = useMemo(() => {
    const set = new Set<string>();
    activeSubs.forEach(s => {
      if (s.shipped_months?.includes(m)) {
        set.add(s.id);
      }
    });
    return set;
  }, [activeSubs, m]);

  const shippedThisMonth = useMemo(() => activeSubs.filter(s => shipped.has(s.id)), [activeSubs, shipped]);
  const totalToShip = activeSubs.length;
  const shippedCount = shippedThisMonth.length;

  const filteredSubs = useMemo(() => activeSubs.filter(s => {
    if (filter === "unshipped") return !shipped.has(s.id);
    if (filter === "monthly") return s.type === "monthly";
    if (filter === "pickup") return s.delivery === "pickup";
    if (filter === "flagged") return s.flag || s.notes?.includes("ASK") || s.notes?.includes("!!");
    return true;
  }), [activeSubs, filter, shipped]);

  const toShip = useMemo(() => filteredSubs.filter(s => !shipped.has(s.id) && s.delivery === 'ship'), [filteredSubs, shipped]);
  const toPickUp = useMemo(() => filteredSubs.filter(s => !shipped.has(s.id) && s.delivery === 'pickup'), [filteredSubs, shipped]);
  const shippedList = useMemo(() => filteredSubs.filter(s => shipped.has(s.id) && s.delivery === 'ship'), [filteredSubs, shipped]);
  const pickedUpList = useMemo(() => filteredSubs.filter(s => shipped.has(s.id) && s.delivery === 'pickup'), [filteredSubs, shipped]);

  const searchResults = useMemo(() => searchQ.length > 1
    ? subscribers.filter(s =>
        s.order?.toLowerCase().includes(searchQ.toLowerCase()) ||
        s.billing.toLowerCase().includes(searchQ.toLowerCase()) ||
        s.recipient.toLowerCase().includes(searchQ.toLowerCase()) ||
        s.billingEmail?.toLowerCase().includes(searchQ.toLowerCase())
      ).slice(0, 6)
    : [], [searchQ, subscribers]);

  const subTypeCounts = useMemo(() => {
    return subscribers.reduce((acc, s) => {
      acc[s.type] = (acc[s.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  }, [subscribers]);

  const displaySubscribers = useMemo(() => {
    return subscribers.filter(s => {
      if (subTab === 'flagged') return s.flag;
      if (subTab === 'monthly') return s.type === 'monthly';
      if (subTab === 'term') return s.type !== 'monthly';
      return true;
    });
  }, [subscribers, subTab]);

  // Actions
  async function logAction(action: string, details: string, category: HistoryEntry['category']) {
    // Optimistic update
    const newEntry: HistoryEntry = {
      id: Math.random().toString(),
      timestamp: new Date().toISOString(),
      action,
      details,
      staffMember: "You",
      category
    };
    setHistory(prev => [newEntry, ...prev]);

    await supabase.from('history').insert({
      action,
      details,
      staff_member: 'Staff', // ideally get from auth user
      category
    });
  }

  // ── End-date audit: fixed-term subs whose end month doesn't match their length ──
  // e.g. a 12-month sub starting 2025-12 should end 2026-11, not 2026-12.
  const endDateMismatches = subscribers
    .filter(s => s.type !== 'monthly' && s.start && s.end)
    .map(s => ({ sub: s, correctEnd: calculateEndMonth(s.start, s.type) as string }))
    .filter(x => x.correctEnd && x.correctEnd !== x.sub.end)
    .sort((a, b) => (a.sub.end || '').localeCompare(b.sub.end || ''));

  const [showEndFix, setShowEndFix] = useState(false);
  const [endFixSelected, setEndFixSelected] = useState<Set<string>>(new Set());
  const [isFixingEnds, setIsFixingEnds] = useState(false);

  const openEndFix = () => {
    setEndFixSelected(new Set(endDateMismatches.map(x => x.sub.id)));
    setShowEndFix(true);
  };

  const applyEndFix = async () => {
    const chosen = endDateMismatches.filter(x => endFixSelected.has(x.sub.id));
    if (chosen.length === 0) return;
    if (!confirm(`Update the end month for ${chosen.length} subscriber(s)?\n\nOnly the end month changes. Shipping history and notes are untouched.`)) return;

    setIsFixingEnds(true);
    try {
      const results = await Promise.all(chosen.map(x =>
        supabase.from('subscribers').update({ end_month: x.correctEnd }).eq('id', x.sub.id)
      ));
      const okIds = new Set(chosen.filter((_, i) => !results[i].error).map(x => x.sub.id));
      const fixed = chosen.filter(x => okIds.has(x.sub.id));
      const newEnds = new Map(fixed.map(x => [x.sub.id, x.correctEnd]));

      setSubscribers(prev => prev.map(s => newEnds.has(s.id) ? { ...s, end: newEnds.get(s.id)! } : s));

      // Record old → new values in History so any change can be reversed by hand
      logAction(
        "Fixed End Dates",
        `Corrected ${fixed.length} end month(s): ` +
          fixed.map(x => `#${x.sub.order} ${x.sub.recipient}: ${fmt(x.sub.end)} → ${fmt(x.correctEnd)}`).join('; '),
        'subscriber'
      );

      const failed = chosen.length - fixed.length;
      alert(failed > 0
        ? `Fixed ${fixed.length}. ${failed} could not be saved. Please try again.`
        : `✅ Fixed ${fixed.length} end date(s). The old values are saved in the History tab.`);
      setShowEndFix(false);
    } catch (e: any) {
      alert("Error fixing end dates: " + e.message);
    } finally {
      setIsFixingEnds(false);
    }
  };

  // ── Renewal outreach ──
  const [renewalMonth, setRenewalMonth] = useState<string>(() => getCurrentMonth());

  const getRenewalList = (month: string) =>
    subscribers.filter(s => s.type !== 'monthly' && s.end === month);

  // Renewed = another subscription for the same person (email or name) that starts after this one ends
  const hasRenewed = (s: Subscriber) => {
    const email = (s.billingEmail || '').trim().toLowerCase();
    const name = normName(s.billing || s.recipient);
    return subscribers.some(o =>
      o.id !== s.id && s.end && o.start > s.end &&
      ((email && (o.billingEmail || '').trim().toLowerCase() === email) ||
       (name && normName(o.billing || o.recipient) === name))
    );
  };

  const getRenewalEmails = (list: Subscriber[]) =>
    Array.from(new Set(
      list.map(s => (s.billingEmail || s.recipientEmail || '').trim().toLowerCase())
        .filter(e => e.includes('@'))
    ));

  const getRenewalMessage = (month: string) => {
    const link = renewalUrl || '[add your renewal link in Settings]';
    const isPast = month < getCurrentMonth();
    const subject = "Your Record of the Month Club subscription is wrapping up";
    const body =
`Hi there,

Thank you for being part of The End of All Music's Record of the Month Club!

${isPast
  ? `Your subscription's final record shipped in ${fmt(month)}, and we'd love to have you back.`
  : `Your subscription's final record ships in ${fmt(month)}. Don't miss what's coming next.`}

Renew here: ${link}

If you have any questions, just reply to this email.

Thanks for supporting independent record stores!
The End of All Music`;
    return { subject, body };
  };

  const copyText = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    alert(`Copied ${label} to clipboard.`);
  };

  // ── Address override ──
  const saveAddressOverride = async (sub: Subscriber, addr: Subscriber['address_override']) => {
    const { error } = await supabase.from('subscribers').update({ address_override: addr }).eq('id', sub.id);
    if (error) {
      alert(/address_override/i.test(error.message)
        ? "Couldn't save: the database setup step hasn't been run yet. Run lockdown.sql in Supabase first."
        : "Couldn't save address: " + error.message);
      return;
    }
    setSubscribers(prev => prev.map(s => s.id === sub.id ? { ...s, address_override: addr } : s));
    setDetailSub(prev => prev && prev.id === sub.id ? { ...prev, address_override: addr } : prev);
    logAction(addr ? "Address Override Set" : "Address Override Cleared",
      addr ? `${sub.recipient} (#${sub.order}) → ${addr.street1}, ${addr.city}, ${addr.state} ${addr.zip}` : `${sub.recipient} (#${sub.order}) back to BigCommerce address`,
      'subscriber');
    alert(addr ? "Address saved. Exports will use it." : "Override cleared.");
  };

  // ── Pirate Ship results import ──
  // Reads the CSV Pirate Ship gives you after buying labels, matches each row to a
  // subscriber, shows a preview, and only then marks them shipped + saves tracking.
  type PSMatch = { sub: Subscriber; tracking: string; via: 'order' | 'name' };
  const [psImport, setPsImport] = useState<{ matches: PSMatch[]; unmatched: string[]; month: string } | null>(null);
  const [isApplyingPs, setIsApplyingPs] = useState(false);
  const psFileRef = useRef<HTMLInputElement>(null);

  const parseCsv = (text: string): string[][] => {
    const rows: string[][] = [];
    let row: string[] = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.some(v => v.trim() !== '')) rows.push(row);
        row = [];
      } else cell += c;
    }
    row.push(cell);
    if (row.some(v => v.trim() !== '')) rows.push(row);
    return rows;
  };

  const normName = (n: string) => (n || '').toLowerCase().replace(/[^a-z]/g, '');

  const handlePirateShipFile = async (file: File) => {
    const rows = parseCsv(await file.text());
    if (rows.length < 2) { alert("That file looks empty."); return; }

    const headers = rows[0].map(h => h.toLowerCase().trim());
    const col = (re: RegExp) => headers.findIndex(h => re.test(h));
    const trackCol = col(/tracking/);
    const orderCol = col(/order|reference/);
    const nameCol = col(/^(recipient|name|to name|ship to name|full name)/);

    if (trackCol < 0) {
      alert("Couldn't find a Tracking column in that file. Make sure you exported the shipments AFTER buying labels in Pirate Ship.");
      return;
    }

    const month = selectedMonth;
    const candidates = subscribers.filter(s => isActiveForMonth(s, month) && s.delivery === 'ship');
    const byOrder = new Map(candidates.map(s => [(s.order || '').replace('#', '').trim(), s]));
    const used = new Set<string>();
    const matches: PSMatch[] = [];
    const unmatched: string[] = [];

    rows.slice(1).forEach(r => {
      const tracking = (r[trackCol] || '').trim();
      if (!tracking) return;
      const orderVal = orderCol >= 0 ? (r[orderCol] || '').replace('#', '').trim() : '';
      const nameVal = nameCol >= 0 ? (r[nameCol] || '').trim() : '';

      let sub = orderVal ? byOrder.get(orderVal) : undefined;
      let via: 'order' | 'name' = 'order';
      if (!sub && nameVal) {
        const hits = candidates.filter(s => !used.has(s.id) && normName(s.recipient) === normName(nameVal));
        if (hits.length === 1) { sub = hits[0]; via = 'name'; }  // only match by name if it's unambiguous
      }
      if (sub && !used.has(sub.id)) {
        used.add(sub.id);
        matches.push({ sub, tracking, via });
      } else {
        unmatched.push(`${nameVal || '(no name)'}${orderVal ? ` #${orderVal}` : ''} – ${tracking}`);
      }
    });

    setPsImport({ matches, unmatched, month });
  };

  const applyPirateShipImport = async () => {
    if (!psImport) return;
    const { matches, month } = psImport;
    setIsApplyingPs(true);
    try {
      let trackingSaved = true;
      const results = await Promise.all(matches.map(async ({ sub, tracking }) => {
        const shipped = Array.from(new Set([...(sub.shipped_months || []), month]));
        const track = { ...(sub.tracking || {}), [month]: tracking };
        let res = await supabase.from('subscribers').update({ shipped_months: shipped, tracking: track }).eq('id', sub.id);
        // If the tracking column hasn't been added yet, still mark shipped
        if (res.error && /tracking/i.test(res.error.message)) {
          trackingSaved = false;
          res = await supabase.from('subscribers').update({ shipped_months: shipped }).eq('id', sub.id);
        }
        return { sub, shipped, track, ok: !res.error };
      }));

      const ok = results.filter(r => r.ok);
      const byId = new Map(ok.map(r => [r.sub.id, r]));
      setSubscribers(prev => prev.map(s => {
        const r = byId.get(s.id);
        return r ? { ...s, shipped_months: r.shipped, tracking: trackingSaved ? r.track : s.tracking } : s;
      }));

      logAction(
        "Imported Pirate Ship Results",
        `Marked ${ok.length} shipped for ${fmt(month)}: ` + ok.map(r => `#${r.sub.order} ${r.sub.recipient}`).join('; '),
        'shipping'
      );

      alert(
        `✅ Marked ${ok.length} subscriber(s) as shipped for ${fmt(month)}.` +
        (results.length - ok.length > 0 ? `\n${results.length - ok.length} could not be saved.` : '') +
        (trackingSaved ? '' : `\n\nTracking numbers were NOT saved because the database setup step hasn't been run yet (see lockdown.sql).`)
      );
      setPsImport(null);
    } catch (e: any) {
      alert("Import error: " + e.message);
    } finally {
      setIsApplyingPs(false);
    }
  };

  async function deleteSubscriber(id: string) {
    if (!confirm("Are you sure you want to permanently remove this subscriber? This cannot be undone.")) return;
    
    const { error } = await supabase.from('subscribers').delete().eq('id', id);
    if (error) {
      alert("Error deleting: " + error.message);
    } else {
      setSubscribers(prev => prev.filter(s => s.id !== id));
      setDetailSub(null);
      logAction("Deleted Subscriber", `Subscriber removed from database.`, 'subscriber');
    }
  }

  async function toggleShip(id: string, monthOverride?: string) {
    const targetMonth = monthOverride || m;
    const sub = subscribers.find(s => s.id === id);
    if (!sub) return;

    const currentMonths = sub.shipped_months || [];
    const isShipped = currentMonths.includes(targetMonth);
    
    let newMonths;
    if (isShipped) {
      newMonths = currentMonths.filter(mo => mo !== targetMonth);
    } else {
      newMonths = [...currentMonths, targetMonth];
    }

    // Optimistic update
    setSubscribers(prev => prev.map(s => s.id === id ? { ...s, shipped_months: newMonths } : s));
    if (detailSub && detailSub.id === id) {
      setDetailSub({ ...detailSub, shipped_months: newMonths });
    }

    // DB Update
    const { error } = await supabase
      .from('subscribers')
      .update({ shipped_months: newMonths })
      .eq('id', id);
    
    if (error) {
      console.error("Error updating shipping:", error);
      fetchData(); // Rollback
    } else {
      logAction(
        isShipped ? "Unmarked Shipping" : "Marked Shipped",
        `${sub?.recipient} marked as ${!isShipped ? 'shipped' : 'unshipped'} for ${fmt(targetMonth)}`,
        'shipping'
      );
    }
  }

  async function bulkToggleShip(ids: string[], shouldShip: boolean, skipConfirm = false) {
    if (ids.length === 0) return;
    if (!skipConfirm && !confirm(`Are you sure you want to mark ${ids.length} subscribers as ${shouldShip ? 'shipped' : 'unshipped'}?`)) return;
    
    setIsBulkLoading(true);
    
    // Create new shipped_months for each affected subscriber
    const updatedSubs = subscribers.map(s => {
      if (!ids.includes(s.id)) return s;
      const currentMonths = s.shipped_months || [];
      const newMonths = shouldShip 
        ? Array.from(new Set([...currentMonths, m]))
        : currentMonths.filter(mo => mo !== m);
      return { ...s, shipped_months: newMonths };
    });

    // Optimistic update
    setSubscribers(updatedSubs);

    // Update DB
    try {
      // We have to do them one by one or use a RPC. 
      // For ~150-200, one by one is slow but simple. 
      // Let's try Promise.all
      await Promise.all(ids.map(async (id) => {
        const sub = updatedSubs.find(s => s.id === id);
        return supabase.from('subscribers').update({ shipped_months: sub?.shipped_months }).eq('id', id);
      }));

      logAction(
        shouldShip ? "Bulk Shipped" : "Bulk Unshipped",
        `${ids.length} subscribers marked as ${shouldShip ? 'shipped' : 'unshipped'} for ${fmt(m)}`,
        'shipping'
      );
    } catch (e) {
      console.error("Bulk update error:", e);
      alert("Error during bulk update. Refreshing data.");
      fetchData();
    } finally {
      setIsBulkLoading(false);
    }
  }

  async function updateSubscriber(
    id: string, 
    billing: string, 
    billingEmail: string, 
    recipient: string, 
    recipientEmail: string, 
    order: string, 
    type: string, 
    delivery: string, 
    start: string, 
    end: string | null, 
    signupDate: string | null
  ) {
    // Optimistic
    setSubscribers(prev => prev.map(s => s.id === id ? { 
      ...s, 
      billing, 
      billingEmail, 
      recipient, 
      recipientEmail, 
      order, 
      type: type as any, 
      delivery: delivery as any, 
      start, 
      end, 
      signupDate: signupDate || undefined 
    } : s));

    const { error } = await supabase.from('subscribers').update({
      billing_name: billing,
      billing_email: billingEmail,
      recipient_name: recipient,
      recipient_email: recipientEmail,
      order_id: order,
      subscription_type: type,
      delivery_method: delivery,
      start_month: start,
      end_month: end,
      signup_date: signupDate
    }).eq('id', id);

    if (error) {
      alert("Error saving: " + error.message);
      fetchData();
    } else {
      logAction("Updated Subscriber", `Details updated for ${recipient}`, 'subscriber');
      alert("Subscriber updated successfully!");
    }
  }

  async function updateCatalog(
    month: string, 
    artist: string, 
    album: string, 
    label: string, 
    contact: string, 
    notes: string, 
    wholesaleCost: number,
    predictedNew: number,
    damageBuffer: number,
    shopExtras: number,
    jxnSubs: number,
    workflow?: Record<string, boolean>
  ) {
    // Optimistic
    setCatalogData(prev => ({
      ...prev,
      [month]: { artist, album, label, contact, notes, wholesaleCost, predictedNew, damageBuffer, shopExtras, jxnSubs, workflow: workflow || prev[month]?.workflow || {} }
    }));
    setDetailCatalogMonth(null);

    // DB Update
    const { error } = await supabase.from('catalog').upsert({
      month,
      artist,
      album,
      label,
      contact_info: contact,
      notes,
      wholesale_cost: wholesaleCost,
      predicted_new: predictedNew,
      damage_buffer: damageBuffer,
      shop_extras: shopExtras,
      jxn_subs: jxnSubs,
      workflow: workflow || catalogData[month]?.workflow || {}
    }, { onConflict: 'month' });

    if (error) {
      console.error("Error updating catalog:", error);
      alert("Error saving catalog: " + error.message);
      fetchData(); // rollback
    } else {
      logAction(
        "Updated Catalog",
        `Changed ${fmt(month)} to ${artist} — ${album}.`,
        'catalog'
      );
      alert("Catalog updated successfully!");
    }
  }

  async function toggleWorkflowItem(month: string, item: string) {
    const current = catalogData[month]?.workflow || {};
    const updated = { ...current, [item]: !current[item] };
    
    // Optimistic
    setCatalogData(prev => ({
      ...prev,
      [month]: { ...prev[month], workflow: updated }
    }));

    await supabase.from('catalog').update({ workflow: updated }).eq('month', month);
    logAction("Workflow Update", `${item} toggled for ${fmt(month)}`, 'catalog');
  }

  const [isSyncingBC, setIsSyncingBC] = useState(false);

  const syncShippedWithBigCommerce = async () => {
    const activeForMonth = subscribers.filter(s => isActiveForMonth(s, selectedMonth));
    const orderIds = activeForMonth.map(s => s.order).filter(Boolean);

    if (orderIds.length === 0) {
      alert("No subscribers found with BigCommerce orders for this month.");
      return;
    }

    if (!confirm(`This will check BigCommerce for all ${activeForMonth.length} active subscribers for ${fmt(selectedMonth)} and restore their exact shipping status based on whether shipments exist in BigCommerce.\n\nContinue?`)) {
      return;
    }

    setIsSyncingBC(true);

    try {
      const { data, error } = await supabase.functions.invoke('bigcommerce-bridge', {
        body: { action: 'check_orders_fulfillment', orderIds }
      });

      if (error || !data || data.error) {
        throw new Error(error?.message || data?.error || "Failed to communicate with BigCommerce");
      }

      let restoredShippedCount = 0;
      let restoredUnshippedCount = 0;

      // Update subscriber shipped_months based on BigCommerce fulfillment state
      const updatedSubscribers = subscribers.map(s => {
        if (!isActiveForMonth(s, selectedMonth)) return s;

        const rawOrder = s.order || "";
        const bcInfo = data[rawOrder] || data[rawOrder.replace("#", "")];

        if (!bcInfo) return s;

        const isActuallyShippedInBC = bcInfo.hasShipment || bcInfo.status === 'Shipped' || bcInfo.status === 'Completed';
        const currentShipped = s.shipped_months || [];
        const hasMonth = currentShipped.includes(selectedMonth);

        let newShippedMonths = [...currentShipped];

        if (isActuallyShippedInBC) {
          restoredShippedCount++;
          if (!hasMonth) newShippedMonths.push(selectedMonth);
        } else {
          restoredUnshippedCount++;
          newShippedMonths = newShippedMonths.filter(m => m !== selectedMonth);
        }

        return {
          ...s,
          shipped_months: newShippedMonths
        };
      });

      // Optimistic update
      setSubscribers(updatedSubscribers);

      // Save to Supabase
      await Promise.all(updatedSubscribers.map(sub => {
        return supabase.from('subscribers').update({ shipped_months: sub.shipped_months }).eq('id', sub.id);
      }));

      logAction(
        "Restored from BigCommerce",
        `Synced shipping status for ${fmt(selectedMonth)}: ${restoredShippedCount} shipped, ${restoredUnshippedCount} unshipped`,
        'shipping'
      );

      alert(`✅ Restored from BigCommerce!\n\n• ${restoredShippedCount} subscribers verified as SHIPPED.\n• ${restoredUnshippedCount} subscribers set to UNSHIPPED (To Ship).`);
    } catch (e: any) {
      console.error("Sync error:", e);
      alert("Error syncing with BigCommerce: " + e.message);
    } finally {
      setIsSyncingBC(false);
    }
  };

  const [isExportingPirateShip, setIsExportingPirateShip] = useState(false);

  // Helper to identify subscribers requiring special attention or having notes
  const hasSpecialAttentionOrNotes = (s: Subscriber) => {
    const hasFlag = !!s.flag;
    const hasGeneralNotes = !!(s.notes && s.notes.trim().length > 0);
    const hasMonthlyNote = !!(s.monthly_notes?.[selectedMonth] && s.monthly_notes[selectedMonth].trim().length > 0);
    return hasFlag || hasGeneralNotes || hasMonthlyNote;
  };

  const generateAndDownloadPirateShipCSV = async (toExport: Subscriber[], batchLabel: string) => {
    if (toExport.length === 0) {
      alert(`No subscribers found to export for ${batchLabel}.`);
      return;
    }

    setIsExportingPirateShip(true);

    try {
      // 1. Gather all order IDs
      const orderIds = toExport.map(s => s.order).filter(Boolean);

      // 2. Fetch live shipping addresses from BigCommerce
      let bcAddresses: Record<string, any> = {};
      try {
        const { data, error } = await supabase.functions.invoke('bigcommerce-bridge', {
          body: { action: 'fetch_addresses', orderIds }
        });
        if (!error && data && !data.error) {
          bcAddresses = data;
        } else if (error) {
          console.warn("BigCommerce address fetch error:", error);
        }
      } catch (e) {
        console.warn("Could not fetch BC addresses directly:", e);
      }

      // 3. Current Month record info for packing notes
      const rec = catalogData[selectedMonth];
      const recordNote = rec && rec.album && rec.album !== "TBD" 
        ? `${rec.artist} - ${rec.album}` 
        : `ROTM ${fmt(selectedMonth)}`;

      // 4. Pirate Ship standard CSV headers
      const headers = [
        "Order Number",
        "Recipient",
        "Company",
        "Address Line 1",
        "Address Line 2",
        "City",
        "State",
        "Zipcode",
        "Country",
        "Email",
        "Phone",
        "Package Type",
        "Weight (lbs)",
        "Weight (oz)",
        "Service",
        "Notes"
      ];

      // 5. Generate rows
      const rows = toExport.map(s => {
        const rawOrder = s.order || "";
        const ov = s.address_override;
        // An address override (set in the subscriber panel) wins over BigCommerce
        const [ovFirst, ...ovRest] = (ov?.name || '').split(' ');
        const addr = ov
          ? { first_name: ovFirst, last_name: ovRest.join(' '), street_1: ov.street1, street_2: ov.street2 || '', city: ov.city, state: ov.state, zip: ov.zip, country: ov.country || 'US' }
          : (bcAddresses[rawOrder] || bcAddresses[rawOrder.replace("#", "")] || {});
        
        const fullName = addr.first_name 
          ? `${addr.first_name} ${addr.last_name || ''}`.trim() 
          : (s.recipient || s.billing);
          
        const street1 = addr.street_1 || "";
        const street2 = addr.street_2 || "";
        const city = addr.city || "";
        const state = addr.state || "";
        const zip = addr.zip || "";
        const country = addr.country || addr.country_iso2 || "US";
        const email = addr.email || s.recipientEmail || s.billingEmail || "";
        const phone = addr.phone || "";
        const company = addr.company || "";
        const monthlyNote = s.monthly_notes?.[selectedMonth] 
          ? ` [Note: ${s.monthly_notes[selectedMonth]}]` 
          : (s.notes ? ` [Note: ${s.notes}]` : "");
        const notes = `${recordNote}${monthlyNote}`;

        return [
          `"${rawOrder}"`,
          `"${fullName.replace(/"/g, '""')}"`,
          `"${company.replace(/"/g, '""')}"`,
          `"${street1.replace(/"/g, '""')}"`,
          `"${street2.replace(/"/g, '""')}"`,
          `"${city.replace(/"/g, '""')}"`,
          `"${state.replace(/"/g, '""')}"`,
          `"${zip.replace(/"/g, '""')}"`,
          `"${country.replace(/"/g, '""')}"`,
          `"${email.replace(/"/g, '""')}"`,
          `"${phone.replace(/"/g, '""')}"`,
          `"Box"`,
          `"1"`,
          `"4"`,
          `"Media Mail"`,
          `"${notes.replace(/"/g, '""')}"`
        ];
      });

      const csvContent = [
        headers.join(","),
        ...rows.map(r => r.join(","))
      ].join("\n");

      const fileSlug = batchLabel.toLowerCase().replace(/\s+/g, '-');

      // 6. Download file
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `PirateShip-ROTM-${selectedMonth}-${fileSlug}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      logAction(
        `Exported Pirate Ship (${batchLabel})`,
        `Exported ${toExport.length} shipping labels for ${fmt(selectedMonth)} (USPS Media Mail)`,
        'shipping'
      );

      const markAsShipped = confirm(
        `✅ ${batchLabel} CSV downloaded with ${toExport.length} shipments!\n\nWould you like to mark these ${toExport.length} subscribers as SHIPPED for ${fmt(selectedMonth)}?`
      );
      if (markAsShipped) {
        await bulkToggleShip(toExport.map(s => s.id), true, true);
      }
    } catch (e: any) {
      console.error("Export error:", e);
      alert("Error generating shipping batch: " + e.message);
    } finally {
      setIsExportingPirateShip(false);
    }
  };

  const exportCleanBatch = () => {
    const cleanToExport = activeSubs.filter(s => 
      s.delivery === 'ship' && 
      !shipped.has(s.id) && 
      s.type !== 'monthly' && 
      !hasSpecialAttentionOrNotes(s)
    );

    if (cleanToExport.length === 0) {
      alert(`No pending clean (no notes/flags) fixed-term subscribers found for ${fmt(selectedMonth)}.`);
      return;
    }

    generateAndDownloadPirateShipCSV(cleanToExport, "Clean Batch (Fixed-Term)");
  };

  const exportMonthlyBatch = () => {
    const allPendingMonthly = activeSubs.filter(s => 
      s.delivery === 'ship' && 
      !shipped.has(s.id) && 
      s.type === 'monthly'
    );

    if (allPendingMonthly.length === 0) {
      alert(`No pending monthly subscribers found to ship for ${fmt(selectedMonth)}.`);
      return;
    }

    const selectedList = allPendingMonthly.filter(s => selectedMonthlyIds.has(s.id));

    if (selectedList.length === 0) {
      if (confirm(`You have not selected any individual monthly subscribers yet.\n\nWould you like to export all ${allPendingMonthly.length} pending monthly subscribers now?\n\n(Tip: Click "+ Add to Batch" on monthly subscribers to pick 5 or 6 at a time)`)) {
        generateAndDownloadPirateShipCSV(allPendingMonthly, "Monthly Batch");
      }
      return;
    }

    generateAndDownloadPirateShipCSV(selectedList, `Monthly Batch (${selectedList.length})`);
    setSelectedMonthlyIds(prev => {
      const next = new Set(prev);
      selectedList.forEach(s => next.delete(s.id));
      return next;
    });
  };

  const exportAttentionBatch = () => {
    const allPendingAttention = activeSubs.filter(s => 
      s.delivery === 'ship' && 
      !shipped.has(s.id) && 
      hasSpecialAttentionOrNotes(s)
    );

    if (allPendingAttention.length === 0) {
      alert(`No pending subscribers with special notes or flags found for ${fmt(selectedMonth)}.`);
      return;
    }

    const selectedList = allPendingAttention.filter(s => selectedAttentionIds.has(s.id));

    if (selectedList.length === 0) {
      if (confirm(`You have not individually checked any attention subscribers yet.\n\nWould you like to export all ${allPendingAttention.length} pending attention subscribers now?`)) {
        generateAndDownloadPirateShipCSV(allPendingAttention, "Attention Batch");
      }
      return;
    }

    generateAndDownloadPirateShipCSV(selectedList, "Attention Batch");
  };

  const downloadShippingCSV = () => {
    // 1. Filter for "Ship" subscribers who haven't shipped yet
    const toExport = activeSubs.filter(s => s.delivery === 'ship' && !shipped.has(s.id));
    
    if (toExport.length === 0) {
      alert("No pending shipments found to export.");
      return;
    }

    // 2. Define headers
    const headers = ["Order ID", "Recipient Name", "Recipient Email", "Billing Name", "Billing Email", "Notes", "Monthly Note"];
    
    // 3. Create CSV rows
    const rows = toExport.map(s => [
      `"${s.order || ''}"`,
      `"${s.recipient}"`,
      `"${s.recipientEmail || ''}"`,
      `"${s.billing}"`,
      `"${s.billingEmail || ''}"`,
      `"${(s.notes || '').replace(/"/g, '""')}"`,
      `"${(s.monthly_notes?.[selectedMonth] || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(r => r.join(","))
    ].join("\n");

    // 4. Trigger download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `ROTM-Shipping-${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getBCOrderLink = (orderNum: string) => {
    if (!bcStoreUrl || !orderNum || orderNum === "INSTORE") return null;
    
    // Clean up order number (remove # if present)
    const cleanOrder = orderNum.toString().replace("#", "").trim();
    if (!cleanOrder) return null;

    let cleanUrl = bcStoreUrl.trim().replace(/\/+$/, "");
    
    // If it's a full URL like store-xyz.mybigcommerce.com/manage/dashboard
    // Extract the base domain + /manage
    if (cleanUrl.includes(".mybigcommerce.com")) {
      const match = cleanUrl.match(/^(https?:\/\/[^\/]+)/);
      if (match) {
        cleanUrl = `${match[1]}/manage`;
      }
    }

    if (!cleanUrl.includes("/manage")) {
      cleanUrl = `${cleanUrl}/manage`;
    }
    
    return `${cleanUrl}/orders?keywords=${cleanOrder}`;
  };

  const OrderLink = ({ order }: { order: string }) => {
    const link = getBCOrderLink(order);
    if (!link) return <span className="sub-order">#{order || "—"}</span>;
    return (
      <a 
        href={link} 
        target="_blank" 
        rel="noopener noreferrer" 
        className="sub-order order-link"
        onClick={(e) => e.stopPropagation()}
        title="Search in BigCommerce"
      >
        #{order} <ExternalLink size={8} style={{ marginLeft: 2, display: 'inline' }} />
      </a>
    );
  };

  const SubRow = ({ sub, mode = 'shipping' }: { sub: Subscriber; mode?: 'shipping' | 'directory' }) => {
    const isShipped = shipped.has(sub.id);
    const isNew = isNewThisMonth(sub, m);
    const isLapsing = isLapsingThisMonth(sub, m);
    const isGiftSub = sub.recipient !== sub.billing;
    const st = statusFor(sub, m);
    const isMonthly = sub.type === 'monthly';
    
    return (
      <div 
        className={cn(
          "sub-row", 
          isShipped && mode === 'shipping' && "shipped", 
          sub.flag && "flagged",
          isMonthly && mode === 'directory' && "monthly-row"
        )}
        style={mode === 'directory' ? { height: 60, borderLeft: isMonthly ? "4px solid var(--text3)" : (sub.flag ? "4px solid var(--amber)" : "none") } : {}}
        onClick={() => mode === 'directory' ? setDetailSub(sub) : undefined}
      >
        {mode === 'shipping' && (
          <div className={cn("check-box", isShipped && "checked")} onClick={() => toggleShip(sub.id)}>
            {isShipped && <Check size={14} strokeWidth={3} className="check-mark" />}
          </div>
        )}
        
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="sub-name">
            {sub.recipient}
            {isGiftSub && <span style={{ color: "var(--text3)", fontSize: 11, fontWeight: 400 }}> · Gift from {sub.billing}</span>}
          </div>
          <div className="sub-gift">
            {mode === 'directory' 
              ? (sub.billingEmail || "no email") 
              : (isGiftSub ? `gift from ${sub.billing}` : (sub.billingEmail || ""))}
          </div>
          {sub.monthly_notes?.[selectedMonth] && (
            <div style={{ 
              marginTop: 4, 
              fontSize: 11, 
              color: "#b45309", 
              background: "#fffbeb", 
              padding: "4px 8px", 
              borderRadius: 4, 
              border: "1px solid #fde68a",
              display: "inline-flex",
              alignItems: "center",
              gap: 6
            }}>
              <AlertTriangle size={10} />
              <strong>{fmt(selectedMonth)} Note:</strong> {sub.monthly_notes[selectedMonth]}
            </div>
          )}
        </div>

        <div className="sub-meta">
          {sub.notes && sub.notes !== "" && (sub.flag || sub.notes.includes("ASK") || sub.notes.includes("!")) &&
            <span className="sub-note" title={sub.notes}>⚑ {sub.notes}</span>}
          
          {isNew && <span className="badge new">New</span>}
          {isLapsing && (
            <span 
              className="badge" 
              style={{ 
                background: "#fef3c7", 
                color: "#92400e", 
                border: "1px solid #fcd34d", 
                fontWeight: 800,
                boxShadow: "0 0 8px rgba(245, 158, 11, 0.2)"
              }}
            >
              ★ Golden Ticket
            </span>
          )}
          {isLapsing && <span className="badge lapsing">Last</span>}
          
          {isMonthly && sub.signupDate && mode === 'directory' && (() => {
            const daysUntil = getDaysUntilRenewal(sub.signupDate);
            if (daysUntil === null) return null;
            
            const isVerySoon = daysUntil <= 3;
            const isSoon = daysUntil <= 7;
            
            return (
              <span 
                className="badge" 
                style={{ 
                  background: isVerySoon ? "#fee2e2" : (isSoon ? "#fffbeb" : "#f0fdf4"), 
                  color: isVerySoon ? "#b91c1c" : (isSoon ? "#b45309" : "var(--green)"), 
                  border: `1px solid ${isVerySoon ? "#fecaca" : (isSoon ? "#fde68a" : "#dcfce7")}`,
                  fontWeight: 600
                }}
              >
                {daysUntil === 0 ? "Renews today!" : `Renews in ${daysUntil} ${daysUntil === 1 ? 'day' : 'days'}`}
              </span>
            );
          })()}

          {auditResults[sub.id] && (
            <span 
              className={cn("badge", (auditResults[sub.id].status === 'Shipped' || auditResults[sub.id].status === 'Completed') ? 'ship' : 'flag')}
              title={auditResults[sub.id].tracking ? `Tracking: ${auditResults[sub.id].tracking}` : undefined}
            >
              BC: {auditResults[sub.id].status}
              {auditResults[sub.id].tracking && (
                <span style={{ marginLeft: 4, opacity: 0.8, fontSize: '9px', borderLeft: '1px solid currentColor', paddingLeft: 4 }}>
                  {auditResults[sub.id].tracking}
                </span>
              )}
            </span>
          )}
          
          <span className={cn("badge", sub.type.replace("-", ""))} style={{ background: "var(--surface2)", color: "var(--text2)" }}>{sub.type}</span>
          
          <span style={{ fontFamily: "DM Mono,monospace", fontSize: 10, color: "var(--text3)" }}>
            {fmt(sub.start)} → {fmt(sub.end)}
          </span>
          
          <span className={cn("badge", st)} style={{
            background: st === "active" ? "#dcfce7" : st === "lapsed" ? "#fee2e2" : "#e0e7ff",
            color: st === "active" ? "var(--green)" : st === "lapsed" ? "var(--red)" : "var(--text3)"
          }}>
            {st}
          </span>

          <span className={cn("badge", sub.delivery)}>{sub.delivery}</span>
          
          <OrderLink order={sub.order} />

          {sub.tracking?.[selectedMonth] && (
            <a
              href={`https://tools.usps.com/go/TrackConfirmAction?tLabels=${encodeURIComponent(sub.tracking[selectedMonth])}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              title={`USPS tracking: ${sub.tracking[selectedMonth]}`}
              style={{ fontFamily: "DM Mono,monospace", fontSize: 10, color: "#0284c7", textDecoration: "none", border: "1px solid #bae6fd", background: "#f0f9ff", borderRadius: 4, padding: "2px 6px" }}
            >
              📦 …{sub.tracking[selectedMonth].slice(-6)}
            </a>
          )}
          
          {sub.delivery === 'ship' && sub.type !== 'monthly' && !isShipped && hasSpecialAttentionOrNotes(sub) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleAttentionSelection(sub.id);
              }}
              style={{
                background: selectedAttentionIds.has(sub.id) ? "#d97706" : "var(--surface2)",
                color: selectedAttentionIds.has(sub.id) ? "#ffffff" : "var(--text2)",
                border: selectedAttentionIds.has(sub.id) ? "1px solid #b45309" : "1px solid var(--border2)",
                borderRadius: 4,
                padding: "3px 8px",
                fontSize: 10,
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontFamily: "var(--font-mono)",
                boxShadow: selectedAttentionIds.has(sub.id) ? "0 1px 3px rgba(217, 119, 6, 0.3)" : "none"
              }}
              title={selectedAttentionIds.has(sub.id) ? "Included in Attention Batch Export (Click to remove)" : "Click to include in Attention Batch Export"}
            >
              {selectedAttentionIds.has(sub.id) ? "✓ Ready for Export" : "+ Add to Export"}
            </button>
          )}

          {sub.delivery === 'ship' && sub.type === 'monthly' && !isShipped && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleMonthlySelection(sub.id);
              }}
              style={{
                background: selectedMonthlyIds.has(sub.id) ? "#4f46e5" : "var(--surface2)",
                color: selectedMonthlyIds.has(sub.id) ? "#ffffff" : "var(--text2)",
                border: selectedMonthlyIds.has(sub.id) ? "1px solid #4338ca" : "1px solid var(--border2)",
                borderRadius: 4,
                padding: "3px 8px",
                fontSize: 10,
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontFamily: "var(--font-mono)",
                boxShadow: selectedMonthlyIds.has(sub.id) ? "0 1px 3px rgba(79, 70, 229, 0.3)" : "none"
              }}
              title={selectedMonthlyIds.has(sub.id) ? "Included in Monthly Batch (Click to remove)" : "Click to add to Monthly Batch"}
            >
              {selectedMonthlyIds.has(sub.id) ? "✓ Ready in Batch" : "+ Add to Batch"}
            </button>
          )}

          <button 
            style={{ background: "none", border: "1px solid #2e2e2e", color: "#888", borderRadius: "4px", padding: "3px 8px", cursor: "pointer", fontSize: "10px", fontFamily: "DM Mono,monospace" }}
            onClick={(e) => { e.stopPropagation(); setDetailSub(sub); }}
          >
            View
          </button>
        </div>
      </div>
    );
  };

  const copyEmails = (list: string[], label: string) => {
    const emailStr = list.join(", ");
    navigator.clipboard.writeText(emailStr);
    alert(`Copied ${list.length} ${label} emails to clipboard.`);
  };

  const printGoldenTickets = () => {
    const lapsing = subscribers.filter(s => isActiveForMonth(s, selectedMonth) && isLapsingThisMonth(s, selectedMonth));
    const win = window.open("", "_blank");
    if (!win) return;

    const qrUrl = renewalUrl ? `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(renewalUrl)}` : null;

    win.document.write(`
      <html>
        <head>
          <title>ROTM Golden Tickets - ${fmt(selectedMonth)}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700;800&family=DM+Mono&display=swap');
            body { font-family: 'DM Sans', sans-serif; padding: 0.25in; color: #000; margin: 0; }
            .grid { 
              display: grid; 
              grid-template-columns: 1fr 1fr; 
              gap: 15px;
              width: 100%;
            }
            .ticket { 
              border: 2px solid #000; 
              padding: 18px; 
              position: relative; 
              height: 3.2in; /* Roughly 3 rows of these fit on an 11in page */
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              background: #fff;
              page-break-inside: avoid;
              box-sizing: border-box;
            }
            .header-row { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #000; padding-bottom: 8px; }
            .header { font-weight: 800; font-size: 18px; text-transform: uppercase; letter-spacing: 0.05em; }
            .logo { height: 32px; width: auto; }
            .sub-header { font-weight: 700; font-size: 12px; margin-top: 12px; color: #666; text-transform: uppercase; }
            .recipient { font-size: 18px; font-weight: 800; margin-top: 4px; color: #000; }
            .message { font-size: 11px; line-height: 1.4; margin-top: 8px; flex: 1; }
            .footer { display: flex; align-items: flex-end; justify-content: space-between; margin-top: 10px; border-top: 1px dashed #ccc; padding-top: 8px; }
            .qr-container { width: 65px; height: 60px; border: 1px solid #eee; padding: 5px; background: #fff; }
            .qr-container img { width: 100%; height: 100%; }
            .contact-info { font-family: 'DM Mono', monospace; font-size: 9px; color: #444; line-height: 1.3; }
            @media print {
              .no-print { display: none; }
              body { padding: 0.25in; }
              .grid { gap: 10px; }
            }
          </style>
        </head>
        <body>
          <div class="no-print" style="margin-bottom: 20px; padding: 10px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 4px; font-size: 13px; color: #92400e;">
            <strong>Golden Ticket Generator:</strong> Found ${lapsing.length} subscribers on their last record. 
            This layout is optimized to print <strong>6 per page</strong>.
            Press <strong>Cmd+P</strong> to print.
          </div>
          
          <div class="grid">
            ${lapsing.map(s => `
              <div class="ticket">
                <div>
                  <div class="header-row">
                    <div class="header">TIME TO RENEW</div>
                    <img src="${logo}" class="logo" />
                  </div>
                  <div class="sub-header">This is your last record!</div>
                  <div class="recipient">${s.recipient}</div>
                  <div class="message">
                    We hope you've enjoyed the tunes. Don't miss a month and renew now by scanning the QR code or going to <strong>theendofallmusic.com</strong>.
                    <br><br>
                    Wanna chat with a real person about your ROTM Club? 
                    Give us a call: <strong>662-281-1909</strong>.
                  </div>
                </div>
                <div class="footer">
                  <div class="contact-info">
                    Order Ref: #${s.order || 'N/A'}<br>
                    End Month: ${fmt(selectedMonth)}<br>
                    theendofallmusic.com
                  </div>
                  ${qrUrl ? `
                    <div style="text-align: center;">
                      <div class="qr-container"><img src="${qrUrl}" /></div>
                      <div style="font-size: 7px; font-weight: 700; margin-top: 2px;">SCAN TO RENEW</div>
                    </div>
                  ` : ''}
                </div>
              </div>
            `).join('')}
          </div>
        </body>
      </html>
    `);
    win.document.close();
  };

  const printPickupList = () => {
    const pickups = activeSubs.filter(s => s.delivery === "pickup").sort((a, b) => a.recipient.localeCompare(b.recipient));
    const cat = catalogData[selectedMonth];
    const win = window.open("", "_blank");
    if (!win) return;

    win.document.write(`
      <html>
        <head>
          <title>ROTM Pickup Checklist - ${fmt(selectedMonth)}</title>
          <style>
            body { font-family: sans-serif; padding: 40px; color: #000; }
            h1 { margin-bottom: 5px; font-size: 24px; }
            .month { font-size: 18px; color: #666; margin-bottom: 20px; }
            .album-info { border: 2px solid #000; padding: 15px; margin-bottom: 30px; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border-bottom: 1px solid #ccc; padding: 12px 8px; text-align: left; }
            th { text-transform: uppercase; font-size: 10px; color: #666; }
            .checkbox { width: 24px; height: 24px; border: 1px solid #000; display: inline-block; vertical-align: middle; }
            .recipient { font-weight: bold; font-size: 14px; }
            .order { font-family: monospace; font-size: 12px; color: #444; }
            .notes { font-size: 11px; color: #666; font-style: italic; }
            .badge-last { background: #fee2e2; color: #b91c1c; padding: 2px 4px; border-radius: 3px; font-size: 9px; text-transform: uppercase; font-weight: bold; margin-left: 6px; border: 1px solid #fecaca; }
            @media print {
              .no-print { display: none; }
              body { padding: 0; }
            }
          </style>
        </head>
        <body>
          <div class="no-print" style="margin-bottom: 20px; padding: 10px; background: #eee; border-radius: 4px; font-size: 13px;">
            <strong>Print Preview:</strong> This page is formatted for standard paper. Press <strong>Cmd+P</strong> or <strong>Ctrl+P</strong> to print.
          </div>
          <h1>Record of the Month Pickup Checklist</h1>
          <div class="month">${fmt(selectedMonth)}</div>
          
          <div class="album-info">
            <strong>Current Selection:</strong> ${cat ? `${cat.artist} — ${cat.album}` : 'No record assigned'}
            ${cat?.label ? `<br><small>Label: ${cat.label}</small>` : ''}
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 40px;">Done</th>
                <th>Recipient</th>
                <th>Order #</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              ${pickups.map(s => {
                const isLast = isLapsingThisMonth(s, selectedMonth);
                return `
                <tr>
                  <td><div class="checkbox"></div></td>
                  <td>
                    <div class="recipient">
                      ${s.recipient}
                      ${isLast ? '<span class="badge-last">Last Record</span>' : ''}
                    </div>
                    ${s.recipient !== s.billing ? `<small>Billing: ${s.billing}</small>` : ''}
                  </td>
                  <td class="order">#${s.order || '—'}</td>
                  <td class="notes">${s.notes || ''}</td>
                </tr>
              `;
              }).join('')}
            </tbody>
          </table>
          
          <div style="margin-top: 40px; font-size: 10px; color: #999; text-align: center;">
            Generated on ${new Date().toLocaleDateString()} · End of All Music ROTM System
          </div>
        </body>
      </html>
    `);
    win.document.close();
  };

  if (loading) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--surface)' }}>
        <Loader2 className="animate-spin" size={24} color="var(--text3)" />
      </div>
    );
  }

  return (
    <div className="app">
      {/* ZEN BAR */}
      <div style={{ background: "var(--text3)", color: "#fff", padding: "6px 20px", textAlign: "center", fontSize: "11px", fontWeight: 500, letterSpacing: "0.03em", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
        <Sparkles size={10} />
        {zenQuote}
      </div>

      {/* NAV */}
      <nav className="nav">
        <div className="nav-logo">
          <img src={logo} alt="End of All Music" />
          <div className="nav-title">Record of the<br />Month Club</div>
        </div>
        <div className="nav-tabs">
        {[
          { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={15} /> },
          { key: 'attention', label: 'Action Center', icon: (
            <div style={{ position: 'relative', display: 'flex' }}>
              <AlertTriangle size={15} />
              {subscribers.filter(s => isActiveForMonth(s, selectedMonth) && (s.flag || s.monthly_notes?.[selectedMonth] || isLapsingThisMonth(s, selectedMonth))).length > 0 && (
                <div style={{ position: 'absolute', top: -4, right: -4, width: 8, height: 8, background: 'var(--red)', borderRadius: '50%', border: '2px solid var(--surface)' }} />
              )}
            </div>
          ) },
          { key: 'incoming', label: 'Incoming', icon: <Inbox size={15} /> },
          { key: 'catalog', label: 'Catalog', icon: <Disc size={15} /> },
          { key: 'history', label: 'History', icon: <HistoryIcon size={15} /> },
          { key: 'contacts', label: 'Contacts', icon: <Contact size={15} /> },
          { key: 'howto', label: 'How-To', icon: <HelpCircle size={15} /> },
          { key: 'add', label: 'Add Sub', icon: <Plus size={15} /> },
          { key: 'settings', label: '', icon: <Settings size={16} /> }
        ].map(({ key, label, icon }) => (
          <button 
            key={key} 
            className={cn("nav-tab", activeTab === key && "active")} 
            onClick={() => setActiveTab(key as Tab)}
            title={key === 'settings' ? 'Settings' : label}
          >
            {icon}{label && <span>{label}</span>}
          </button>
        ))}
        </div>
        <div className="nav-search" style={{ position: "relative" }}>
          <Search size={14} strokeWidth={2.5} color="#555" />
          <input 
            ref={searchRef} 
            className="search-input" 
            placeholder="Search order, name, email…" 
            value={searchQ}
            onChange={e => { setSearchQ(e.target.value); setShowSearch(true); }}
            onFocus={() => setShowSearch(true)}
            onBlur={() => setTimeout(() => setShowSearch(false), 200)} 
          />
          {showSearch && searchResults.length > 0 && (
            <div className="search-overlay">
              {searchResults.map(s => (
                <div key={s.id} className="search-result" onClick={() => { setDetailSub(s); setSearchQ(""); setShowSearch(false); }}>
                  <div className="sr-name">
                    {s.recipient}
                    {s.recipient !== s.billing && <span style={{ color: "#666", fontWeight: 400 }}> · from {s.billing}</span>}
                  </div>
                  <div className="sr-meta">
                    <OrderLink order={s.order} />
                    <span>{s.type}</span>
                    <span>{fmt(s.start)} → {fmt(s.end)}</span>
                    <span className={cn("badge", statusFor(s, m))} style={{ fontSize: "9px" }}>{statusFor(s, m)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </nav>

      <div className="content">
        {/* ── DASHBOARD ── */}
        {activeTab === "dashboard" && (
          <>
            <div className="month-bar">
              <div className="month-scroll" ref={monthScrollRef}>
                {dbMonths.map(mo => (
                  <button 
                    key={mo} 
                    className={cn("month-btn", selectedMonth === mo && "active", mo === getCurrentMonth() && "current-month")} 
                    onClick={() => setSelectedMonth(mo)}
                  >
                    {fmt(mo)}
                  </button>
                ))}
                <button className="month-btn month-add" onClick={addMonth} title="Add New Month">
                  <Plus size={14} />
                </button>
              </div>
              {catalogData[m] && (
                <div className="album-pill" title={`${catalogData[m].artist} — ${catalogData[m].album}`}>
                  <Disc size={14} strokeWidth={2} />
                  <span><strong>{catalogData[m].artist}</strong> — {catalogData[m].album}</span>
                </div>
              )}
            </div>

            <div className="stats-strip">
              <div className="stat-cell">
                <div className="stat-label">Active Subs</div>
                <div className="stat-value green">{activeSubs.length}</div>
                <div className="stat-sub">total for {fmt(m)}</div>
              </div>
              <div className="stat-cell">
                <div className="stat-label">To Ship</div>
                <div className="stat-value green">{shipSubs.length}</div>
                <div className="stat-sub">{pickupSubs.length} pickup</div>
              </div>
              <div className="stat-cell">
                <div className="stat-label">TOTAL SUBS</div>
                <div className="stat-value amber">{shippedCount} / {totalToShip}</div>
                <div className="stat-sub">{totalToShip - shippedCount} remaining</div>
              </div>
              <div className="stat-cell">
                <div className="stat-label">New This Month</div>
                <div className="stat-value" style={{ color: "var(--text3)" }}>{newSubs.length}</div>
                <div className="stat-sub">first record</div>
              </div>
              <div className="stat-cell">
                <div className="stat-label">Lapsing</div>
                <div className="stat-value red">{lapsingSubs.length}</div>
                <div className="stat-sub">last record · {lapsedCount} archived</div>
              </div>
            </div>

            {/* Sub-tab switcher */}
            <div style={{ display: 'flex', borderBottom: '1px solid var(--border)', padding: '0 24px', background: 'var(--surface)', gap: 8 }}>
              <button 
                onClick={() => setViewMode('shipping')} 
                className={cn("nav-tab", viewMode === 'shipping' && "active")}
                style={{ height: 48, fontSize: 11 }}
              >
                <LayoutDashboard size={14} style={{ marginRight: 8 }} /> Shipping Checklist
              </button>
              <button 
                onClick={() => setViewMode('directory')} 
                className={cn("nav-tab", viewMode === 'directory' && "active")}
                style={{ height: 48, fontSize: 11 }}
              >
                <Users size={14} style={{ marginRight: 8 }} /> Subscriber Directory
              </button>
            </div>

            {viewMode === 'shipping' ? (
              <>
                <div className="checklist-header" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div 
                      className={cn("check-box", filteredSubs.length > 0 && filteredSubs.every(s => shipped.has(s.id)) && "checked")}
                      style={{ width: 18, height: 18, borderRadius: 4 }}
                      onClick={() => {
                        const allShipped = filteredSubs.every(s => shipped.has(s.id));
                        bulkToggleShip(filteredSubs.map(s => s.id), !allShipped);
                      }}
                    >
                      {filteredSubs.length > 0 && filteredSubs.every(s => shipped.has(s.id)) && <Check size={12} strokeWidth={4} color="#fff" />}
                    </div>
                    <div className="checklist-title">Shipping Checklist</div>
                    {isBulkLoading && <Loader2 size={14} className="animate-spin" style={{ color: 'var(--text3)' }} />}
                  </div>
                  <div className="progress-track" style={{ flex: 1 }}>
                    <div 
                      className="progress-fill" 
                      style={{ width: `${totalToShip > 0 ? (shippedCount / totalToShip) * 100 : 0}%` }} 
                    />
                  </div>
                  <div className="progress-label">{shippedCount} of {totalToShip} shipped</div>
                  
                  <div className="toolbar">
                    <button 
                      onClick={exportCleanBatch}
                      disabled={isExportingPirateShip}
                      style={{ 
                        background: "#0284c7", 
                        color: "#ffffff", 
                        border: "1px solid #0369a1", 
                        borderRadius: 6, 
                        padding: "6px 14px", 
                        fontSize: 11, 
                        cursor: isExportingPirateShip ? "wait" : "pointer", 
                        display: "flex", 
                        alignItems: "center", 
                        gap: 6, 
                        fontFamily: "var(--font-mono)",
                        fontWeight: 700,
                        boxShadow: "0 2px 4px rgba(2, 132, 199, 0.2)"
                      }}
                      title="Fetch live addresses from BigCommerce and export clean fixed-term (3, 6, 12-month) subscribers (no notes or flags)"
                    >
                      {isExportingPirateShip ? (
                        <>
                          <Loader2 size={12} className="animate-spin" />
                          Fetching BC Addresses...
                        </>
                      ) : (
                        <>
                          <Package size={12} />
                          📦 Export Clean Batch ({activeSubs.filter(s => s.delivery === 'ship' && !shipped.has(s.id) && s.type !== 'monthly' && !hasSpecialAttentionOrNotes(s)).length})
                        </>
                      )}
                    </button>

                    <button 
                      onClick={exportMonthlyBatch}
                      disabled={isExportingPirateShip}
                      style={{ 
                        background: selectedMonthlyIds.size > 0 ? "#4f46e5" : "var(--surface2)", 
                        color: selectedMonthlyIds.size > 0 ? "#ffffff" : "var(--text)", 
                        border: selectedMonthlyIds.size > 0 ? "1px solid #4338ca" : "1px solid var(--border2)", 
                        borderRadius: 6, 
                        padding: "6px 14px", 
                        fontSize: 11, 
                        cursor: isExportingPirateShip ? "wait" : "pointer", 
                        display: "flex", 
                        alignItems: "center", 
                        gap: 6, 
                        fontFamily: "var(--font-mono)",
                        fontWeight: 700,
                        boxShadow: selectedMonthlyIds.size > 0 ? "0 2px 4px rgba(79, 70, 229, 0.2)" : "none"
                      }}
                      title="Export selected monthly subscribers (or all pending) to Pirate Ship"
                    >
                      {isExportingPirateShip ? (
                        <>
                          <Loader2 size={12} className="animate-spin" />
                          Fetching BC Addresses...
                        </>
                      ) : (
                        <>
                          <Package size={12} />
                          📦 Export Monthly Batch ({(() => {
                            const pendingMonthly = activeSubs.filter(s => s.delivery === 'ship' && !shipped.has(s.id) && s.type === 'monthly');
                            const readyCount = pendingMonthly.filter(s => selectedMonthlyIds.has(s.id)).length;
                            return readyCount > 0 ? `${readyCount} ready` : `${pendingMonthly.length} total`;
                          })()})
                        </>
                      )}
                    </button>

                    <button 
                      onClick={exportAttentionBatch}
                      disabled={isExportingPirateShip}
                      style={{ 
                        background: selectedAttentionIds.size > 0 ? "#d97706" : "var(--surface2)", 
                        color: selectedAttentionIds.size > 0 ? "#ffffff" : "var(--text)", 
                        border: selectedAttentionIds.size > 0 ? "1px solid #b45309" : "1px solid var(--border2)", 
                        borderRadius: 6, 
                        padding: "6px 12px", 
                        fontSize: 11, 
                        cursor: isExportingPirateShip ? "wait" : "pointer", 
                        display: "flex", 
                        alignItems: "center", 
                        gap: 6, 
                        fontFamily: "var(--font-mono)",
                        fontWeight: 700,
                        boxShadow: selectedAttentionIds.size > 0 ? "0 2px 4px rgba(217, 119, 6, 0.2)" : "none"
                      }}
                      title="Export reviewed subscribers with special notes or flags"
                    >
                      <Sparkles size={12} />
                      ⭐ Export Attention Batch ({(() => {
                        const pendingAttn = activeSubs.filter(s => s.delivery === 'ship' && !shipped.has(s.id) && hasSpecialAttentionOrNotes(s));
                        const readyCount = pendingAttn.filter(s => selectedAttentionIds.has(s.id)).length;
                        return readyCount > 0 ? `${readyCount} ready` : `${pendingAttn.length} pending`;
                      })()})
                    </button>

                    <input
                      ref={psFileRef}
                      type="file"
                      accept=".csv,text/csv"
                      style={{ display: 'none' }}
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) handlePirateShipFile(f);
                        e.target.value = '';
                      }}
                    />
                    <button
                      onClick={() => psFileRef.current?.click()}
                      style={{ background: "#16a34a", color: "#fff", border: "1px solid #15803d", borderRadius: 6, padding: "6px 12px", fontSize: 11, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontFamily: "var(--font-mono)", fontWeight: 700 }}
                      title="Upload the CSV Pirate Ship gives you after buying labels. You'll see a preview before anything changes."
                    >
                      📥 Import Pirate Ship Results
                    </button>

                    <button 
                      onClick={downloadShippingCSV}
                      style={{ background: "var(--surface2)", border: "1px solid var(--border2)", borderRadius: 6, padding: "6px 12px", fontSize: 11, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontFamily: "var(--font-mono)", color: "var(--text3)" }}
                      title="Standard subscriber list CSV"
                    >
                      <Package size={12} /> Basic CSV
                    </button>

                    <button 
                      onClick={syncShippedWithBigCommerce}
                      disabled={isSyncingBC}
                      style={{ 
                        background: "var(--surface2)", 
                        color: "var(--text)", 
                        border: "1px solid var(--border2)", 
                        borderRadius: 6, 
                        padding: "6px 12px", 
                        fontSize: 11, 
                        cursor: isSyncingBC ? "wait" : "pointer", 
                        display: "flex", 
                        alignItems: "center", 
                        gap: 6, 
                        fontFamily: "var(--font-mono)",
                        fontWeight: 600 
                      }}
                      title="Query BigCommerce to restore exact shipped vs. unshipped status based on actual shipments"
                    >
                      {isSyncingBC ? (
                        <>
                          <Loader2 size={12} className="animate-spin" />
                          Restoring from BC...
                        </>
                      ) : (
                        <>
                          <RefreshCw size={12} />
                          🔄 Restore from BigCommerce
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <div className="filter-bar">
                  {[["all", "All"], ["unshipped", "Unshipped"], ["monthly", "Monthly"], ["pickup", "Pickup"], ["flagged", "Flagged"]].map(([k, l]) => (
                    <button 
                      key={k} 
                      className={cn("filter-btn", filter === k && "active")} 
                      onClick={() => setFilter(k)}
                    >
                      {l}
                    </button>
                  ))}
                </div>

                {toShip.length > 0 && (
                  <>
                    <div className="section-divider">To Ship — {toShip.length}</div>
                    {(['monthly', '3-month', '6-month', '12-month'] as SubscriptionType[]).map(type => {
                      const typeList = toShip.filter(s => s.type === type);
                      if (typeList.length === 0) return null;
                      const allTypeShipped = typeList.every(s => shipped.has(s.id));
                      return (
                        <div key={type} style={{ marginTop: 8 }}>
                          <div style={{ 
                            padding: "8px 24px", 
                            fontSize: 10, 
                            fontWeight: 800, 
                            textTransform: 'uppercase', 
                            color: 'var(--text3)', 
                            background: 'var(--surface2)', 
                            borderBottom: '1px solid var(--border)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div 
                                className={cn("check-box", typeList.length > 0 && allTypeShipped && "checked")}
                                style={{ width: 16, height: 16, borderRadius: 3, cursor: 'pointer' }}
                                onClick={() => bulkToggleShip(typeList.map(s => s.id), !allTypeShipped)}
                                title={`Mark all ${typeList.length} ${type} subscribers as ${allTypeShipped ? 'unshipped' : 'shipped'}`}
                              >
                                {typeList.length > 0 && allTypeShipped && <Check size={10} strokeWidth={4} color="#fff" />}
                              </div>
                              <span>{type} — {typeList.length}</span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              {type === 'monthly' && (
                                <>
                                  {selectedMonthlyIds.size > 0 && (
                                    <button
                                      onClick={() => {
                                        const idsToShip = Array.from(selectedMonthlyIds).filter(id => typeList.some(s => s.id === id));
                                        bulkToggleShip(idsToShip, true);
                                        setSelectedMonthlyIds(prev => {
                                          const next = new Set(prev);
                                          idsToShip.forEach(id => next.delete(id));
                                          return next;
                                        });
                                      }}
                                      style={{
                                        background: '#059669',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: 4,
                                        padding: '3px 8px',
                                        fontSize: 10,
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 4,
                                        fontFamily: 'var(--font-mono)',
                                        fontWeight: 700,
                                        boxShadow: '0 1px 3px rgba(5, 150, 105, 0.3)'
                                      }}
                                      title={`Mark the ${selectedMonthlyIds.size} selected monthly subscribers as shipped`}
                                    >
                                      <Check size={10} strokeWidth={3} /> Ship Selected ({selectedMonthlyIds.size})
                                    </button>
                                  )}
                                  <button
                                    onClick={exportMonthlyBatch}
                                    disabled={isExportingPirateShip}
                                    style={{
                                      background: selectedMonthlyIds.size > 0 ? '#4f46e5' : 'var(--surface)',
                                      color: selectedMonthlyIds.size > 0 ? '#ffffff' : 'var(--text)',
                                      border: selectedMonthlyIds.size > 0 ? '1px solid #4338ca' : '1px solid var(--border2)',
                                      borderRadius: 4,
                                      padding: '3px 8px',
                                      fontSize: 10,
                                      cursor: isExportingPirateShip ? 'wait' : 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 4,
                                      fontFamily: 'var(--font-mono)',
                                      fontWeight: 700
                                    }}
                                    title="Export selected monthly subscribers (or all) for Pirate Ship"
                                  >
                                    <Package size={10} /> {selectedMonthlyIds.size > 0 ? `Export Batch (${selectedMonthlyIds.size})` : 'Export Batch'}
                                  </button>
                                </>
                              )}
                              <button
                                onClick={() => bulkToggleShip(typeList.map(s => s.id), true)}
                                style={{
                                  background: 'var(--surface)',
                                  color: 'var(--text)',
                                  border: '1px solid var(--border2)',
                                  borderRadius: 4,
                                  padding: '3px 8px',
                                  fontSize: 10,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  fontFamily: 'var(--font-mono)',
                                  fontWeight: 600
                                }}
                                title={`Mark all ${typeList.length} ${type} subscribers as shipped`}
                              >
                                <Check size={10} /> Ship All ({typeList.length})
                              </button>
                            </div>
                          </div>
                          {typeList.map(s => <SubRow key={s.id} sub={s} mode="shipping" />)}
                        </div>
                      );
                    })}
                  </>
                )}
                {toPickUp.length > 0 && (
                  <>
                    <div className="section-divider">To Pick Up — {toPickUp.length}</div>
                    {toPickUp.map(s => <SubRow key={s.id} sub={s} mode="shipping" />)}
                  </>
                )}
                {shippedList.length > 0 && (
                  <>
                    <div className="section-divider">Shipped — {shippedList.length}</div>
                    {shippedList.map(s => <SubRow key={s.id} sub={s} mode="shipping" />)}
                  </>
                )}
                {pickedUpList.length > 0 && (
                  <>
                    <div className="section-divider">Picked Up — {pickedUpList.length}</div>
                    {pickedUpList.map(s => <SubRow key={s.id} sub={s} mode="shipping" />)}
                  </>
                )}
              </>
            ) : (
              <>
                <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: "12px", background: "var(--surface)" }}>
                  <div style={{ fontWeight: 800, fontSize: 16, letterSpacing: "0.04em", flex: 1 }}>All Subscribers</div>
                  
                  <div style={{ display: 'flex', gap: 8, marginRight: 16 }}>
                    <button 
                      onClick={() => {
                        const monthlys = subscribers.filter(s => s.type === 'monthly');
                        monthlys.forEach(s => checkOrderStatus(s));
                      }}
                      className="filter-btn"
                      style={{ fontSize: 10, display: "flex", alignItems: "center", gap: 6, background: "var(--surface2)", color: "var(--text3)" }}
                      title="Check current BigCommerce status for all Monthly subscribers"
                    >
                      <RefreshCw size={12} /> Audit Monthly Subs
                    </button>
                  </div>

                  <div style={{ display: "flex", background: "var(--surface2)", borderRadius: 8, padding: 4, gap: 4 }}>
                    {[
                      { id: 'all', label: 'All', icon: <Users size={12} /> },
                      { id: 'term', label: 'Fixed Term', icon: <Calendar size={12} /> },
                      { id: 'monthly', label: 'Monthly Watch', icon: <RefreshCw size={12} /> },
                      { id: 'flagged', label: 'Flagged', icon: <Flag size={12} /> }
                    ].map(tab => (
                      <button 
                        key={tab.id}
                        onClick={() => setSubTab(tab.id as SubTab)}
                        className={cn("filter-btn", subTab === tab.id && "active")}
                        style={{ fontSize: 10, display: "flex", alignItems: "center", gap: 6, border: "none", background: subTab === tab.id ? "var(--surface)" : "transparent" }}
                      >
                        {tab.icon} {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
                
                <div style={{ display: "flex", background: "var(--surface)", borderBottom: "1px solid var(--border)", padding: "12px 24px", gap: 32 }}>
                  {[
                    { label: 'Monthly', key: 'monthly', color: subTab === 'monthly' ? 'var(--text3)' : 'var(--text2)' },
                    { label: '3-Month', key: '3-month', color: 'var(--text3)' },
                    { label: '6-Month', key: '6-month', color: 'var(--amber)' },
                    { label: '12-Month', key: '12-month', color: 'var(--green)' }
                  ].map(t => (
                    <div key={t.key} style={{ display: 'flex', flexDirection: 'column', gap: 2, opacity: (subTab === 'all' || (subTab === 'monthly' && t.key === 'monthly') || (subTab === 'term' && t.key !== 'monthly')) ? 1 : 0.3 }}>
                      <div style={{ fontFamily: 'DM Mono,monospace', fontSize: 10, textTransform: 'uppercase', color: 'var(--text3)', letterSpacing: '0.05em' }}>{t.label}</div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: t.color }}>{subTypeCounts[t.key] || 0}</div>
                    </div>
                  ))}
                </div>

                {(() => {
                  const missingEndCount = subscribers.filter(s => s.type !== 'monthly' && (!s.end || s.end === 'null' || s.end.trim() === '')).length;
                  if (missingEndCount === 0) return null;

                  return (
                    <div style={{ 
                      margin: "16px 24px", 
                      padding: "14px 18px", 
                      background: "#fffbeb", 
                      border: "1px solid #fde68a", 
                      borderRadius: 8, 
                      display: "flex", 
                      alignItems: "center", 
                      justifyContent: "space-between", 
                      gap: 16,
                      boxShadow: "0 2px 8px rgba(245, 158, 11, 0.08)"
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <AlertTriangle size={20} style={{ color: "#d97706", flexShrink: 0 }} />
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: "#92400e" }}>
                            {missingEndCount} Fixed-Term {missingEndCount === 1 ? 'Subscription Has' : 'Subscriptions Have'} Missing End Dates
                          </div>
                          <div style={{ fontSize: 11, color: "#b45309", fontFamily: "DM Mono,monospace", marginTop: 2 }}>
                            These currently display as "Open". Click to auto-calculate and save their end dates.
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="submit-btn"
                        style={{ 
                          width: "auto", 
                          padding: "8px 16px", 
                          fontSize: 11, 
                          background: "#d97706", 
                          display: "flex", 
                          alignItems: "center", 
                          gap: 6,
                          whiteSpace: "nowrap",
                          fontWeight: 700
                        }}
                        onClick={autoFillMissingEndDates}
                        disabled={isAutoFilling}
                      >
                        <Sparkles size={13} /> {isAutoFilling ? 'Updating End Dates...' : '⚡ Auto-fill Missing End Dates'}
                      </button>
                    </div>
                  );
                })()}

                {displaySubscribers.map((s) => (
                  <SubRow key={s.id} sub={s} mode="directory" />
                ))}
                
                {displaySubscribers.length === 0 && (
                  <div style={{ padding: "60px 24px", textAlign: "center", color: "var(--text3)", fontFamily: "DM Mono,monospace", fontSize: 13 }}>
                    No subscribers found in this category.
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ── ATTENTION ── */}
        {activeTab === "attention" && (
          <>
            <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 16 }}>Monthly Action Center</div>
                <div style={{ fontFamily: "DM Mono,monospace", fontSize: 11, color: "var(--text3)", marginTop: 4 }}>Subscribers needing special attention for {fmt(selectedMonth)}</div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button 
                  onClick={exportAttentionBatch}
                  disabled={isExportingPirateShip}
                  style={{ 
                    background: "#0284c7", 
                    color: "#ffffff", 
                    border: "none", 
                    borderRadius: 6, 
                    padding: "8px 16px", 
                    fontSize: 11, 
                    cursor: isExportingPirateShip ? "wait" : "pointer", 
                    display: "flex", 
                    alignItems: "center", 
                    gap: 6, 
                    fontFamily: "var(--font-mono)", 
                    fontWeight: 700,
                    boxShadow: "0 2px 4px rgba(2, 132, 199, 0.2)"
                  }}
                  title="Export reviewed attention subscribers for Pirate Ship"
                >
                  <Sparkles size={13} /> ⭐ Export Attention Batch ({(() => {
                    const pendingAttn = subscribers.filter(s => isActiveForMonth(s, selectedMonth) && s.delivery === 'ship' && !(s.shipped_months || []).includes(selectedMonth) && hasSpecialAttentionOrNotes(s));
                    const readyCount = pendingAttn.filter(s => selectedAttentionIds.has(s.id)).length;
                    return readyCount > 0 ? `${readyCount} ready` : `${pendingAttn.length} pending`;
                  })()})
                </button>
                <button 
                  onClick={printGoldenTickets}
                  className="submit-btn" 
                  style={{ width: "auto", padding: "8px 16px", fontSize: 11, display: "flex", alignItems: "center", gap: 6, background: "#d97706" }}
                >
                  <Printer size={14} /> Print Golden Tickets
                </button>
              </div>
            </div>

            {/* ── END-DATE FIX ── */}
            {endDateMismatches.length > 0 && (
              <div style={{ margin: "16px 24px 0", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, padding: "14px 18px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 13, color: "#991b1b" }}>
                      ⚠️ {endDateMismatches.length} subscription(s) have the wrong end month
                    </div>
                    <div style={{ fontSize: 11, color: "#b91c1c", marginTop: 2 }}>
                      Their end month doesn't match their length (e.g. a 12-month sub set to 13 months). Review before anything is saved.
                    </div>
                  </div>
                  {!showEndFix && (
                    <button onClick={openEndFix} style={{ background: "#dc2626", color: "#fff", border: "none", borderRadius: 6, padding: "8px 16px", fontSize: 11, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>
                      Review & Fix
                    </button>
                  )}
                </div>

                {showEndFix && (
                  <div style={{ marginTop: 14, background: "#fff", border: "1px solid #fecaca", borderRadius: 6, maxHeight: 420, overflowY: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                      <thead>
                        <tr style={{ background: "#fef2f2", textAlign: "left", position: "sticky", top: 0 }}>
                          <th style={{ padding: 8 }}>
                            <input type="checkbox"
                              checked={endFixSelected.size === endDateMismatches.length}
                              onChange={e => setEndFixSelected(e.target.checked ? new Set(endDateMismatches.map(x => x.sub.id)) : new Set())} />
                          </th>
                          <th style={{ padding: 8 }}>Subscriber</th>
                          <th style={{ padding: 8 }}>Order</th>
                          <th style={{ padding: 8 }}>Type</th>
                          <th style={{ padding: 8 }}>Start</th>
                          <th style={{ padding: 8 }}>Current End</th>
                          <th style={{ padding: 8 }}>Correct End</th>
                          <th style={{ padding: 8 }}>Note</th>
                        </tr>
                      </thead>
                      <tbody>
                        {endDateMismatches.map(({ sub, correctEnd }) => {
                          // Flag if they were already marked shipped for a month past the correct end
                          const shippedPast = (sub.shipped_months || []).filter(m => m > correctEnd);
                          return (
                            <tr key={sub.id} style={{ borderTop: "1px solid #fee2e2" }}>
                              <td style={{ padding: 8 }}>
                                <input type="checkbox" checked={endFixSelected.has(sub.id)}
                                  onChange={() => setEndFixSelected(prev => {
                                    const n = new Set(prev); n.has(sub.id) ? n.delete(sub.id) : n.add(sub.id); return n;
                                  })} />
                              </td>
                              <td style={{ padding: 8, fontWeight: 600 }}>{sub.recipient}</td>
                              <td style={{ padding: 8 }}>#{sub.order}</td>
                              <td style={{ padding: 8 }}>{sub.type}</td>
                              <td style={{ padding: 8 }}>{fmt(sub.start)}</td>
                              <td style={{ padding: 8, color: "#b91c1c", textDecoration: "line-through" }}>{fmt(sub.end)}</td>
                              <td style={{ padding: 8, color: "var(--green)", fontWeight: 700 }}>{fmt(correctEnd)}</td>
                              <td style={{ padding: 8, fontSize: 11, color: "#b45309" }}>
                                {shippedPast.length > 0 ? `Already marked shipped for ${shippedPast.map(fmt).join(', ')}` : ''}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, padding: 12, borderTop: "1px solid #fecaca", position: "sticky", bottom: 0, background: "#fff" }}>
                      <span style={{ fontSize: 11, color: "var(--text3)", marginRight: "auto", alignSelf: "center" }}>
                        Uncheck anyone who should keep their current end month (e.g. a comped bonus month).
                      </span>
                      <button onClick={() => setShowEndFix(false)} style={{ background: "var(--surface2)", border: "1px solid var(--border2)", borderRadius: 6, padding: "8px 14px", fontSize: 11, cursor: "pointer" }}>
                        Cancel
                      </button>
                      <button onClick={applyEndFix} disabled={isFixingEnds || endFixSelected.size === 0}
                        style={{ background: "#16a34a", color: "#fff", border: "none", borderRadius: 6, padding: "8px 16px", fontSize: 11, fontWeight: 700, cursor: isFixingEnds ? "wait" : "pointer" }}>
                        {isFixingEnds ? "Saving..." : `Fix ${endFixSelected.size} Selected`}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── RENEWAL OUTREACH ── */}
            {(() => {
              const list = getRenewalList(renewalMonth);
              const renewedIds = new Set(list.filter(hasRenewed).map(s => s.id));
              const toEmail = list.filter(s => !renewedIds.has(s.id));
              const emails = getRenewalEmails(toEmail);
              const missingEmail = toEmail.length - toEmail.filter(s => (s.billingEmail || s.recipientEmail || '').includes('@')).length;
              const { subject, body } = getRenewalMessage(renewalMonth);
              const cur = getCurrentMonth();
              const pills = [
                { label: 'Ended Last Month', value: addMonthsToYm(cur, -1) },
                { label: 'Ending This Month', value: cur },
                { label: 'Ending Next Month', value: addMonthsToYm(cur, 1) },
              ];
              const btn: React.CSSProperties = { background: "var(--surface2)", border: "1px solid var(--border2)", borderRadius: 6, padding: "7px 12px", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "var(--font-mono)" };
              return (
                <div style={{ margin: "16px 24px", border: "1px solid var(--border)", borderRadius: 8, padding: "16px 18px", background: "var(--surface)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 14 }}>📧 Renewal Outreach</div>
                      <div style={{ fontSize: 11, color: "var(--text3)", fontFamily: "DM Mono,monospace", marginTop: 2 }}>
                        Email fixed-term subscribers whose last record ships in {fmt(renewalMonth)}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      {pills.map(p => (
                        <button key={p.value} onClick={() => setRenewalMonth(p.value)}
                          style={{ ...btn, background: renewalMonth === p.value ? "var(--text)" : "var(--surface2)", color: renewalMonth === p.value ? "#fff" : "var(--text2)" }}>
                          {p.label} ({getRenewalList(p.value).length})
                        </button>
                      ))}
                    </div>
                  </div>

                  {list.length === 0 ? (
                    <div style={{ padding: "20px 0 4px", fontSize: 12, color: "var(--text3)" }}>No subscriptions end in {fmt(renewalMonth)}.</div>
                  ) : (
                    <>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "14px 0" }}>
                        <a href={`mailto:?bcc=${encodeURIComponent(emails.join(','))}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
                          style={{ ...btn, background: "#0284c7", color: "#fff", border: "none", textDecoration: "none" }}>
                          ✉️ Open Email (BCC all {emails.length})
                        </a>
                        <button style={btn} onClick={() => copyText(emails.join(', '), `${emails.length} emails`)}>Copy Emails</button>
                        <button style={btn} onClick={() => copyText(`Subject: ${subject}\n\n${body}`, 'email message')}>Copy Message</button>
                      </div>
                      {!renewalUrl && (
                        <div style={{ fontSize: 11, color: "#b45309", marginBottom: 10 }}>
                          Tip: add your renewal product link in Settings so it's filled into the message automatically.
                        </div>
                      )}
                      {missingEmail > 0 && (
                        <div style={{ fontSize: 11, color: "#b91c1c", marginBottom: 10 }}>
                          {missingEmail} subscriber(s) have no email on file and must be contacted another way.
                        </div>
                      )}
                      <div style={{ fontSize: 11, color: "var(--text2)", marginBottom: 8 }}>
                        <strong style={{ color: "var(--green)" }}>{renewedIds.size} renewed</strong> · {toEmail.length} not yet. The email only goes to the {toEmail.length} who haven't renewed.
                      </div>
                      <div style={{ fontSize: 12, borderTop: "1px solid var(--border)" }}>
                        {list.map(s => (
                          <div key={s.id} style={{ display: "flex", gap: 12, padding: "6px 0", borderBottom: "1px solid var(--border)", opacity: renewedIds.has(s.id) ? 0.6 : 1 }}>
                            <span style={{ fontSize: 10, fontWeight: 700, minWidth: 70, color: renewedIds.has(s.id) ? "var(--green)" : "#b45309" }}>
                              {renewedIds.has(s.id) ? "✓ Renewed" : "Not yet"}
                            </span>
                            <span style={{ fontWeight: 600, minWidth: 180 }}>{s.recipient}{s.recipient !== s.billing ? ` (gift from ${s.billing})` : ''}</span>
                            <span style={{ color: "var(--text3)" }}>{s.billingEmail || s.recipientEmail || 'no email'}</span>
                            <span style={{ color: "var(--text3)", marginLeft: "auto" }}>{s.type} · {fmt(s.start)} → {fmt(s.end)}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })()}

            {(() => {
              const needsAttention = subscribers.filter(s => 
                isActiveForMonth(s, selectedMonth) && (
                  s.flag || 
                  s.monthly_notes?.[selectedMonth] || 
                  isLapsingThisMonth(s, selectedMonth)
                )
              );
              
              if (needsAttention.length === 0) {
                return (
                  <div style={{ padding: "80px 24px", textAlign: "center", color: "var(--text3)", fontFamily: "DM Mono,monospace" }}>
                    No items needing attention this month. Nice work!
                  </div>
                );
              }
              
              return (
                <div style={{ padding: 0 }}>
                  {needsAttention.map((s) => (
                    <SubRow key={s.id} sub={s} mode="directory" />
                  ))}
                </div>
              );
            })()}
          </>
        )}

        {/* ── INCOMING ── */}
        {activeTab === "incoming" && (
          <>
            <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 16 }}>New BigCommerce Orders</div>
                <div style={{ fontFamily: "DM Mono,monospace", fontSize: 11, color: "var(--text3)", marginTop: 4 }}>Review orders before adding them to the database</div>
              </div>
              <button 
                onClick={fetchIncomingOrders}
                disabled={isFetchingBC}
                style={{ background: "var(--text3)", color: "#fff", border: "none", borderRadius: "4px", padding: "8px 16px", cursor: "pointer", fontSize: 11, fontFamily: "DM Mono,monospace", display: "flex", alignItems: "center", gap: 6 }}
              >
                {isFetchingBC ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />} Fetch New Orders
              </button>
            </div>

            {incomingOrders.length === 0 ? (
              <div style={{ padding: "80px 24px", textAlign: "center", color: "var(--text3)", fontFamily: "DM Mono,monospace" }}>
                {isFetchingBC ? "Talking to BigCommerce..." : "No new orders found in the last 7 days."}
              </div>
            ) : (
              <div style={{ padding: 0 }}>
                {incomingOrders.map((order) => {
                  const billing = `${order.billing_address.first_name} ${order.billing_address.last_name}`;
                  const shipping = `${order.shipping_addresses[0]?.first_name} ${order.shipping_addresses[0]?.last_name}`;
                  const isGift = billing !== shipping;
                  
                  // Detect subscription type from products
                  let detectedType: SubscriptionType = 'monthly';
                  const products = order.products || [];
                  const productNames = products.map((p: any) => p.name.toLowerCase());
                  
                  if (productNames.some((n: string) => n.includes('12 month'))) detectedType = '12-month';
                  else if (productNames.some((n: string) => n.includes('6 month'))) detectedType = '6-month';
                  else if (productNames.some((n: string) => n.includes('3 month'))) detectedType = '3-month';
                  
                  return (
                    <div key={order.id} style={{ padding: "16px 24px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: 20 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ fontWeight: 700, fontSize: 14 }}>{shipping}</div>
                          <span className="badge" style={{ background: "var(--surface2)", color: "var(--text2)" }}>#{order.id}</span>
                          <span className={cn("badge", order.status.toLowerCase().includes('paid') || order.status.toLowerCase().includes('awaiting fulfillment') ? 'ship' : 'flag')}>
                            {order.status}
                          </span>
                          <span className="badge" style={{ background: "var(--text3)", color: "#fff" }}>{detectedType}</span>
                        </div>
                        <div style={{ fontFamily: "DM Mono,monospace", fontSize: 11, color: "var(--text3)", marginTop: 4 }}>
                          {isGift ? `Gift from ${billing}` : billing} · {order.billing_address.email}
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text2)", marginTop: 4 }}>
                          {products.map((p: any) => p.name).join(', ')}
                        </div>
                        <div style={{ fontSize: 10, color: "var(--text3)", marginTop: 4 }}>
                          Placed on {new Date(order.date_created).toLocaleDateString()}
                        </div>
                      </div>
                      
                      <button 
                        className="submit-btn" 
                        style={{ padding: "8px 16px", fontSize: 11 }}
                        onClick={() => {
                          setNewBilling(billing);
                          setNewEmail(order.billing_address?.email || '');
                          setNewRecipient(shipping);
                          setNewRecipientEmail(order.billing_address?.email || '');
                          setNewOrder(order.id.toString());
                          setNewType(detectedType);
                          setIsGift(isGift);
                          const curMo = getCurrentMonth();
                          setNewStart(curMo);
                          setNewEnd(detectedType === 'monthly' ? null : calculateEndMonth(curMo, detectedType));
                          setActiveTab("add");
                        }}
                      >
                        Accept & Review
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ── CATALOG ── */}
        {activeTab === "catalog" && (
          <>
            <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontWeight: 800, fontSize: 16 }}>Monthly Catalog</div>
              <button 
                onClick={addMonth}
                className="submit-btn" 
                style={{ width: "auto", padding: "8px 16px", fontSize: 11, display: "flex", alignItems: "center", gap: 6 }}
              >
                <Plus size={14} /> Add Next Month
              </button>
            </div>
            {dbMonths.map(mo => {
              const rec = catalogData[mo];
              const isCurrent = mo === getCurrentMonth();
              const subCount = subscribers.filter(s => isActiveForMonth(s, mo)).length;
              
              const predicted = rec?.predictedNew || 0;
              const buffer = rec?.damageBuffer || 0;
              const extras = rec?.shopExtras || 0;
              const jxn = rec?.jxnSubs || 0;
              const suggestedOrder = Math.ceil((subCount + predicted) * (1 + buffer / 100)) + extras + jxn;
              const totalCost = rec && rec.wholesaleCost ? rec.wholesaleCost * suggestedOrder : 0;
              
              return (
                <div key={mo} style={{ padding: "16px 24px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: 16, background: isCurrent ? "var(--surface2)" : "transparent" }}>
                  <div style={{ fontFamily: "DM Mono,monospace", fontSize: 11, color: isCurrent ? "var(--text3)" : "var(--text3)", minWidth: 70, fontWeight: isCurrent ? "600" : "400" }}>
                    {fmt(mo)}
                    {isCurrent && <div style={{ fontSize: 9, marginTop: 2, letterSpacing: "0.08em", color: "var(--text3)" }}>CURRENT</div>}
                  </div>
                  {rec ? (
                    <>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>{rec.album}</div>
                        <div style={{ fontFamily: "DM Mono,monospace", fontSize: 11, color: "var(--text2)", marginTop: 2 }}>{rec.artist} · {rec.label}</div>
                        {rec.notes && <div style={{ fontSize: 10, color: "var(--text3)", marginTop: 4, fontStyle: "italic" }}>"{rec.notes}"</div>}
                      </div>
                      <div style={{ textAlign: "right", minWidth: 180 }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                          <span style={{ fontSize: 11, color: "var(--text3)", fontWeight: 600 }}>Suggested: {suggestedOrder} units</span>
                          <span style={{ fontSize: 10, color: "var(--text2)" }}>(${rec.wholesaleCost?.toFixed(2)} × {suggestedOrder})</span>
                          <span style={{ fontWeight: 800, fontSize: 14, color: "var(--text3)", marginTop: 2 }}>
                            Wholesale Total: ${totalCost.toFixed(2)}
                          </span>
                          <span style={{ fontWeight: 600, fontSize: 11, color: "var(--green)", marginTop: 2 }}>
                            Est. Retail Total: ${(totalCost / 0.6).toFixed(2)}
                          </span>
                          </div>
                          </div>

                          {/* Shop Operations Checklist */}
                          <div style={{ minWidth: 160, padding: "0 16px", borderLeft: "1px solid var(--border)", display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div style={{ fontFamily: "DM Mono,monospace", fontSize: 9, textTransform: 'uppercase', color: 'var(--text3)', letterSpacing: '0.05em', marginBottom: 2 }}>Workflow</div>
                          {[
                          { id: 'ordered', label: 'Ordered' },
                          { id: 'received', label: 'Received' },
                          { id: 'printed', label: 'Newsletters' },
                          { id: 'audited', label: 'Audited' }
                          ].map(item => (
                            <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }} onClick={() => toggleWorkflowItem(mo, item.id)}>
                              <div className={cn("check-box", rec?.workflow?.[item.id] && "checked")} style={{ width: 14, height: 14, borderWidth: 1, borderRadius: 3, margin: 0 }}>
                                {rec?.workflow?.[item.id] && <Check size={10} strokeWidth={4} color="#fff" />}
                              </div>
                              <span style={{ fontSize: 10, fontWeight: 600, color: rec?.workflow?.[item.id] ? "var(--text)" : "var(--text3)" }}>{item.label}</span>
                            </div>
                          ))}

                          </div>

                    </>
                  ) : (
                    <div style={{ fontFamily: "DM Mono,monospace", fontSize: 11, color: "var(--text3)", fontStyle: "italic", flex: 1 }}>No record assigned</div>
                  )}
                  <button 
                    style={{ background: "none", border: "1px solid var(--border2)", color: "var(--text2)", borderRadius: "4px", padding: "4px 10px", cursor: "pointer", fontSize: 10, fontFamily: "DM Mono,monospace" }}
                    onClick={() => setDetailCatalogMonth(mo)}
                  >
                    {rec ? "Edit" : "+ Add"}
                  </button>
                </div>
              );
            })}
          </>
        )}

        {/* ── HISTORY ── */}
        {activeTab === "history" && (
          <>
            <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 16 }}>Staff Edit History</div>
                <div style={{ fontFamily: "DM Mono,monospace", fontSize: 11, color: "var(--text3)", marginTop: 4 }}>All administrative changes are logged here</div>
              </div>
              <button 
                onClick={fetchData}
                style={{ background: "none", border: "1px solid var(--border2)", color: "var(--text2)", borderRadius: "4px", padding: "6px 12px", cursor: "pointer", fontSize: 11, fontFamily: "DM Mono,monospace", display: "flex", alignItems: "center", gap: 6 }}
              >
                <RefreshCw size={12} /> Refresh
              </button>
            </div>
            {history.length === 0 ? (
              <div style={{ padding: "40px 24px", textAlign: "center", color: "var(--text3)", fontFamily: "DM Mono,monospace", fontSize: 12 }}>
                No edit history yet.
              </div>
            ) : (
              <div style={{ padding: 0 }}>
                {history.map((entry) => (
                  <div key={entry.id} style={{ padding: "14px 24px", borderBottom: "1px solid var(--border)", display: "flex", gap: 16 }}>
                    <div style={{ minWidth: 100 }}>
                      <div style={{ fontFamily: "DM Mono,monospace", fontSize: 10, color: "var(--text3)" }}>
                        {new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      <div style={{ fontFamily: "DM Mono,monospace", fontSize: 10, color: "var(--text3)", marginTop: 2 }}>
                        {new Date(entry.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </div>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span className={cn("badge", entry.category)} style={{ 
                          fontSize: 9, 
                          background: entry.category === 'catalog' ? '#e0e7ff' : entry.category === 'shipping' ? '#dcfce7' : '#f3f4f6',
                          color: entry.category === 'catalog' ? 'var(--text3)' : entry.category === 'shipping' ? 'var(--green)' : 'var(--text2)'
                        }}>
                          {entry.category}
                        </span>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>{entry.action}</div>
                      </div>
                      <div style={{ fontSize: 12, marginTop: 4, color: "var(--text)" }}>{entry.details}</div>
                      <div style={{ fontFamily: "DM Mono,monospace", fontSize: 10, color: "var(--text3)", marginTop: 6 }}>Staff: {entry.staffMember}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ── CONTACTS ── */}
        {activeTab === "contacts" && (
          <>
            <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border)" }}>
              <div style={{ fontWeight: 800, fontSize: 16 }}>Generator & Tools</div>
              <div style={{ fontFamily: "DM Mono,monospace", fontSize: 11, color: "var(--text3)", marginTop: 4 }}>Export lists and generate printouts for the record store</div>
            </div>
            <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border)", display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
              <div>
                <div style={{ fontFamily: "DM Mono,monospace", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text3)", marginBottom: 6 }}>Month</div>
                <select className="form-select" style={{ width: 160 }} value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)}>
                  {dbMonths.map(mo => 
                  <option key={mo} value={mo}>{fmt(mo)}</option>
                )}
                </select>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button 
                  className="submit-btn" 
                  style={{ padding: "8px 16px", fontSize: 11, display: "flex", alignItems: "center", gap: 6 }}
                  onClick={() => {
                    const emails = activeSubs.map(s => s.billingEmail || s.recipientEmail).filter(Boolean);
                    copyEmails(emails, "Active Subscriber");
                  }}
                >
                  Copy All Active Emails
                </button>
                <button 
                  className="submit-btn" 
                  style={{ padding: "8px 16px", fontSize: 11, background: "#3b82f6", display: "flex", alignItems: "center", gap: 6 }}
                  onClick={() => {
                    const pickupEmails = activeSubs
                      .filter(s => s.delivery === "pickup")
                      .map(s => s.billingEmail || s.recipientEmail)
                      .filter(Boolean);
                    copyEmails(pickupEmails, "Pickup Subscriber");
                  }}
                >
                  Copy Pickup Emails
                </button>
                <button 
                  className="submit-btn" 
                  style={{ padding: "8px 16px", fontSize: 11, background: "var(--green)", display: "flex", alignItems: "center", gap: 6 }}
                  onClick={() => {
                    const shippedEmails = activeSubs
                      .filter(s => s.delivery === "ship" && shipped.has(s.id))
                      .map(s => s.billingEmail || s.recipientEmail)
                      .filter(Boolean);
                    copyEmails(shippedEmails, "Shipped Subscriber");
                  }}
                >
                  Copy Shipped Emails
                </button>
                <button 
                  className="submit-btn" 
                  style={{ padding: "8px 16px", fontSize: 11, background: "var(--red)", display: "flex", alignItems: "center", gap: 6 }}
                  onClick={() => {
                    const lapsingEmails = activeSubs
                      .filter(s => isLapsingThisMonth(s, selectedMonth))
                      .map(s => s.billingEmail || s.recipientEmail)
                      .filter(Boolean);
                    copyEmails(lapsingEmails, "Lapsing Subscriber");
                  }}
                >
                  Copy Lapsing Emails
                </button>
                <button 
                  className="submit-btn" 
                  style={{ padding: "8px 16px", fontSize: 11, background: "var(--surface2)", color: "var(--text)", border: "1px solid var(--border2)", display: "flex", alignItems: "center", gap: 6 }}
                  onClick={printPickupList}
                >
                  <Printer size={12} /> Print Pickup Checklist
                </button>
              </div>
            </div>
            <div style={{ padding: "0" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", padding: "10px 24px", borderBottom: "1px solid var(--border)", background: "var(--surface)" }}>
                {["Billing Name", "Billing Email", "Recipient", "Recipient Email"].map(h => (
                  <div key={h} style={{ fontFamily: "DM Mono,monospace", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text3)" }}>{h}</div>
                ))}
              </div>
              {activeSubs.map((s, i) => (
                <div key={s.id} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", padding: "10px 24px", borderBottom: "1px solid var(--border)", background: i % 2 === 0 ? "transparent" : "var(--surface)" }}>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>{s.billing}</div>
                  <div style={{ fontFamily: "DM Mono,monospace", fontSize: 11, color: "var(--text3)" }}>{s.billingEmail || "—"}</div>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>{s.recipient !== s.billing ? s.recipient : "—"}</div>
                  <div style={{ fontFamily: "DM Mono,monospace", fontSize: 11, color: "var(--text3)" }}>{s.recipientEmail || "—"}</div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ── ADD SUB ── */}
        {activeTab === "add" && (
          <div className="add-form">
            <div className="add-form-header">
              <div className="add-form-title">Add New Subscriber</div>
              <div style={{ fontFamily: "DM Mono,monospace", fontSize: 11, color: "var(--text3)", marginTop: 4 }}>Required fields marked *</div>
            </div>
            <div className="form-body">
              <div className="form-row">
                <div className="form-field">
                  <label className="form-label">Billing Name *</label>
                  <input 
                    className="form-input" 
                    id="new-billing" 
                    placeholder="e.g. Jennifer Davis" 
                    value={newBilling}
                    onChange={(e) => setNewBilling(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Billing Email</label>
                  <input 
                    className="form-input" 
                    id="new-email" 
                    placeholder="email@example.com" 
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label className="form-label">Order # (BigCommerce)</label>
                  <input 
                    className="form-input" 
                    id="new-order" 
                    placeholder="e.g. 15406" 
                    value={newOrder}
                    onChange={(e) => setNewOrder(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Subscription Type *</label>
                  <select 
                    className="form-select" 
                    id="new-type"
                    value={newType}
                    onChange={(e) => handleNewTypeChange(e.target.value as SubscriptionType)}
                  >
                    <option value="3-month">3-month</option>
                    <option value="6-month">6-month</option>
                    <option value="12-month">12-month</option>
                    <option value="monthly">monthly</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label className="form-label">Start Month *</label>
                  <MonthSelector 
                    id="new-start"
                    value={newStart} 
                    onChange={handleNewStartChange} 
                  />
                </div>
                <div className="form-field">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className="form-label">Subscription End Date</label>
                    {newType !== 'monthly' && newEnd && (
                      <span style={{ fontSize: 10, color: 'var(--green)', fontFamily: 'DM Mono,monospace', fontWeight: 600 }}>
                        ✓ Auto-calculated
                      </span>
                    )}
                  </div>

                  {newType === 'monthly' ? (
                    <div style={{ padding: '8px 12px', background: 'var(--surface2)', border: '1px solid var(--border2)', borderRadius: 6, fontSize: 12, color: 'var(--text3)', fontFamily: 'DM Mono,monospace' }}>
                      Open / Recurring (No fixed end date)
                    </div>
                  ) : (
                    <div>
                      <MonthSelector 
                        id="new-end"
                        value={newEnd || ''} 
                        onChange={(val) => setNewEnd(val)} 
                        showQuickPills={false}
                      />
                      {newStart && newEnd && (
                        <div style={{ fontSize: 11, color: 'var(--text3)', fontFamily: 'DM Mono,monospace', marginTop: 4 }}>
                          Includes {newType}: <strong>{fmt(newStart)}</strong> → <strong>{fmt(newEnd)}</strong>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label className="form-label">Delivery Method *</label>
                  <select 
                    className="form-select" 
                    id="new-delivery"
                    value={newDelivery}
                    onChange={(e) => setNewDelivery(e.target.value as DeliveryMethod)}
                  >
                    <option value="ship">ship</option>
                    <option value="pickup">pickup</option>
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label">Signup/Charge Date (Especially for Monthly)</label>
                  <input 
                    className="form-input" 
                    type="date" 
                    id="new-signup-date" 
                    value={newSignupDate}
                    onChange={(e) => setNewSignupDate(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ background: "var(--surface2)", border: "1px solid var(--border2)", borderRadius: 8, padding: "14px 16px" }}>
                <div className="gift-toggle" onClick={() => setIsGift(!isGift)}>
                  <div className={cn("toggle-track", isGift && "on")}>
                    <div className="toggle-knob" />
                  </div>
                  <div className="gift-label">This is a gift subscription</div>
                </div>
                {isGift && (
                  <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div className="form-field">
                      <label className="form-label">Recipient Name</label>
                      <input 
                        className="form-input" 
                        id="new-recipient" 
                        placeholder="Who's receiving the records?" 
                        value={newRecipient}
                        onChange={(e) => setNewRecipient(e.target.value)}
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label">Recipient Email</label>
                      <input 
                        className="form-input" 
                        id="new-recipient-email" 
                        placeholder="recipient@example.com" 
                        value={newRecipientEmail}
                        onChange={(e) => setNewRecipientEmail(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="form-field">
                <label className="form-label">Notes</label>
                <input 
                  className="form-input" 
                  id="new-notes" 
                  placeholder="Any special instructions…" 
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                />
              </div>

              <button 
                className="submit-btn"
                disabled={isAddSubmitting}
                onClick={handleAddSubscriberSubmit}
              >
                {isAddSubmitting ? "Adding..." : "Add Subscriber + Notify Staff"}
              </button>
            </div>
          </div>
        )}

        {/* ── SETTINGS ── */}
        {activeTab === "settings" && (
          <div className="add-form" style={{ maxWidth: 640 }}>
            <div className="add-form-header">
              <div className="add-form-title">Application Settings</div>
              <div style={{ fontFamily: "DM Mono,monospace", fontSize: 11, color: "var(--text3)", marginTop: 4 }}>Configure external integrations and preferences</div>
            </div>
            <div className="form-body">
              <div className="form-field">
                <label className="form-label">BigCommerce Admin URL</label>
                <input 
                  className="form-input" 
                  placeholder="e.g. https://store-xxxxxx.mybigcommerce.com" 
                  value={bcStoreUrl}
                  onChange={(e) => setBcStoreUrl(e.target.value)}
                />
                <div style={{ fontSize: 11, color: "var(--text2)", marginTop: 6, lineHeight: 1.5 }}>
                  <strong>Important:</strong> Enter your BigCommerce store URL. 
                  Order numbers will link to your manager search.
                </div>
              </div>

              <div className="form-field">
                <label className="form-label">ROTM Renewal Product URL</label>
                <input 
                  className="form-input" 
                  placeholder="e.g. https://theendofallmusic.com/products/rotm-renewal" 
                  value={renewalUrl}
                  onChange={(e) => setRenewalUrl(e.target.value)}
                />
                <div style={{ fontSize: 11, color: "var(--text2)", marginTop: 6, lineHeight: 1.5 }}>
                  <strong>Golden Ticket:</strong> This URL will be used to generate a QR code on the physical renewal slips.
                </div>
              </div>

              <button 
                className="submit-btn" 
                style={{ background: "var(--text3)", width: "auto", padding: "8px 24px", marginBottom: 20 }}
                onClick={() => saveGlobalSettings(bcStoreUrl, renewalUrl)}
              >
                <Save size={14} style={{ marginRight: 8, display: 'inline' }} /> Save Settings Everywhere
              </button>
              
              <div style={{ marginTop: 16, marginBottom: 20, padding: 16, background: "var(--surface2)", borderRadius: 8, border: "1px solid var(--border2)" }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <Sparkles size={16} style={{ color: "#d97706" }} />
                  <strong style={{ fontSize: 13 }}>Subscription End Dates Utility</strong>
                </div>
                <p style={{ fontSize: 12, color: "var(--text2)", marginBottom: 12 }}>
                  Automatically calculate and update end dates for any 3-month, 6-month, or 12-month subscribers whose end dates are currently missing or open.
                </p>
                <button
                  type="button"
                  className="submit-btn"
                  style={{ width: "auto", padding: "8px 16px", fontSize: 11, background: "#d97706", display: "flex", alignItems: "center", gap: 6 }}
                  onClick={autoFillMissingEndDates}
                  disabled={isAutoFilling}
                >
                  <Sparkles size={14} /> {isAutoFilling ? 'Updating...' : '⚡ Auto-fill All Missing End Dates'}
                </button>
              </div>
              
              <div style={{ marginTop: 16, marginBottom: 20, padding: 16, background: "var(--surface2)", borderRadius: 8, border: "1px solid var(--border2)" }}>
                <strong style={{ fontSize: 13 }}>🛟 Daily Backups of Shipped Status</strong>
                <p style={{ fontSize: 12, color: "var(--text2)", margin: "6px 0 12px" }}>
                  The app saves who's checked off as shipped the first time it's opened each day (last 14 days).
                  If boxes get checked or unchecked by mistake, restore {fmt(selectedMonth)} to an earlier day.
                  You'll see exactly who changes before anything is saved.
                </p>
                {snapshotKeys.length === 0 ? (
                  <div style={{ fontSize: 11, color: "var(--text3)" }}>No backups yet. The first one is saved the next time the app loads.</div>
                ) : (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <select className="form-select" value={restoreKey} onChange={e => { setRestoreKey(e.target.value); setRestorePreview(null); }} style={{ width: 'auto' }}>
                      {snapshotKeys.map(k => <option key={k} value={k}>{new Date(k.replace('snapshot_', '') + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</option>)}
                    </select>
                    <button type="button" className="submit-btn" style={{ width: 'auto', padding: '8px 14px', fontSize: 11, background: 'var(--text3)' }} onClick={previewRestore}>
                      Preview Restore for {fmt(selectedMonth)}
                    </button>
                  </div>
                )}
                {restorePreview && (
                  <div style={{ marginTop: 12, background: '#fff', border: '1px solid var(--border)', borderRadius: 6, padding: 12 }}>
                    {restorePreview.changes.length === 0 ? (
                      <div style={{ fontSize: 12, color: 'var(--text3)' }}>Nothing to restore. {fmt(restorePreview.month)} matches that backup exactly.</div>
                    ) : (
                      <>
                        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>{restorePreview.changes.length} change(s):</div>
                        <div style={{ maxHeight: 200, overflowY: 'auto', fontSize: 11 }}>
                          {restorePreview.changes.map(c => (
                            <div key={c.sub.id}>{c.toShipped ? '☑ re-check' : '☐ uncheck'} — {c.sub.recipient} (#{c.sub.order})</div>
                          ))}
                        </div>
                        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                          <button type="button" className="submit-btn" style={{ width: 'auto', padding: '6px 14px', fontSize: 11, background: '#16a34a' }} onClick={applyRestore}>Restore These</button>
                          <button type="button" className="submit-btn" style={{ width: 'auto', padding: '6px 14px', fontSize: 11, background: 'var(--text3)' }} onClick={() => setRestorePreview(null)}>Cancel</button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div style={{ marginTop: 16, marginBottom: 20, padding: 16, background: "#fef2f2", borderRadius: 8, border: "1px solid #fecaca" }}>
                <strong style={{ fontSize: 13, color: "#991b1b" }}>⚠️ Danger Zone</strong>
                <p style={{ fontSize: 12, color: "#b91c1c", margin: "6px 0 12px" }}>
                  Unchecks <strong>every</strong> subscriber marked shipped for {fmt(selectedMonth)} ({shippedCount} right now).
                  Only use this to start a month over. If it's a mistake, restore from Daily Backups above.
                </p>
                <button
                  type="button"
                  className="submit-btn"
                  disabled={shippedCount === 0}
                  style={{ width: 'auto', padding: '8px 16px', fontSize: 11, background: 'var(--red)' }}
                  onClick={() => {
                    const typed = prompt(`This will uncheck all ${shippedCount} shipped subscribers for ${fmt(selectedMonth)}.\n\nType UNSHIP to confirm.`);
                    if (typed?.trim().toUpperCase() === 'UNSHIP') {
                      bulkToggleShip(activeSubs.map(s => s.id), false);
                    }
                  }}
                >
                  Unship All for {fmt(selectedMonth)} ({shippedCount})
                </button>
              </div>

              <SupabaseMigration />

              <div style={{ marginTop: 24, padding: 16, background: "var(--surface2)", borderRadius: 8, border: "1px solid var(--border)" }}>
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>About this App</div>
                <div style={{ fontSize: 12, color: "var(--text2)", lineHeight: 1.6 }}>
                  This tool is designed to bridge the gap between your BigCommerce sales and physical record store fulfillment. 
                </div>
              </div>

              <button 
                className="submit-btn" 
                style={{ marginTop: 20, background: 'var(--red)' }}
                onClick={() => supabase.auth.signOut()}
              >
                Sign Out
              </button>
            </div>
          </div>
        )}

        {/* ── HOW-TO GUIDE ── */}
        {activeTab === "howto" && (
          <HowToGuide />
        )}
      </div>

      {/* PIRATE SHIP IMPORT PREVIEW */}
      {psImport && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div style={{ background: 'var(--surface)', borderRadius: 12, width: '100%', maxWidth: 760, maxHeight: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 50px rgba(0,0,0,0.25)' }}>
            <div style={{ padding: '18px 22px', borderBottom: '1px solid var(--border)' }}>
              <div style={{ fontWeight: 800, fontSize: 16 }}>Review Pirate Ship Import — {fmt(psImport.month)}</div>
              <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 4 }}>
                Nothing has changed yet. Confirming marks these {psImport.matches.length} people as shipped for {fmt(psImport.month)} and saves their tracking numbers. No one else is touched.
              </div>
            </div>
            <div style={{ overflowY: 'auto', padding: '8px 22px' }}>
              {psImport.matches.length === 0 && (
                <div style={{ padding: 20, color: 'var(--text3)', fontSize: 13 }}>No rows matched subscribers active in {fmt(psImport.month)}. Check that the right month is selected.</div>
              )}
              {psImport.matches.map(({ sub, tracking, via }) => (
                <div key={sub.id} style={{ display: 'flex', gap: 12, padding: '7px 0', borderBottom: '1px solid var(--border)', fontSize: 12, alignItems: 'center' }}>
                  <span style={{ fontWeight: 600, minWidth: 170 }}>{sub.recipient}</span>
                  <span style={{ color: 'var(--text3)' }}>#{sub.order}</span>
                  <span style={{ fontFamily: 'DM Mono,monospace', fontSize: 11 }}>{tracking}</span>
                  <span style={{ marginLeft: 'auto', fontSize: 10, color: via === 'name' ? '#b45309' : 'var(--text3)' }}>
                    {(sub.shipped_months || []).includes(psImport.month) ? 'already shipped · ' : ''}
                    {via === 'name' ? 'matched by name' : 'matched by order #'}
                  </span>
                </div>
              ))}
              {psImport.unmatched.length > 0 && (
                <div style={{ marginTop: 14, background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 6, padding: 12 }}>
                  <div style={{ fontWeight: 700, fontSize: 12, color: '#92400e', marginBottom: 6 }}>
                    {psImport.unmatched.length} row(s) couldn't be matched and will be skipped. Check these by hand:
                  </div>
                  {psImport.unmatched.map((u, i) => <div key={i} style={{ fontSize: 11, color: '#b45309' }}>{u}</div>)}
                </div>
              )}
            </div>
            <div style={{ padding: '14px 22px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button onClick={() => setPsImport(null)} style={{ background: 'var(--surface2)', border: '1px solid var(--border2)', borderRadius: 6, padding: '8px 16px', fontSize: 12, cursor: 'pointer' }}>Cancel</button>
              <button onClick={applyPirateShipImport} disabled={isApplyingPs || psImport.matches.length === 0}
                style={{ background: '#16a34a', color: '#fff', border: 'none', borderRadius: 6, padding: '8px 18px', fontSize: 12, fontWeight: 700, cursor: isApplyingPs ? 'wait' : 'pointer' }}>
                {isApplyingPs ? 'Saving...' : `Mark ${psImport.matches.length} Shipped`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DETAIL PANEL - SUBSCRIBER */}
      <div className={cn("detail-panel", detailSub && "open")}>
        {detailSub && (
          <>
            <div className="detail-header">
              <div>
                <div className="detail-name">{detailSub.recipient}</div>
                <div className="detail-order">
                  <OrderLink order={detailSub.order} /> · {detailSub.type}
                </div>
              </div>
              <button className="close-btn" onClick={() => setDetailSub(null)}><X size={14} /></button>
            </div>

            <div className="detail-section">
              <div className="detail-section-label">Notes & Attention</div>
              <textarea 
                className="form-input" 
                style={{ minHeight: 80, resize: 'vertical', fontSize: 11, fontFamily: 'var(--font-mono)', marginBottom: 12, width: '100%', boxSizing: 'border-box' }}
                defaultValue={detailSub.notes || ""} 
                id={`edit-sub-notes-${detailSub.id}`}
                placeholder="Add special instructions, flag reasons, etc."
              />
              <div style={{ display: 'flex', gap: 10 }}>
                <button 
                  className="submit-btn"
                  style={{ flex: 1, padding: '6px 12px', fontSize: 11 }}
                  onClick={async () => {
                    const newNotes = (document.getElementById(`edit-sub-notes-${detailSub.id}`) as HTMLTextAreaElement).value;
                    // Optimistic
                    setSubscribers(prev => prev.map(s => s.id === detailSub.id ? { ...s, notes: newNotes } : s));
                    setDetailSub(prev => prev ? { ...prev, notes: newNotes } : null);
                    
                    await supabase.from('subscribers').update({ notes: newNotes }).eq('id', detailSub.id);
                    logAction("Updated Notes", `Notes updated for ${detailSub.recipient}`, 'subscriber');
                    alert("Notes saved.");
                  }}
                >
                  Save Notes
                </button>
                <button 
                  className={cn("flag-toggle", detailSub.flag && "active")}
                  style={{ 
                    flex: 1, 
                    justifyContent: 'center', 
                    background: detailSub.flag ? 'var(--amber)' : 'none',
                    color: detailSub.flag ? '#fff' : 'var(--amber)',
                    borderColor: 'var(--amber)',
                    borderStyle: 'solid',
                    borderWidth: 1,
                    borderRadius: 4,
                    fontSize: 11,
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    cursor: 'pointer'
                  }}
                  onClick={async () => {
                    const newFlag = !detailSub.flag;
                    // Optimistic
                    setSubscribers(prev => prev.map(s => s.id === detailSub.id ? { ...s, flag: newFlag } : s));
                    setDetailSub(prev => prev ? { ...prev, flag: newFlag } : null);
                    
                    await supabase.from('subscribers').update({ is_flagged: newFlag }).eq('id', detailSub.id);
                    logAction(newFlag ? "Flagged" : "Unflagged", `${detailSub.recipient} was ${newFlag ? 'flagged' : 'unflagged'}`, 'subscriber');
                  }}
                >
                  <Flag size={11} style={{ marginRight: 6 }} fill={detailSub.flag ? "#fff" : "none"} />
                  {detailSub.flag ? "Flagged" : "Flag for Attention"}
                </button>
              </div>

              {/* Monthly Specific Note */}
              <div style={{ marginTop: 24 }}>
                <div className="detail-section-label" style={{ color: "#b45309" }}>Monthly Shipping Note ({fmt(selectedMonth)})</div>
                <div style={{ fontSize: 10, color: "#92400e", marginBottom: 8 }}>This note will only appear for the selected month.</div>
                <textarea 
                  className="form-input" 
                  style={{ minHeight: 60, resize: 'vertical', fontSize: 11, fontFamily: 'var(--font-mono)', marginBottom: 12, width: '100%', boxSizing: 'border-box', borderColor: "#fde68a", background: "#fffbeb" }}
                  defaultValue={detailSub.monthly_notes?.[selectedMonth] || ""} 
                  id={`edit-monthly-note-${detailSub.id}`}
                  placeholder={`Special instructions for ${fmt(selectedMonth)} only...`}
                />
                <button 
                  className="submit-btn"
                  style={{ width: '100%', padding: '6px 12px', fontSize: 11, background: "#d97706" }}
                  onClick={async () => {
                    const newNote = (document.getElementById(`edit-monthly-note-${detailSub.id}`) as HTMLTextAreaElement).value;
                    const updatedMonthlyNotes = { ...(detailSub.monthly_notes || {}), [selectedMonth]: newNote };
                    
                    // Optimistic
                    setSubscribers(prev => prev.map(s => s.id === detailSub.id ? { ...s, monthly_notes: updatedMonthlyNotes } : s));
                    setDetailSub(prev => prev ? { ...prev, monthly_notes: updatedMonthlyNotes } : null);
                    
                    await supabase.from('subscribers').update({ monthly_notes: updatedMonthlyNotes }).eq('id', detailSub.id);
                    logAction("Monthly Note", `Note added for ${detailSub.recipient} in ${fmt(selectedMonth)}`, 'subscriber');
                    alert("Monthly note saved.");
                  }}
                >
                  Save Monthly Note
                </button>
              </div>

              {/* Ship-To Address Override */}
              <div key={`addr-${detailSub.id}`} style={{ marginTop: 24 }}>
                <div className="detail-section-label" style={{ color: "#0369a1" }}>Ship-To Address Override</div>
                <div style={{ fontSize: 10, color: "var(--text3)", marginBottom: 8 }}>
                  {detailSub.address_override
                    ? "✓ Pirate Ship exports use this address instead of BigCommerce's. Clear it when they no longer need it."
                    : "Leave blank to use the BigCommerce address. Fill in when someone asks to ship somewhere else."}
                </div>
                {(['name', 'street1', 'street2', 'city', 'state', 'zip'] as const).map(f => (
                  <input
                    key={f}
                    id={`ovr-${f}-${detailSub.id}`}
                    className="form-input"
                    defaultValue={(detailSub.address_override as any)?.[f] || ''}
                    placeholder={{ name: 'Recipient name', street1: 'Street address', street2: 'Apt / Suite (optional)', city: 'City', state: 'State (e.g. MS)', zip: 'ZIP' }[f]}
                    style={{ width: '100%', boxSizing: 'border-box', fontSize: 11, marginBottom: 6, borderColor: detailSub.address_override ? '#7dd3fc' : undefined }}
                  />
                ))}
                <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                  <button
                    className="submit-btn"
                    style={{ flex: 1, padding: '6px 12px', fontSize: 11, background: "#0284c7" }}
                    onClick={() => {
                      const v = (f: string) => ((document.getElementById(`ovr-${f}-${detailSub.id}`) as HTMLInputElement)?.value || '').trim();
                      const addr = { name: v('name'), street1: v('street1'), street2: v('street2'), city: v('city'), state: v('state'), zip: v('zip'), country: 'US' };
                      if (!addr.name || !addr.street1 || !addr.city || !addr.state || !addr.zip) {
                        alert("Please fill in name, street, city, state, and ZIP.");
                        return;
                      }
                      saveAddressOverride(detailSub, addr);
                    }}
                  >
                    Save Address
                  </button>
                  {detailSub.address_override && (
                    <button
                      className="submit-btn"
                      style={{ padding: '6px 12px', fontSize: 11, background: "var(--text3)" }}
                      onClick={() => { if (confirm("Clear the override and go back to the BigCommerce address?")) saveAddressOverride(detailSub, null); }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="detail-section">
              <div className="detail-section-label">Subscription Details</div>
              <EditSubscriberForm sub={detailSub} onSave={updateSubscriber} />
            </div>

            <div className="detail-section">
              <div className="detail-section-label">Timeline</div>
              <div className="timeline">
                {dbMonths.map(mo => {
                  const isActive = isActiveForMonth(detailSub, mo);
                  const isCurrent = mo === selectedMonth;
                  const isMoShipped = detailSub.shipped_months?.includes(mo);
                  return (
                    <div 
                      key={mo} 
                      className={cn("tl-month", isActive && "active", !isActive && isCurrent && "current", isMoShipped && "shipped")}
                      onClick={() => toggleShip(detailSub.id, mo)}
                      style={{ cursor: 'pointer' }}
                      title={isMoShipped ? "Mark as Unshipped" : "Mark as Shipped"}
                    >
                      {fmt(mo)}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="detail-section">
              <div className="detail-section-label">Fulfillment History</div>
              {dbMonths.filter(mo => isActiveForMonth(detailSub, mo)).map(mo => {
                const isMoShipped = detailSub.shipped_months?.includes(mo);
                return (
                  <div key={mo} className="field-row">
                    <span className="field-key">{fmt(mo)}</span>
                    <button 
                      style={{ 
                        background: 'none', 
                        border: 'none', 
                        padding: 0, 
                        cursor: 'pointer',
                        color: isMoShipped ? "var(--green)" : "var(--text3)",
                        fontWeight: 600,
                        fontSize: 12,
                        textAlign: 'right'
                      }}
                      onClick={() => toggleShip(detailSub.id, mo)}
                    >
                      {isMoShipped ? "✓ Shipped" : "Not yet shipped"}
                    </button>
                  </div>
                );
              })}
            </div>

            <button 
              className="ship-btn"
              onClick={() => toggleShip(detailSub.id)}
            >
              {detailSub.shipped_months?.includes(selectedMonth) ? (
                <>
                  <Check size={14} style={{ marginRight: 6, display: 'inline' }} />
                  {detailSub.delivery === 'pickup' ? 'Picked Up' : 'Shipped'} for {fmt(selectedMonth)}
                </>
              ) : (
                <>
                  <Package size={14} style={{ marginRight: 6, display: 'inline' }} />
                  Mark {detailSub.delivery === 'pickup' ? 'Picked Up' : 'Shipped'} for {fmt(selectedMonth)}
                </>
              )}
            </button>

            <button 
              className="submit-btn"
              style={{ marginTop: 12, background: "none", border: "1px solid #fee2e2", color: "var(--red)", width: "100%" }}
              onClick={() => deleteSubscriber(detailSub.id)}
            >
              <Trash2 size={14} style={{ marginRight: 6, display: 'inline' }} />
              Delete Subscriber
            </button>
          </>
        )}
      </div>

      {/* DETAIL PANEL - CATALOG */}
      <div className={cn("detail-panel", detailCatalogMonth && "open")}>
        {detailCatalogMonth && (
          <>
            <div className="detail-header">
              <div>
                <div className="detail-name">{fmt(detailCatalogMonth)}</div>
                <div className="detail-order">Monthly Catalog Entry</div>
              </div>
              <button className="close-btn" onClick={() => setDetailCatalogMonth(null)}><X size={14} /></button>
            </div>

            <div className="detail-section">
              <div className="detail-section-label">Album Details</div>
              <div className="form-body" style={{ padding: 0 }}>
                <div className="form-field">
                  <label className="form-label">Artist</label>
                  <input 
                    className="form-input" 
                    defaultValue={catalogData[detailCatalogMonth]?.artist || ""} 
                    id="edit-artist"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Album Title</label>
                  <input 
                    className="form-input" 
                    defaultValue={catalogData[detailCatalogMonth]?.album || ""} 
                    id="edit-album"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Label</label>
                  <input 
                    className="form-input" 
                    defaultValue={catalogData[detailCatalogMonth]?.label || ""} 
                    id="edit-label"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Label Contact</label>
                  <input 
                    className="form-input" 
                    defaultValue={catalogData[detailCatalogMonth]?.contact || ""} 
                    id="edit-contact"
                    placeholder="Email or phone number"
                  />
                </div>
                <div className="form-row">
                  <div className="form-field">
                    <label className="form-label">Wholesale Cost (Unit)</label>
                    <div style={{ position: "relative" }}>
                      <span style={{ position: "absolute", left: 10, top: 8, fontSize: 12, color: "var(--text3)" }}>$</span>
                      <input 
                        type="number"
                        step="0.01"
                        className="form-input" 
                        style={{ paddingLeft: 24 }}
                        defaultValue={catalogData[detailCatalogMonth]?.wholesaleCost || ""} 
                        id="edit-cost"
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                  <div className="form-field">
                    <label className="form-label">Active Subs</label>
                    <div className="form-input" style={{ background: "var(--surface2)", border: "1px solid var(--border)", display: "flex", alignItems: "center" }}>
                      {subscribers.filter(s => isActiveForMonth(s, detailCatalogMonth)).length}
                    </div>
                  </div>
                </div>

                <div className="detail-section-label" style={{ marginTop: 20 }}>Forecasting & Ordering</div>
                <div className="form-row">
                  <div className="form-field">
                    <label className="form-label">Predicted New Subs</label>
                    <input 
                      type="number"
                      className="form-input" 
                      defaultValue={catalogData[detailCatalogMonth]?.predictedNew || 0} 
                      id="edit-predicted"
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label">Damage Buffer %</label>
                    <input 
                      type="number"
                      className="form-input" 
                      defaultValue={catalogData[detailCatalogMonth]?.damageBuffer || 5} 
                      id="edit-buffer"
                    />
                  </div>
                </div>
                <div className="form-field">
                  <label className="form-label">Shop Extras (Retail copies)</label>
                  <input 
                    type="number"
                    className="form-input" 
                    defaultValue={catalogData[detailCatalogMonth]?.shopExtras || 0} 
                    id="edit-extras"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">JXN Subs</label>
                  <input 
                    type="number"
                    className="form-input" 
                    defaultValue={catalogData[detailCatalogMonth]?.jxnSubs || 0} 
                    id="edit-jxn"
                  />
                </div>

                <div className="form-field">
                  <label className="form-label">Notes</label>
                  <textarea 
                    className="form-input" 
                    style={{ minHeight: 80, resize: 'vertical' }}
                    defaultValue={catalogData[detailCatalogMonth]?.notes || ""} 
                    id="edit-catalog-notes"
                    placeholder="Ordering details, release dates, etc."
                  />
                </div>
              </div>
            </div>

            <button 
              className="ship-btn"
              onClick={() => {
                const artist = (document.getElementById('edit-artist') as HTMLInputElement).value;
                const album = (document.getElementById('edit-album') as HTMLInputElement).value;
                const label = (document.getElementById('edit-label') as HTMLInputElement).value;
                const contact = (document.getElementById('edit-contact') as HTMLInputElement).value;
                const notes = (document.getElementById('edit-catalog-notes') as HTMLTextAreaElement).value;
                const cost = parseFloat((document.getElementById('edit-cost') as HTMLInputElement).value) || 0;
                const predicted = parseInt((document.getElementById('edit-predicted') as HTMLInputElement).value) || 0;
                const buffer = parseInt((document.getElementById('edit-buffer') as HTMLInputElement).value) || 0;
                const extras = parseInt((document.getElementById('edit-extras') as HTMLInputElement).value) || 0;
                const jxn = parseInt((document.getElementById('edit-jxn') as HTMLInputElement).value) || 0;
                updateCatalog(detailCatalogMonth, artist, album, label, contact, notes, cost, predicted, buffer, extras, jxn);
              }}
            >
              <Save size={14} style={{ marginRight: 6, display: 'inline' }} />
              Save Catalog Entry
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default App;
