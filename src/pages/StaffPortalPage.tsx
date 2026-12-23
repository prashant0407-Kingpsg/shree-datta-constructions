import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Compass,
  Download,
  Eye,
  EyeOff,
  Inbox,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Shield,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { API_BASE, apiFetch, safeHref } from '../api/client';
import { COMPANY_INFO } from '../data/siteData';
import type {
  AdminStats,
  AuditLogRecord,
  CustomerRecord,
  EnquiryRecord,
  EnquiryStatus,
  EnquirySummary,
  ProjectRecord,
  SafeUser,
  StaffOption,
  WaStatus,
} from '../types';

type PortalTab = 'dashboard' | 'enquiries' | 'customers' | 'projects' | 'admin';

interface StaffPortalPageProps {
  onExit: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const ENQUIRY_STATUSES: EnquiryStatus[] = [
  'New',
  'Contacted',
  'In Progress',
  'Completed',
];
const PROJECT_CATEGORIES = [
  'Residential',
  'Interior',
  'Exterior',
  '2D Planning',
  'Working Drawings',
  'AutoCAD Planning',
  'Commercial',
  'Other',
];
const PROJECT_STATUSES = [
  'Planning',
  'Design',
  'Working Drawings',
  'Execution',
  'Completed',
];

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function StaffPortalPage({ onExit, onNotify }: StaffPortalPageProps) {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [dbConfigured, setDbConfigured] = useState(true);
  const [user, setUser] = useState<SafeUser | null>(null);
  const [activeTab, setActiveTab] = useState<PortalTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Login form state (Full Name above Email Address, matching user requirement)
  const [loginFullName, setLoginFullName] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // First-run Admin Bootstrap form state
  const [bootName, setBootName] = useState('');
  const [bootEmail, setBootEmail] = useState('');
  const [bootPassword, setBootPassword] = useState('');

  // Portal data
  const [summary, setSummary] = useState<EnquirySummary>({
    total: 0,
    newEnquiries: 0,
    followUpsDueToday: 0,
    overdueFollowUps: 0,
    unassigned: 0,
  });
  const [staffOptions, setStaffOptions] = useState<StaffOption[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [adminStats, setAdminStats] = useState<AdminStats | null>(null);
  const [adminStaff, setAdminStaff] = useState<SafeUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  // Enquiry filters
  const [enqSearch, setEnqSearch] = useState('');
  const [enqStatusFilter, setEnqStatusFilter] = useState('');
  const [enqFollowUpFilter, setEnqFollowUpFilter] = useState('all');
  const [enqAssigneeFilter, setEnqAssigneeFilter] = useState('');

  // Enquiry modal
  const [selectedEnquiry, setSelectedEnquiry] = useState<EnquiryRecord | null>(null);
  const [modalStatus, setModalStatus] = useState<EnquiryStatus>('New');
  const [modalAssignee, setModalAssignee] = useState('');
  const [modalFollowUp, setModalFollowUp] = useState('');
  const [modalWaStatus, setModalWaStatus] = useState<WaStatus>('pending');
  const [modalNotes, setModalNotes] = useState('');

  // Customer form
  const [custSearch, setCustSearch] = useState('');
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custLocation, setCustLocation] = useState('Kolhapur');

  // Project form
  const [projTitle, setProjTitle] = useState('');
  const [projCategory, setProjCategory] = useState('Residential');
  const [projLocation, setProjLocation] = useState('Kolhapur');
  const [projEngineer, setProjEngineer] = useState('');
  const [projPublished, setProjPublished] = useState(false);

  // Admin create staff form
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'staff' | 'admin'>('staff');

  const buildEnquiryQuery = useCallback(() => {
    const params = new URLSearchParams();
    if (enqSearch.trim()) params.set('search', enqSearch.trim());
    if (enqStatusFilter) params.set('status', enqStatusFilter);
    if (enqFollowUpFilter && enqFollowUpFilter !== 'all') {
      params.set('followUpFilter', enqFollowUpFilter);
    }
    if (enqAssigneeFilter) params.set('assignedTo', enqAssigneeFilter);
    return params.toString();
  }, [enqSearch, enqStatusFilter, enqFollowUpFilter, enqAssigneeFilter]);

  const loadEnquiries = useCallback(async () => {
    const qs = buildEnquiryQuery();
    const res = await apiFetch<{ data?: EnquiryRecord[] }>(
      `/enquiries${qs ? `?${qs}` : ''}`
    );
    setEnquiries(res.data || []);
  }, [buildEnquiryQuery]);

  const loadSummary = useCallback(async () => {
    const res = await apiFetch<EnquirySummary>('/enquiries/summary');
    setSummary(res);
  }, []);

  const loadStaffOptions = useCallback(async () => {
    const res = await apiFetch<{ data?: StaffOption[] }>('/enquiries/staff-options');
    setStaffOptions(res.data || []);
  }, []);

  const loadCustomers = useCallback(async () => {
    const qs = custSearch.trim()
      ? `?search=${encodeURIComponent(custSearch.trim())}`
      : '';
    const res = await apiFetch<{ data?: CustomerRecord[] }>(`/customers${qs}`);
    setCustomers(res.data || []);
  }, [custSearch]);

  const loadProjects = useCallback(async () => {
    const res = await apiFetch<{ data?: ProjectRecord[] }>('/projects');
    setProjects(res.data || []);
  }, []);

  const loadAdminPanel = useCallback(async () => {
    const [statsRes, staffRes, logsRes] = await Promise.all([
      apiFetch<AdminStats>('/admin/stats'),
      apiFetch<{ data?: SafeUser[] }>('/admin/staff'),
      apiFetch<{ data?: AuditLogRecord[] }>('/admin/audit-logs?limit=25'),
    ]);
    setAdminStats(statsRes);
    setAdminStaff(staffRes.data || []);
    setAuditLogs(logsRes.data || []);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      await Promise.all([
        loadStaffOptions(),
        loadSummary(),
        loadEnquiries(),
        loadCustomers(),
        loadProjects(),
      ]);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Could not load portal data.',
        'error'
      );
    }
  }, [loadStaffOptions, loadSummary, loadEnquiries, loadCustomers, loadProjects, onNotify]);

  // Verify existing cookie session on mount
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const me = await apiFetch<{ user?: SafeUser }>('/auth/me');
        if (active && me.user) {
          setUser(me.user);
          setCheckingAuth(false);
          return;
        }
      } catch {
        // Not signed in — inspect setup status
      }

      try {
        const status = await apiFetch<{
          databaseConfigured: boolean;
          needsAdminBootstrap: boolean;
        }>('/auth/setup-status');
        if (!active) return;
        setDbConfigured(status.databaseConfigured);
        setNeedsBootstrap(status.needsAdminBootstrap);
      } catch {
        // Keep regular login form visible
      } finally {
        if (active) setCheckingAuth(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user) {
      loadAll();
    }
  }, [user, loadAll]);

  useEffect(() => {
    if (user) {
      const timer = setTimeout(() => {
        loadEnquiries().catch((err) =>
          onNotify(err instanceof Error ? err.message : 'Filter error.', 'error')
        );
      }, 220);
      return () => clearTimeout(timer);
    }
  }, [enqSearch, enqStatusFilter, enqFollowUpFilter, enqAssigneeFilter, user, loadEnquiries, onNotify]);

  useEffect(() => {
    if (user) {
      const timer = setTimeout(() => {
        loadCustomers().catch(() => {});
      }, 220);
      return () => clearTimeout(timer);
    }
  }, [custSearch, user, loadCustomers]);

  useEffect(() => {
    if (activeTab === 'admin' && user?.role === 'admin') {
      loadAdminPanel().catch((err) =>
        onNotify(err instanceof Error ? err.message : 'Admin load failed.', 'error')
      );
    }
  }, [activeTab, user, loadAdminPanel, onNotify]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await apiFetch<{ user: SafeUser }>('/auth/login', {
        method: 'POST',
        body: {
          fullName: loginFullName.trim(),
          email: loginEmail.trim(),
          password: loginPassword,
        },
      });
      setUser(res.user);
      setLoginPassword('');
      onNotify('Signed in successfully.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleBootstrap = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await apiFetch<{ user: SafeUser }>('/auth/bootstrap-admin', {
        method: 'POST',
        body: {
          fullName: bootName.trim(),
          email: bootEmail.trim(),
          password: bootPassword,
        },
      });
      setUser(res.user);
      setNeedsBootstrap(false);
      onNotify('Primary admin account created.');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Could not create admin account.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Clear local user state regardless
    }
    setUser(null);
    setActiveTab('dashboard');
    setSelectedEnquiry(null);
    setLoginEmail('');
    setLoginPassword('');
  };

  const openEnquiryModal = (enq: EnquiryRecord) => {
    setSelectedEnquiry(enq);
    setModalStatus(enq.status);
    setModalAssignee(enq.assigned_to || '');
    setModalFollowUp(enq.follow_up_date || '');
    setModalWaStatus(enq.wa_status || 'pending');
    setModalNotes(enq.staff_notes || '');
  };

  const handleSaveEnquiry = async () => {
    if (!selectedEnquiry) return;
    try {
      await apiFetch(`/enquiries/${encodeURIComponent(selectedEnquiry.id)}`, {
        method: 'PATCH',
        body: {
          status: modalStatus,
          assignedTo: modalAssignee || null,
          followUpDate: modalFollowUp || null,
          waStatus: modalWaStatus,
          staffNotes: modalNotes.trim(),
        },
      });
      setSelectedEnquiry(null);
      await Promise.all([loadEnquiries(), loadSummary()]);
      onNotify('Enquiry updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleDeleteEnquiry = async () => {
    if (!selectedEnquiry) return;
    try {
      await apiFetch(`/enquiries/${encodeURIComponent(selectedEnquiry.id)}`, {
        method: 'DELETE',
      });
      setSelectedEnquiry(null);
      await Promise.all([loadEnquiries(), loadSummary()]);
      onNotify('Enquiry deleted.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleExportCsv = async () => {
    try {
      const qs = buildEnquiryQuery();
      const res = await fetch(`${API_BASE}/enquiries/export.csv${qs ? `?${qs}` : ''}`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('CSV export failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `shree-datta-enquiries-${getTodayIso()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify('CSV exported.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'CSV export failed.', 'error');
    }
  };

  const handleCreateCustomer = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/customers', {
        method: 'POST',
        body: {
          fullName: custName.trim(),
          phone: custPhone.trim(),
          email: custEmail.trim(),
          location: custLocation.trim() || 'Kolhapur',
        },
      });
      setCustName('');
      setCustPhone('');
      setCustEmail('');
      setCustLocation('Kolhapur');
      await loadCustomers();
      onNotify('Customer added.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not add customer.', 'error');
    }
  };

  const handleCreateProject = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/projects', {
        method: 'POST',
        body: {
          title: projTitle.trim(),
          category: projCategory,
          location: projLocation.trim() || 'Kolhapur',
          assignedEngineerId: projEngineer || null,
          isPublished: projPublished,
        },
      });
      setProjTitle('');
      setProjCategory('Residential');
      setProjLocation('Kolhapur');
      setProjEngineer('');
      setProjPublished(false);
      await loadProjects();
      onNotify('Project created.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create project.', 'error');
    }
  };

  const handleCreateStaff = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/staff', {
        method: 'POST',
        body: {
          fullName: newStaffName.trim(),
          email: newStaffEmail.trim(),
          password: newStaffPassword,
          role: newStaffRole,
        },
      });
      setNewStaffName('');
      setNewStaffEmail('');
      setNewStaffPassword('');
      setNewStaffRole('staff');
      await Promise.all([loadAdminPanel(), loadStaffOptions()]);
      onNotify('Staff account created.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Could not create staff account.',
        'error'
      );
    }
  };

  // ===== AUTH / SIGN IN SCREEN =====
  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0c1c33] px-4 py-12 text-white">
        <div className="w-full max-w-[440px]">
          <div className="mb-8 text-center">
            <p className="font-display text-3xl font-semibold text-white">
              {COMPANY_INFO.name}
            </p>
            <p className="mt-1.5 text-xs font-medium tracking-[0.16em] text-[#e3bd63]">
              Staff &amp; Admin Control Desk
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-white p-7 text-[#0f172a] shadow-2xl sm:p-8">
            <h1 className="font-display text-2xl font-semibold text-[#0c1c33]">
              {needsBootstrap ? 'Initial Admin Setup' : 'Staff Sign In'}
            </h1>
            <p className="mt-1.5 text-sm text-[#64748b]">
              {needsBootstrap
                ? 'Create the primary administrator account to lock first-run setup.'
                : 'Enter your credentials to view incoming client enquiries and projects.'}
            </p>

            {!dbConfigured && (
              <div className="mt-4 flex items-start gap-2 rounded-md border border-[#a16207]/30 bg-[#fefce8] px-3.5 py-2.5 text-xs text-[#854d0e]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Database is not configured yet. Set DATABASE_URL in server environment variables.</span>
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-md border border-[#b9382c]/30 bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#991b1b]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {checkingAuth ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#64748b]">
                <Loader2 className="h-4 w-4 animate-spin text-[#c89b3c]" />
                Checking session...
              </div>
            ) : needsBootstrap ? (
              <form onSubmit={handleBootstrap} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="boot-name" className="mb-1.5 block text-xs font-semibold text-[#0c1c33]">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
                    <input
                      id="boot-name"
                      type="text"
                      value={bootName}
                      onChange={(e) => setBootName(e.target.value)}
                      placeholder="Er. Rhutika R Rhatankar"
                      required
                      className="min-h-[44px] w-full rounded-md border border-[#d8dde4] bg-[#f8f9fb] pl-10 pr-3.5 text-sm focus:border-[#c89b3c] focus:bg-white"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="boot-email" className="mb-1.5 block text-xs font-semibold text-[#0c1c33]">
                    Admin Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
                    <input
                      id="boot-email"
                      type="email"
                      value={bootEmail}
                      onChange={(e) => setBootEmail(e.target.value)}
                      placeholder="admin@shreedatta.com"
                      required
                      className="min-h-[44px] w-full rounded-md border border-[#d8dde4] bg-[#f8f9fb] pl-10 pr-3.5 text-sm focus:border-[#c89b3c] focus:bg-white"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="boot-password" className="mb-1.5 block text-xs font-semibold text-[#0c1c33]">
                    Strong Password (10+ chars + number)
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
                    <input
                      id="boot-password"
                      type="password"
                      value={bootPassword}
                      onChange={(e) => setBootPassword(e.target.value)}
                      placeholder="Choose a strong password"
                      required
                      className="min-h-[44px] w-full rounded-md border border-[#d8dde4] bg-[#f8f9fb] pl-10 pr-3.5 text-sm focus:border-[#c89b3c] focus:bg-white"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="mt-2 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-[#c89b3c] px-4 text-sm font-semibold text-[#0c1c33] transition-colors hover:bg-[#b3882f] disabled:opacity-60"
                >
                  {authLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create Admin Account
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                {/* Full Name above Email Address */}
                <div>
                  <label
                    htmlFor="login-fullname"
                    className="mb-1.5 block text-xs font-semibold text-[#0c1c33]"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
                    <input
                      id="login-fullname"
                      type="text"
                      value={loginFullName}
                      onChange={(e) => setLoginFullName(e.target.value)}
                      placeholder="Enter your full name"
                      autoComplete="name"
                      className="min-h-[44px] w-full rounded-md border border-[#d8dde4] bg-[#f8f9fb] pl-10 pr-3.5 text-sm focus:border-[#c89b3c] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1.5 block text-xs font-semibold text-[#0c1c33]"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
                    <input
                      id="login-email"
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="staff@shreedatta.com"
                      autoComplete="email"
                      required
                      className="min-h-[44px] w-full rounded-md border border-[#d8dde4] bg-[#f8f9fb] pl-10 pr-3.5 text-sm focus:border-[#c89b3c] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-1.5 block text-xs font-semibold text-[#0c1c33]"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      required
                      className="min-h-[44px] w-full rounded-md border border-[#d8dde4] bg-[#f8f9fb] pl-10 pr-11 text-sm focus:border-[#c89b3c] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-[#64748b] hover:text-[#0c1c33]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="mt-2 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-[#c89b3c] px-4 text-sm font-semibold text-[#0c1c33] transition-colors hover:bg-[#b3882f] disabled:opacity-60"
                >
                  {authLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Access Dashboard
                </button>
              </form>
            )}

            <p className="mt-5 text-center text-[11px] text-[#64748b]">
              Protected HttpOnly cookie session &amp; bcrypt verification
            </p>
          </div>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-2 text-sm text-white/80 transition-colors hover:text-[#e3bd63]"
            >
              <ArrowLeft className="h-4 w-4" />
              Return to Main Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== AUTHENTICATED DASHBOARD =====
  const navItems: Array<{ id: PortalTab; label: string; icon: typeof LayoutDashboard; adminOnly?: boolean }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'enquiries', label: 'Enquiries', icon: Inbox },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'projects', label: 'Projects', icon: Compass },
    { id: 'admin', label: 'Admin Panel', icon: Shield, adminOnly: true },
  ];

  const visibleNav = navItems.filter((item) => !item.adminOnly || user.role === 'admin');
  const todayIso = getTodayIso();

  const renderFollowUp = (dateStr: string | null, status: string) => {
    if (!dateStr) return <span className="text-[#94a3b8]">—</span>;
    if (status === 'Completed') {
      return <span className="font-mono-nums text-xs text-[#64748b]">{dateStr}</span>;
    }
    if (dateStr < todayIso) {
      return <span className="font-mono-nums text-xs font-semibold text-[#b9382c]">Overdue · {dateStr}</span>;
    }
    if (dateStr === todayIso) {
      return <span className="text-xs font-semibold text-[#a16207]">Due Today</span>;
    }
    return <span className="font-mono-nums text-xs text-[#1f7a4c]">{dateStr}</span>;
  };

  return (
    <div className="flex min-h-screen bg-[#f4f5f7] text-[#0f172a]">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[250px] flex-col bg-[#0c1c33] text-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-[70px] items-center justify-between border-b border-white/10 px-6">
          <div>
            <p className="font-display text-lg font-semibold leading-tight text-white">
              Shree Datta
            </p>
            <p className="text-[10px] tracking-[0.18em] text-[#e3bd63]">CONSTRUCTIONS</p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="text-white/70 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Portal navigation" className="flex-1 space-y-1 p-4">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-md px-3.5 text-sm font-medium transition-colors ${
                  activeTab === item.id
                    ? 'bg-[#c89b3c] text-[#0c1c33]'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Staff Profile Section */}
        <div className="border-t border-white/10 p-4">
          <div className="mb-3 flex items-center gap-3 rounded-md bg-white/5 px-3 py-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#c89b3c]/20 text-sm font-semibold text-[#e3bd63]">
              {user.full_name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{user.full_name}</p>
              <p className="truncate text-xs text-white/60">
                {user.role === 'admin' ? 'Administrator' : 'Staff Member'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-md border border-white/15 text-xs font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[70px] items-center justify-between gap-4 border-b border-[#e2e5ea] bg-white px-5 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#e2e5ea] text-[#0c1c33] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-xs text-[#64748b]">Operations Desk</p>
              <h1 className="font-display text-lg font-semibold leading-tight text-[#0c1c33]">
                {visibleNav.find((n) => n.id === activeTab)?.label || 'Dashboard'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-[#475569] sm:inline">
              Welcome, <strong className="text-[#0c1c33]">{user.full_name}</strong>
            </span>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#c89b3c] px-3.5 text-xs font-semibold text-[#0c1c33] hover:bg-[#b3882f]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Exit Portal
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-8">
          {/* DASHBOARD TAB */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { label: 'Total Enquiries', value: summary.total, tone: 'text-[#0c1c33]' },
                  { label: 'New Enquiries', value: summary.newEnquiries, tone: 'text-[#1d4ed8]' },
                  { label: 'Follow-ups Today', value: summary.followUpsDueToday, tone: 'text-[#a16207]' },
                  { label: 'Overdue Follow-ups', value: summary.overdueFollowUps, tone: 'text-[#b9382c]' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-lg border border-[#e2e5ea] bg-white p-5"
                  >
                    <p className="text-xs font-medium text-[#64748b]">{stat.label}</p>
                    <p className={`tabular-nums mt-2 text-3xl font-semibold ${stat.tone}`}>
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-[#e2e5ea] bg-white">
                <div className="flex items-center justify-between border-b border-[#e2e5ea] px-5 py-4">
                  <h2 className="font-display text-lg font-semibold text-[#0c1c33]">
                    Recent Incoming Enquiries
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('enquiries')}
                    className="text-xs font-semibold text-[#b3882f] hover:text-[#0c1c33]"
                  >
                    View All
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-[#e2e5ea] bg-[#f8f9fb] text-xs font-semibold text-[#475569]">
                      <tr>
                        <th className="px-5 py-3">Client</th>
                        <th className="px-4 py-3">Phone</th>
                        <th className="px-4 py-3">Project Type</th>
                        <th className="px-4 py-3">Assigned</th>
                        <th className="px-4 py-3">Follow-up</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f3f6]">
                      {enquiries.slice(0, 5).length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-5 py-10 text-center text-sm text-[#64748b]">
                            No enquiries recorded yet.
                          </td>
                        </tr>
                      ) : (
                        enquiries.slice(0, 5).map((enq) => (
                          <tr key={enq.id} className="hover:bg-[#f8f9fb]">
                            <td className="px-5 py-3 font-medium text-[#0c1c33]">
                              {enq.name}
                              <span className="block text-[11px] font-normal text-[#64748b]">
                                {enq.source === 'ai_assistant' ? 'RUTUILOVEX AI' : enq.source}
                              </span>
                            </td>
                            <td className="tabular-nums px-4 py-3 text-[#475569]">{enq.phone}</td>
                            <td className="px-4 py-3 text-[#475569]">{enq.project_type}</td>
                            <td className="px-4 py-3 text-[#475569]">{enq.assigned_to_name || 'Unassigned'}</td>
                            <td className="px-4 py-3">{renderFollowUp(enq.follow_up_date, enq.status)}</td>
                            <td className="px-4 py-3 text-xs font-semibold text-[#0c1c33]">{enq.status}</td>
                            <td className="px-5 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => openEnquiryModal(enq)}
                                className="rounded border border-[#d8dde4] px-3 py-1.5 text-xs font-semibold text-[#0c1c33] hover:bg-[#f4f5f7]"
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ENQUIRIES TAB */}
          {activeTab === 'enquiries' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-[#e2e5ea] bg-white p-4">
                <input
                  type="text"
                  value={enqSearch}
                  onChange={(e) => setEnqSearch(e.target.value)}
                  placeholder="Search name, phone, type..."
                  className="min-h-[38px] min-w-[200px] flex-1 rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                />
                <select
                  value={enqStatusFilter}
                  onChange={(e) => setEnqStatusFilter(e.target.value)}
                  aria-label="Filter by status"
                  className="min-h-[38px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-xs font-medium text-[#0c1c33]"
                >
                  <option value="">All Statuses</option>
                  {ENQUIRY_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <select
                  value={enqFollowUpFilter}
                  onChange={(e) => setEnqFollowUpFilter(e.target.value)}
                  aria-label="Filter by follow-up"
                  className="min-h-[38px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-xs font-medium text-[#0c1c33]"
                >
                  <option value="all">All Follow-ups</option>
                  <option value="overdue">Overdue</option>
                  <option value="today">Due Today</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="scheduled">Any Scheduled</option>
                </select>
                <select
                  value={enqAssigneeFilter}
                  onChange={(e) => setEnqAssigneeFilter(e.target.value)}
                  aria-label="Filter by assignee"
                  className="min-h-[38px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-xs font-medium text-[#0c1c33]"
                >
                  <option value="">All Assignees</option>
                  <option value="unassigned">Unassigned</option>
                  {staffOptions.map((st) => (
                    <option key={st.id} value={st.id}>{st.full_name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-md bg-[#0c1c33] px-4 text-xs font-semibold text-white hover:bg-[#1b365d]"
                >
                  <Download className="h-3.5 w-3.5 text-[#e3bd63]" />
                  Export CSV
                </button>
              </div>

              <div className="overflow-x-auto rounded-lg border border-[#e2e5ea] bg-white">
                <table className="w-full min-w-[780px] text-left text-sm">
                  <thead className="border-b border-[#e2e5ea] bg-[#f8f9fb] text-xs font-semibold text-[#475569]">
                    <tr>
                      <th className="px-5 py-3">Client</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Project Type</th>
                      <th className="px-4 py-3">Assigned</th>
                      <th className="px-4 py-3">Follow-up</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">WhatsApp</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f3f6]">
                    {enquiries.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-5 py-10 text-center text-sm text-[#64748b]">
                          No enquiries match your current filters.
                        </td>
                      </tr>
                    ) : (
                      enquiries.map((enq) => (
                        <tr key={enq.id} className="hover:bg-[#f8f9fb]">
                          <td className="px-5 py-3">
                            <span className="font-medium text-[#0c1c33]">{enq.name}</span>
                            <span className="block text-xs text-[#64748b]">{enq.email || 'No email'}</span>
                          </td>
                          <td className="tabular-nums px-4 py-3 text-[#475569]">{enq.phone}</td>
                          <td className="px-4 py-3 text-[#475569]">{enq.project_type}</td>
                          <td className="px-4 py-3 text-[#475569]">{enq.assigned_to_name || 'Unassigned'}</td>
                          <td className="px-4 py-3">{renderFollowUp(enq.follow_up_date, enq.status)}</td>
                          <td className="px-4 py-3 text-xs font-semibold text-[#0c1c33]">{enq.status}</td>
                          <td className="px-4 py-3 text-xs capitalize text-[#475569]">{enq.wa_status}</td>
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openEnquiryModal(enq)}
                              className="rounded border border-[#d8dde4] px-3 py-1.5 text-xs font-semibold text-[#0c1c33] hover:bg-[#f4f5f7]"
                            >
                              Manage
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CUSTOMERS TAB */}
          {activeTab === 'customers' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateCustomer}
                className="grid grid-cols-1 gap-3 rounded-lg border border-[#e2e5ea] bg-white p-5 sm:grid-cols-2 lg:grid-cols-5"
              >
                <input
                  type="text"
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  placeholder="Full name"
                  required
                  className="min-h-[40px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                />
                <input
                  type="tel"
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  placeholder="Phone number"
                  required
                  className="min-h-[40px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                />
                <input
                  type="email"
                  value={custEmail}
                  onChange={(e) => setCustEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="min-h-[40px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                />
                <input
                  type="text"
                  value={custLocation}
                  onChange={(e) => setCustLocation(e.target.value)}
                  placeholder="Location"
                  className="min-h-[40px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                />
                <button
                  type="submit"
                  className="min-h-[40px] rounded-md bg-[#0c1c33] px-4 text-xs font-semibold text-white hover:bg-[#1b365d]"
                >
                  Add Customer
                </button>
              </form>

              <div className="rounded-lg border border-[#e2e5ea] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e5ea] px-5 py-4">
                  <h2 className="font-display text-lg font-semibold text-[#0c1c33]">
                    Customer Directory
                  </h2>
                  <input
                    type="text"
                    value={custSearch}
                    onChange={(e) => setCustSearch(e.target.value)}
                    placeholder="Search customers..."
                    className="min-h-[36px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="border-b border-[#e2e5ea] bg-[#f8f9fb] text-xs font-semibold text-[#475569]">
                      <tr>
                        <th className="px-5 py-3">Name</th>
                        <th className="px-4 py-3">Phone</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Location</th>
                        <th className="px-4 py-3">Records</th>
                        {user.role === 'admin' && <th className="px-5 py-3 text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f3f6]">
                      {customers.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-5 py-10 text-center text-sm text-[#64748b]">
                            No customers recorded yet.
                          </td>
                        </tr>
                      ) : (
                        customers.map((c) => (
                          <tr key={c.id} className="hover:bg-[#f8f9fb]">
                            <td className="px-5 py-3 font-medium text-[#0c1c33]">{c.full_name}</td>
                            <td className="tabular-nums px-4 py-3 text-[#475569]">{c.phone}</td>
                            <td className="px-4 py-3 text-[#475569]">{c.email || '—'}</td>
                            <td className="px-4 py-3 text-[#475569]">{c.location}</td>
                            <td className="tabular-nums px-4 py-3 text-xs text-[#64748b]">
                              {c.enquiry_count} enquiries · {c.project_count} projects
                            </td>
                            {user.role === 'admin' && (
                              <td className="px-5 py-3 text-right">
                                <button
                                  type="button"
                                  aria-label={`Delete ${c.full_name}`}
                                  onClick={async () => {
                                    try {
                                      await apiFetch(`/customers/${encodeURIComponent(c.id)}`, {
                                        method: 'DELETE',
                                      });
                                      await loadCustomers();
                                      onNotify('Customer deleted.');
                                    } catch (err) {
                                      onNotify(err instanceof Error ? err.message : 'Delete failed.', 'error');
                                    }
                                  }}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#b9382c]/30 text-[#b9382c] hover:bg-[#fef2f2]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* PROJECTS TAB */}
          {activeTab === 'projects' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateProject}
                className="grid grid-cols-1 items-center gap-3 rounded-lg border border-[#e2e5ea] bg-white p-5 sm:grid-cols-2 lg:grid-cols-6"
              >
                <input
                  type="text"
                  value={projTitle}
                  onChange={(e) => setProjTitle(e.target.value)}
                  placeholder="Project title"
                  required
                  className="min-h-[40px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                />
                <select
                  value={projCategory}
                  onChange={(e) => setProjCategory(e.target.value)}
                  className="min-h-[40px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-xs"
                >
                  {PROJECT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={projLocation}
                  onChange={(e) => setProjLocation(e.target.value)}
                  placeholder="Location"
                  className="min-h-[40px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                />
                <select
                  value={projEngineer}
                  onChange={(e) => setProjEngineer(e.target.value)}
                  className="min-h-[40px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-xs"
                >
                  <option value="">Unassigned</option>
                  {staffOptions.map((st) => (
                    <option key={st.id} value={st.id}>{st.full_name}</option>
                  ))}
                </select>
                <label className="flex items-center gap-2 text-xs font-medium text-[#0c1c33]">
                  <input
                    type="checkbox"
                    checked={projPublished}
                    onChange={(e) => setProjPublished(e.target.checked)}
                  />
                  Publish to gallery
                </label>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-md bg-[#0c1c33] px-4 text-xs font-semibold text-white hover:bg-[#1b365d]"
                >
                  Create Project
                </button>
              </form>

              <div className="overflow-x-auto rounded-lg border border-[#e2e5ea] bg-white">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="border-b border-[#e2e5ea] bg-[#f8f9fb] text-xs font-semibold text-[#475569]">
                    <tr>
                      <th className="px-5 py-3">Project</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Engineer</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Visibility</th>
                      {user.role === 'admin' && <th className="px-5 py-3 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f3f6]">
                    {projects.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-5 py-10 text-center text-sm text-[#64748b]">
                          No projects created yet.
                        </td>
                      </tr>
                    ) : (
                      projects.map((p) => (
                        <tr key={p.id} className="hover:bg-[#f8f9fb]">
                          <td className="px-5 py-3">
                            <span className="font-medium text-[#0c1c33]">{p.title}</span>
                            <span className="block text-xs text-[#64748b]">{p.location}</span>
                          </td>
                          <td className="px-4 py-3 text-[#475569]">{p.category}</td>
                          <td className="px-4 py-3 text-[#475569]">{p.assigned_engineer_name || 'Unassigned'}</td>
                          <td className="px-4 py-3">
                            <select
                              value={p.status}
                              onChange={async (e) => {
                                try {
                                  await apiFetch(`/projects/${encodeURIComponent(p.id)}`, {
                                    method: 'PATCH',
                                    body: { status: e.target.value },
                                  });
                                  await loadProjects();
                                  onNotify('Project status updated.');
                                } catch (err) {
                                  onNotify(err instanceof Error ? err.message : 'Update failed.', 'error');
                                }
                              }}
                              className="rounded border border-[#d8dde4] bg-white px-2.5 py-1.5 text-xs"
                            >
                              {PROJECT_STATUSES.map((s) => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await apiFetch(`/projects/${encodeURIComponent(p.id)}`, {
                                    method: 'PATCH',
                                    body: { isPublished: !p.is_published },
                                  });
                                  await loadProjects();
                                  onNotify(p.is_published ? 'Moved to draft.' : 'Published to gallery.');
                                } catch (err) {
                                  onNotify(err instanceof Error ? err.message : 'Update failed.', 'error');
                                }
                              }}
                              className="rounded border border-[#d8dde4] px-2.5 py-1 text-xs font-semibold text-[#0c1c33] hover:bg-[#f4f5f7]"
                            >
                              {p.is_published ? 'Published' : 'Draft'}
                            </button>
                          </td>
                          {user.role === 'admin' && (
                            <td className="px-5 py-3 text-right">
                              <button
                                type="button"
                                aria-label={`Delete ${p.title}`}
                                onClick={async () => {
                                  try {
                                    await apiFetch(`/projects/${encodeURIComponent(p.id)}`, {
                                      method: 'DELETE',
                                    });
                                    await loadProjects();
                                    onNotify('Project deleted.');
                                  } catch (err) {
                                    onNotify(err instanceof Error ? err.message : 'Delete failed.', 'error');
                                  }
                                }}
                                className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#b9382c]/30 text-[#b9382c] hover:bg-[#fef2f2]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ADMIN TAB */}
          {activeTab === 'admin' && user.role === 'admin' && (
            <div className="space-y-6">
              {adminStats && (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    { label: 'Customers', value: adminStats.totals.customers },
                    { label: 'Projects', value: adminStats.totals.projects },
                    { label: 'Published', value: adminStats.totals.publishedProjects },
                    { label: 'Active Staff', value: adminStats.totals.activeUsers },
                    { label: 'AI Chats', value: adminStats.totals.aiConversations },
                    { label: 'AI Messages', value: adminStats.totals.aiMessages },
                  ].map((s) => (
                    <div key={s.label} className="rounded-lg border border-[#e2e5ea] bg-white p-4">
                      <p className="text-xs text-[#64748b]">{s.label}</p>
                      <p className="tabular-nums mt-1 text-2xl font-semibold text-[#0c1c33]">{s.value}</p>
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={handleCreateStaff}
                className="grid grid-cols-1 gap-3 rounded-lg border border-[#e2e5ea] bg-white p-5 sm:grid-cols-2 lg:grid-cols-5"
              >
                <input
                  type="text"
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="Full name"
                  required
                  className="min-h-[40px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                />
                <input
                  type="email"
                  value={newStaffEmail}
                  onChange={(e) => setNewStaffEmail(e.target.value)}
                  placeholder="Email address"
                  required
                  className="min-h-[40px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                />
                <input
                  type="password"
                  value={newStaffPassword}
                  onChange={(e) => setNewStaffPassword(e.target.value)}
                  placeholder="Password (10+ chars + number)"
                  required
                  className="min-h-[40px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                />
                <select
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value as 'staff' | 'admin')}
                  className="min-h-[40px] rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-xs"
                >
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
                </select>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-md bg-[#0c1c33] px-4 text-xs font-semibold text-white hover:bg-[#1b365d]"
                >
                  Create Account
                </button>
              </form>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="overflow-x-auto rounded-lg border border-[#e2e5ea] bg-white">
                  <div className="border-b border-[#e2e5ea] px-5 py-4">
                    <h2 className="font-display text-lg font-semibold text-[#0c1c33]">
                      Team Accounts
                    </h2>
                  </div>
                  <table className="w-full min-w-[460px] text-left text-sm">
                    <thead className="border-b border-[#e2e5ea] bg-[#f8f9fb] text-xs font-semibold text-[#475569]">
                      <tr>
                        <th className="px-4 py-3">Name</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f3f6]">
                      {adminStaff.map((member) => (
                        <tr key={member.id}>
                          <td className="px-4 py-3">
                            <span className="font-medium text-[#0c1c33]">{member.full_name}</span>
                            <span className="block text-xs text-[#64748b]">{member.email}</span>
                          </td>
                          <td className="px-4 py-3 capitalize text-[#475569]">{member.role}</td>
                          <td className="px-4 py-3 text-xs font-semibold">
                            {member.is_active ? 'Active' : 'Disabled'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {member.id === user.id ? (
                              <span className="text-xs text-[#64748b]">Current Admin</span>
                            ) : (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await apiFetch(`/admin/staff/${encodeURIComponent(member.id)}`, {
                                        method: 'PATCH',
                                        body: { isActive: !member.is_active },
                                      });
                                      await Promise.all([loadAdminPanel(), loadStaffOptions()]);
                                      onNotify('Staff status updated.');
                                    } catch (err) {
                                      onNotify(err instanceof Error ? err.message : 'Update failed.', 'error');
                                    }
                                  }}
                                  className="rounded border border-[#d8dde4] px-2.5 py-1 text-xs font-semibold text-[#0c1c33]"
                                >
                                  {member.is_active ? 'Disable' : 'Enable'}
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete ${member.full_name}`}
                                  onClick={async () => {
                                    try {
                                      await apiFetch(`/admin/staff/${encodeURIComponent(member.id)}`, {
                                        method: 'DELETE',
                                      });
                                      await Promise.all([loadAdminPanel(), loadStaffOptions()]);
                                      onNotify('Staff account deleted.');
                                    } catch (err) {
                                      onNotify(err instanceof Error ? err.message : 'Delete failed.', 'error');
                                    }
                                  }}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#b9382c]/30 text-[#b9382c]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="overflow-x-auto rounded-lg border border-[#e2e5ea] bg-white">
                  <div className="border-b border-[#e2e5ea] px-5 py-4">
                    <h2 className="font-display text-lg font-semibold text-[#0c1c33]">
                      Recent Audit Activity
                    </h2>
                  </div>
                  <table className="w-full min-w-[460px] text-left text-sm">
                    <thead className="border-b border-[#e2e5ea] bg-[#f8f9fb] text-xs font-semibold text-[#475569]">
                      <tr>
                        <th className="px-4 py-3">Time</th>
                        <th className="px-4 py-3">Action</th>
                        <th className="px-4 py-3">Entity</th>
                        <th className="px-4 py-3">Actor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f3f6]">
                      {auditLogs.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-sm text-[#64748b]">
                            No audit events recorded yet.
                          </td>
                        </tr>
                      ) : (
                        auditLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="font-mono-nums px-4 py-2.5 text-xs text-[#64748b]">
                              {String(log.created_at).slice(0, 16).replace('T', ' ')}
                            </td>
                            <td className="px-4 py-2.5 text-xs font-medium text-[#0c1c33]">
                              {log.action}
                            </td>
                            <td className="px-4 py-2.5 text-xs text-[#475569]">{log.entity_type}</td>
                            <td className="px-4 py-2.5 text-xs text-[#64748b]">
                              {log.actor_email || 'Public / System'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ENQUIRY DETAIL MODAL */}
      {selectedEnquiry && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enquiry details"
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedEnquiry(null);
          }}
        >
          <div className="animate-fade-in max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#e2e5ea] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e2e5ea] pb-4">
              <h2 className="font-display text-2xl font-semibold text-[#0c1c33]">
                Enquiry Details
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setSelectedEnquiry(null)}
                className="rounded p-1 text-[#64748b] hover:text-[#0c1c33]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-[#64748b]">Client Name</p>
                <p className="font-semibold text-[#0c1c33]">{selectedEnquiry.name}</p>
              </div>
              <div>
                <p className="text-xs text-[#64748b]">Phone Number</p>
                <a
                  href={`tel:${selectedEnquiry.phone.replace(/[^0-9+\-\s()]/g, '')}`}
                  className="tabular-nums font-semibold text-[#0c1c33] underline"
                >
                  {selectedEnquiry.phone}
                </a>
              </div>
              <div>
                <p className="text-xs text-[#64748b]">Email</p>
                <p className="text-[#1e293b]">{selectedEnquiry.email || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-xs text-[#64748b]">Project Type</p>
                <p className="font-semibold text-[#b3882f]">{selectedEnquiry.project_type}</p>
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#64748b]">Status</label>
                <select
                  value={modalStatus}
                  onChange={(e) => setModalStatus(e.target.value as EnquiryStatus)}
                  className="min-h-[40px] w-full rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                >
                  {ENQUIRY_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#64748b]">Assigned To</label>
                <select
                  value={modalAssignee}
                  onChange={(e) => setModalAssignee(e.target.value)}
                  className="min-h-[40px] w-full rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                >
                  <option value="">Unassigned</option>
                  {staffOptions.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.full_name} ({st.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#64748b]">Follow-up Date</label>
                <input
                  type="date"
                  value={modalFollowUp}
                  onChange={(e) => setModalFollowUp(e.target.value)}
                  className="min-h-[40px] w-full rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#64748b]">WhatsApp Status</label>
                <select
                  value={modalWaStatus}
                  onChange={(e) => setModalWaStatus(e.target.value as WaStatus)}
                  className="min-h-[40px] w-full rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 text-sm"
                >
                  <option value="pending">Pending</option>
                  <option value="sent">Sent</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
            </div>

            <div className="mt-5 rounded-md border border-[#e2e5ea] bg-[#f8f9fb] p-4 text-sm">
              <p className="mb-1 text-xs font-semibold text-[#64748b]">Client Message</p>
              <p className="text-[#1e293b]">{selectedEnquiry.message}</p>
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-xs font-semibold text-[#64748b]">
                Staff Follow-up Notes
              </label>
              <textarea
                rows={3}
                value={modalNotes}
                onChange={(e) => setModalNotes(e.target.value)}
                placeholder="Call notes, site visit date, or requirement summary..."
                className="w-full rounded-md border border-[#d8dde4] bg-[#f8f9fb] px-3 py-2.5 text-sm"
              />
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleSaveEnquiry}
                className="rounded-md bg-[#0c1c33] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1b365d]"
              >
                Save Changes
              </button>
              <a
                href={safeHref(
                  selectedEnquiry.clientWhatsAppUrl ||
                    `https://wa.me/91${selectedEnquiry.phone.replace(/\D/g, '')}`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-md bg-[#1f7a4c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#16653e]"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </a>
              {user.role === 'admin' && (
                <button
                  type="button"
                  onClick={handleDeleteEnquiry}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-[#b9382c]/30 px-4 py-2.5 text-sm font-semibold text-[#b9382c] hover:bg-[#fef2f2]"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
