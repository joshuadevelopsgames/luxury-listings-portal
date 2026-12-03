import React, { useState, useEffect } from 'react';
import { openEmailInGmail } from '../../utils/gmailCompose';
import { 
  Users, 
  Mail, 
  Phone, 
  Search, 
  User,
  Calendar,
  Package,
  Edit3,
  MessageSquare,
  UserPlus,
  X,
  CheckCircle,
  AlertCircle,
  TrendingUp,
  Trash2,
  Pencil,
  LayoutGrid,
  List,
  Plus,
  Instagram,
  Facebook,
  Linkedin,
  Youtube,
  Upload,
  Camera,
  Loader2,
  Archive,
  Pause,
  Play
} from 'lucide-react';
import { uploadFile } from '../../services/storageService';
import { supabaseService } from '../../services/supabaseService';
import { LocationSelect } from '../crm/LocationSelect';
import { format } from 'date-fns';
import ClientContractsSection from './ClientContractsSection';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import PlatformIcons from '../PlatformIcons';
import ClientLink from '../ui/ClientLink';
import ClientDetailModal from './ClientDetailModal';
import { useOpenClientCard } from '../../hooks/useOpenClientCard';
import { addContactToCRM, CLIENT_TYPE, CLIENT_TYPE_OPTIONS, getContactTypes, normalizeLocation } from '../../services/crmService';
import { findPotentialDuplicateGroups, findPotentialMatchesForContact } from '../../services/clientDuplicateService';
import { useConfirm } from '../../contexts/ConfirmContext';
import { getPostsRemaining, getEnabledPlatforms } from '../../utils/clientPostsUtils';

// Custom icons for platforms not in lucide-react
const TikTokIcon = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
  </svg>
);

const XIcon = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>
);

// Last list this tab showed, kept in memory only (never written to storage).
// Going back to the page renders it at once while a fresh copy loads, instead
// of a spinner. Tied to the signed-in email so another account never sees it.
let lastSnapshot = null; // { owner, clients, employees }

// Only social media managers (plus Michelle and Matthew) can be assigned.
const filterAssignableManagers = (employeesData) => (employeesData || []).filter(emp => {
  const name = (emp.displayName || emp.firstName || '').toLowerCase();
  const isSMM = emp.role === 'social_media_manager' || emp.roles?.includes('social_media_manager');
  const isAllowedUser = name.includes('michelle') || name.includes('matthew');
  return isSMM || isAllowedUser;
});

// Placeholder frames shown on first load, laid out like the real page
// (stat cards, filter bar, then list rows or cards) so nothing jumps when
// the data arrives. Uses the shared .skeleton-shimmer, which respects
// reduced-motion settings.
const Bar = ({ className = '' }) => <div className={`skeleton-shimmer rounded-md ${className}`} />;

const ClientProfilesSkeleton = ({ viewMode }) => (
  <div className="space-y-6" role="status" aria-busy="true" aria-live="polite">
    <span className="sr-only">Loading client profiles…</span>

    {/* Stat cards */}
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4" aria-hidden="true">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="rounded-xl bg-surface border border-hairline p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1 min-w-0 space-y-2.5">
              <Bar className="h-3 w-full max-w-[4rem]" />
              <Bar className="h-7 w-full max-w-[2.5rem]" />
            </div>
            <div className="h-10 w-10 rounded-full skeleton-shimmer flex-shrink-0" />
          </div>
        </div>
      ))}
    </div>

    {/* Filter bar */}
    <div className="rounded-xl bg-surface border border-hairline p-4" aria-hidden="true">
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
        <Bar className="h-10 w-full sm:flex-1 rounded-xl" />
        <div className="flex flex-wrap gap-2">
          <Bar className="h-10 w-32 rounded-xl" />
          <Bar className="h-10 w-28 rounded-xl" />
          <Bar className="h-10 w-28 rounded-xl" />
          <Bar className="h-10 w-20 rounded-xl" />
        </div>
      </div>
    </div>

    {viewMode === 'list' ? (
      <div className="rounded-xl bg-surface border border-hairline overflow-hidden" aria-hidden="true">
        <div className="hidden sm:grid grid-cols-12 gap-4 px-4 py-3 bg-black/[0.02] dark:bg-white/[0.02] border-b border-black/5 dark:border-white/5 text-[11px] font-semibold text-ink-muted uppercase tracking-wide">
          <div className="col-span-4">Client</div>
          <div className="col-span-2">Package</div>
          <div className="col-span-2">Manager</div>
          <div className="col-span-2">Posts</div>
          <div className="col-span-2">Socials</div>
        </div>
        <div className="divide-y divide-black/5 dark:divide-white/5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 px-4 py-3 items-center">
              <div className="col-span-4 flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full skeleton-shimmer flex-shrink-0" />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <Bar className={`h-3 ${i % 3 === 0 ? 'w-3/4' : i % 3 === 1 ? 'w-1/2' : 'w-5/6'}`} />
                  <Bar className="h-2.5 w-2/3" />
                </div>
              </div>
              <div className="col-span-2 hidden sm:block"><Bar className="h-4 w-full max-w-[4rem]" /></div>
              <div className="col-span-2 hidden sm:block"><Bar className="h-3 w-full max-w-[5rem]" /></div>
              <div className="col-span-2 hidden sm:block"><Bar className="h-3 w-full max-w-[5rem]" /></div>
              <div className="col-span-2 hidden sm:flex gap-1.5">
                <Bar className="h-4 w-4 rounded" />
                <Bar className="h-4 w-4 rounded" />
                <Bar className="h-4 w-4 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-xl bg-surface border border-hairline p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full skeleton-shimmer flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <Bar className="h-3.5 w-3/4" />
                <Bar className="h-2.5 w-1/2" />
              </div>
            </div>
            <div className="space-y-2">
              <Bar className="h-3 w-full" />
              <Bar className="h-3 w-2/3" />
            </div>
            <div className="flex gap-1.5">
              <Bar className="h-4 w-4 rounded" />
              <Bar className="h-4 w-4 rounded" />
              <Bar className="h-4 w-4 rounded" />
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

const ClientProfilesList = ({ internalOnly = false, modalOnly = false }) => {
  const { currentUser } = useAuth();
  const { confirm } = useConfirm();
  const snapshotOwner = currentUser?.email || null;
  const initialSnapshot = lastSnapshot && lastSnapshot.owner === snapshotOwner ? lastSnapshot : null;
  const [clients, setClients] = useState(() => initialSnapshot?.clients || []);
  const [employees, setEmployees] = useState(() => initialSnapshot?.employees || []);
  // Spinner only when there is nothing to show yet; refetches update in place.
  const [loading, setLoading] = useState(() => !initialSnapshot);
  const [searchTerm, setSearchTerm] = useState('');
  const { clientForModal, openClientCard, closeClientCard } = useOpenClientCard();
  const [managerFilter, setManagerFilter] = useState('all');
  const [packageFilter, setPackageFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [showManagerAssignModal, setShowManagerAssignModal] = useState(false);
  // Default to card view on mobile, list on desktop
  const [viewMode, setViewMode] = useState(() => 
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'card' : 'list'
  );
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({
    firstName: '',
    lastName: '',
    clientEmail: '',
    clientTypes: [],
    location: '',
    primaryContact: { name: '', email: '', phone: '', role: '' },
    phone: '',
    notes: '',
    packageType: 'Standard',
    packageSize: 12,
    postsRemaining: 10,
    paymentStatus: 'Pending',
    platforms: { instagram: false, facebook: false, linkedin: false, youtube: false, tiktok: false, x: false },
    isInternal: false
  });
  const [adding, setAdding] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = React.useRef(null);
  const [showDuplicatesModal, setShowDuplicatesModal] = useState(false);
  const [duplicateGroups, setDuplicateGroups] = useState([]);
  const [mergeChoice, setMergeChoice] = useState(null);
  const [merging, setMerging] = useState(false);
  const [possibleExistingMatches, setPossibleExistingMatches] = useState([]);

  // Permissions
  const canManageClients = true;
  const canAssignManagers = true;
  const canEditPackages = true;

  // Load data once on mount (no real-time listener for performance)
  useEffect(() => {
    loadData();
  }, []);

  // Listen for add client modal trigger from parent
  useEffect(() => {
    const handleOpenAddModal = (e) => {
      setShowAddModal(true);
      if (e.detail?.isInternal) {
        setAddForm(prev => ({ ...prev, isInternal: true }));
      }
    };
    window.addEventListener('openAddClientModal', handleOpenAddModal);
    return () => window.removeEventListener('openAddClientModal', handleOpenAddModal);
  }, []);

  // Remember what is on screen so the next visit can render it immediately.
  // An empty list is never remembered, so a bad load can't stick across visits.
  useEffect(() => {
    if (!loading && clients.length > 0) lastSnapshot = { owner: snapshotOwner, clients, employees };
  }, [loading, clients, employees, snapshotOwner]);

  const mountedRef = React.useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // An empty answer almost always means the request went out before the
  // sign-in token was ready (or just after it expired), so it ran signed-out
  // and RLS returned no rows. Retry a few times, keeping the skeleton up,
  // before believing there really are no clients.
  const fetchClientsWithRetry = async () => {
    let list = (await supabaseService.getClients()) || [];
    for (const ms of [800, 1600, 3200]) {
      if (list.length > 0 || !mountedRef.current) break;
      await new Promise(resolve => setTimeout(resolve, ms));
      list = (await supabaseService.getClients()) || [];
    }
    return list;
  };

  const loadData = async () => {
    try {
      // Start both requests together, but show clients as soon as they arrive
      // instead of waiting on the profiles query too. Managers fill in after.
      const clientsPromise = fetchClientsWithRetry();
      const loadManagers = () => supabaseService.getApprovedUsers()
        .then(employeesData => {
          if (employeesData?.length) setEmployees(filterAssignableManagers(employeesData));
          return employeesData || [];
        })
        .catch(error => { console.error('Error loading managers:', error); return []; });
      const managersPromise = loadManagers();
      const list = (await clientsPromise) || [];
      setClients(list);
      setLoading(false);
      // If the team list came back empty from the same signed-out window,
      // fetch it again now that clients loaded, so managers don't all read
      // "Unassigned".
      if (list.length > 0) {
        managersPromise.then(first => { if (!first.length && mountedRef.current) loadManagers(); });
      }
      return list;
    } catch (error) {
      console.error('Error loading data:', error);
      return [];
    } finally {
      setLoading(false);
    }
  };

  const getAssignedManager = (client) => {
    // Check if client has assignedManager field
    if (client.assignedManager) {
      const manager = employees.find(emp => 
        emp.email === client.assignedManager || 
        emp.id === client.assignedManager ||
        emp.displayName === client.assignedManager
      );
      return manager;
    }
    return null;
  };

  const displayClients = React.useMemo(
    () => (internalOnly ? clients.filter(c => c.isInternal === true) : clients.filter(c => c.isInternal !== true)),
    [clients, internalOnly]
  );

  const isPaused = (c) => c.approvalStatus === 'Paused' || c.approvalStatus === 'Pending';
  const isCancelled = (c) => c.approvalStatus === 'Cancelled' || c.approvalStatus === 'Rejected';

  // Calculate stats from displayed list (cancelled = archived, not counted in total/active)
  const nonArchived = displayClients.filter(c => !isCancelled(c));
  const stats = {
    total: nonArchived.length,
    withManager: nonArchived.filter(c => getAssignedManager(c)).length,
    withoutManager: nonArchived.filter(c => !getAssignedManager(c)).length,
    active: displayClients.filter(c => c.approvalStatus === 'Approved').length,
    paused: displayClients.filter(c => isPaused(c)).length,
    archived: displayClients.filter(c => isCancelled(c)).length
  };

  const filteredClients = displayClients.filter(client => {
    const statusNorm = client.approvalStatus?.toLowerCase();
    const isArchived = statusNorm === 'cancelled' || statusNorm === 'rejected';
    if (statusFilter === 'all' && isArchived) return false;
    if (statusFilter === 'cancelled') return isArchived;
    if (statusFilter === 'approved' && statusNorm !== 'approved') return false;
    if (statusFilter === 'paused' && statusNorm !== 'paused' && statusNorm !== 'pending') return false;

    const matchesSearch = 
      client.clientName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.clientEmail?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.packageType?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesManager = managerFilter === 'all' || 
      (managerFilter === 'unassigned' && !getAssignedManager(client)) ||
      (managerFilter !== 'unassigned' && getAssignedManager(client)?.email === managerFilter);
    const matchesPackage = packageFilter === 'all' || 
      client.packageType?.toLowerCase() === packageFilter.toLowerCase();
    return matchesSearch && matchesManager && matchesPackage;
  }).sort((a, b) => (a.clientName || '').localeCompare(b.clientName || ''));

  const handleDeleteClient = async (clientId) => {
    try {
      setDeleting(true);
      await supabaseService.deleteClient(clientId);
      toast.success('Client removed successfully');
      setShowDeleteConfirm(null);
      if (clientForModal?.id === clientId) closeClientCard();
      await loadData();
    } catch (error) {
      console.error('Error deleting client:', error);
      toast.error('Failed to remove client');
    } finally {
      setDeleting(false);
    }
  };

  const handleTogglePause = async (client) => {
    const paused = isPaused(client);
    try {
      if (paused) {
        await supabaseService.resumeClient(client.id);
        toast.success(`${client.clientName || 'Client'} resumed`);
      } else {
        await supabaseService.pauseClient(client.id);
        toast.success(`${client.clientName || 'Client'} paused`);
      }
      await loadData();
    } catch (error) {
      console.error('Error toggling pause:', error);
      toast.error('Failed to update client');
    }
  };

  const doAddClient = async () => {
    const totalRemaining = addForm.postsRemaining ?? addForm.packageSize ?? 12;
    const enabled = getEnabledPlatforms({ platforms: addForm.platforms });
    let postsRemainingByPlatform = null;
    let postsUsedByPlatform = null;
    if (enabled.length > 0) {
      const perPlatform = Math.floor(totalRemaining / enabled.length);
      let remainder = totalRemaining - perPlatform * enabled.length;
      postsRemainingByPlatform = {};
      postsUsedByPlatform = {};
      enabled.forEach((key) => {
        const add = remainder > 0 ? 1 : 0;
        remainder -= add;
        postsRemainingByPlatform[key] = perPlatform + add;
        postsUsedByPlatform[key] = 0;
      });
    }
    const clientName = [addForm.firstName, addForm.lastName].filter(Boolean).join(' ').trim();
    const clientTypes = Array.isArray(addForm.clientTypes) && addForm.clientTypes.length ? addForm.clientTypes : [CLIENT_TYPE.NA];
    const loc = normalizeLocation(addForm.location || '') || null;
    const pc = addForm.primaryContact && (addForm.primaryContact.name || addForm.primaryContact.email || addForm.primaryContact.phone || addForm.primaryContact.role)
      ? { name: addForm.primaryContact.name || '', email: addForm.primaryContact.email || '', phone: addForm.primaryContact.phone || '', role: addForm.primaryContact.role || '' }
      : null;
    const newClient = {
      clientName: clientName,
      clientEmail: addForm.clientEmail.trim(),
      clientType: clientTypes[0],
      clientTypes,
      location: loc,
      primaryContact: pc,
      phone: addForm.phone.trim(),
      notes: addForm.notes.trim(),
      packageType: addForm.packageType,
      packageSize: addForm.packageSize,
      postsUsed: 0,
      postsRemaining: totalRemaining,
      ...(postsRemainingByPlatform && { postsRemainingByPlatform, postsUsedByPlatform }),
      paymentStatus: addForm.paymentStatus,
      platforms: addForm.platforms,
      isInternal: !!addForm.isInternal,
      approvalStatus: 'Approved',
      status: 'active',
      startDate: new Date().toISOString().split('T')[0],
      lastContact: new Date().toISOString().split('T')[0],
      postedOn: 'Luxury Listings'
    };
    await supabaseService.addClient(newClient);
    const crmResult = await addContactToCRM({
      clientName: newClient.clientName,
      clientEmail: newClient.clientEmail,
      type: newClient.clientType,
      types: newClient.clientTypes,
      location: newClient.location,
      primaryContact: newClient.primaryContact,
      phone: newClient.phone,
      notes: newClient.notes
    }, 'coldLeads');
    if (!crmResult?.success) {
      toast.success('Client added. Could not add to CRM: ' + (crmResult?.error || 'unknown error'));
    } else {
      toast.success('Client added successfully and added to CRM.');
    }
    setShowAddModal(false);
    setPossibleExistingMatches([]);
    setAddForm({
      firstName: '',
      lastName: '',
      clientEmail: '',
      clientTypes: [],
      location: '',
      primaryContact: { name: '', email: '', phone: '', role: '' },
      phone: '',
      notes: '',
      packageType: 'Standard',
      packageSize: 12,
      postsRemaining: 10,
      paymentStatus: 'Pending',
      platforms: { instagram: false, facebook: false, linkedin: false, youtube: false, tiktok: false, x: false },
      isInternal: false
    });
    await loadData();
  };

  const handleAddClient = async () => {
    const clientName = [addForm.firstName, addForm.lastName].filter(Boolean).join(' ').trim();
    if (!clientName) {
      toast.error('Please enter first name and/or last name');
      return;
    }
    if (!internalOnly && !addForm.clientEmail?.trim()) {
      toast.error('Please enter a client email');
      return;
    }

    const matches = findPotentialMatchesForContact(displayClients, {
      name: clientName,
      email: addForm.clientEmail
    });
    if (matches.length > 0) {
      setPossibleExistingMatches(matches);
      return;
    }

    try {
      setAdding(true);
      await doAddClient();
    } catch (error) {
      console.error('Error adding client:', error);
      toast.error('Failed to add client');
    } finally {
      setAdding(false);
    }
  };

  const handleAddAsNewAnyway = async () => {
    try {
      setAdding(true);
      await doAddClient();
    } catch (error) {
      console.error('Error adding client:', error);
      toast.error('Failed to add client');
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    if (modalOnly) return null;
    return <ClientProfilesSkeleton viewMode={viewMode} />;
  }

  return (
    <>
      {!modalOnly && (
    <div className="space-y-6">
      {/* Stats Cards */}
      {displayClients.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="rounded-xl bg-surface backdrop-blur-xl border border-hairline p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[12px] font-medium text-ink-muted">{internalOnly ? 'Total Accounts' : 'Total Clients'}</p>
                <p className="text-[28px] font-semibold text-ink mt-1">{stats.total}</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-brand/10 flex items-center justify-center">
                <Users className="w-5 h-5 text-brand" />
              </div>
            </div>
          </div>
          <div className="rounded-xl bg-surface backdrop-blur-xl border border-hairline p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[12px] font-medium text-ink-muted">With Manager</p>
                <p className="text-[28px] font-semibold text-positive mt-1">{stats.withManager}</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-positive/10 flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-positive" />
              </div>
            </div>
          </div>
          <div className="rounded-xl bg-surface backdrop-blur-xl border border-hairline p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[12px] font-medium text-ink-muted">Unassigned</p>
                <p className="text-[28px] font-semibold text-warning mt-1">{stats.withoutManager}</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-warning/10 flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-warning" />
              </div>
            </div>
          </div>
          <div className="rounded-xl bg-surface backdrop-blur-xl border border-hairline p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[12px] font-medium text-ink-muted">Active</p>
                <p className="text-[28px] font-semibold text-brand mt-1">{stats.active}</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-brand/10 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-brand" />
              </div>
            </div>
          </div>
          <div className="rounded-xl bg-surface backdrop-blur-xl border border-hairline p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[12px] font-medium text-ink-muted">Paused</p>
                <p className="text-[28px] font-semibold text-warning mt-1">{stats.paused}</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-warning/10 flex items-center justify-center">
                <Calendar className="w-5 h-5 text-warning" />
              </div>
            </div>
          </div>
          <div className="rounded-xl bg-surface backdrop-blur-xl border border-hairline p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[12px] font-medium text-ink-muted">Archived</p>
                <p className="text-[28px] font-semibold text-ink-muted mt-1">{stats.archived}</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-ink-muted/10 flex items-center justify-center">
                <Archive className="w-5 h-5 text-ink-muted" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filters and Search */}
      {displayClients.length > 0 && (
        <div className="rounded-xl bg-surface backdrop-blur-xl border border-hairline p-4">
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
            <div className="relative flex-1 w-full sm:w-auto min-w-[250px]">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-ink-muted w-4 h-4" />
              <input
                placeholder="Search clients by name, email, or package..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-10 pl-10 pr-4 text-[14px] rounded-xl bg-surface border border-hairline-strong text-ink placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </div>
            
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <select
                value={managerFilter}
                onChange={(e) => setManagerFilter(e.target.value)}
                className="h-10 px-3 text-[13px] rounded-xl bg-surface border border-hairline-strong text-ink focus:outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="all">All Managers</option>
                <option value="unassigned">Unassigned</option>
                {employees.map(emp => (
                  <option key={emp.email} value={emp.email}>
                    {emp.displayName || emp.email}
                  </option>
                ))}
              </select>
              
              <select
                value={packageFilter}
                onChange={(e) => setPackageFilter(e.target.value)}
                className="h-10 px-3 text-[13px] rounded-xl bg-surface border border-hairline-strong text-ink focus:outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="all">All Packages</option>
                {[...new Set(displayClients.map(c => c.packageType).filter(Boolean))].map(pkg => (
                  <option key={pkg} value={pkg}>{pkg}</option>
                ))}
              </select>
              
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 px-3 text-[13px] rounded-xl bg-surface border border-hairline-strong text-ink focus:outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="all">All Status</option>
                <option value="approved">Approved</option>
                <option value="paused">Paused</option>
                <option value="cancelled">Archived (Cancelled)</option>
              </select>

              {/* View Toggle */}
              <div className="flex items-center bg-surface-3 rounded-xl overflow-hidden">
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2.5 transition-colors ${viewMode === 'list' ? 'bg-brand text-white' : 'text-ink-muted hover:text-ink dark:hover:text-white'}`}
                  title="List view"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('card')}
                  className={`p-2.5 transition-colors ${viewMode === 'card' ? 'bg-brand text-white' : 'text-ink-muted hover:text-ink dark:hover:text-white'}`}
                  title="Card view"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>

              {canManageClients && !internalOnly && (
                <button
                  onClick={() => {
                    const groups = findPotentialDuplicateGroups(displayClients);
                    setDuplicateGroups(groups);
                    setMergeChoice(null);
                    setShowDuplicatesModal(true);
                  }}
                  className="h-10 px-3 rounded-xl bg-warning/10 text-warning dark:text-amber-400 text-[13px] font-medium hover:bg-warning/20 transition-colors"
                  title="Find clients that may be duplicates (same name/email)"
                >
                  Find duplicates
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Client List */}
      {filteredClients.length === 0 ? (
        <div className="rounded-xl bg-surface backdrop-blur-xl border border-hairline p-12 text-center">
          <Users className="w-12 h-12 text-ink-muted mx-auto mb-4" />
          <h3 className="text-[17px] font-semibold text-ink mb-2">
            {searchTerm || managerFilter !== 'all' || packageFilter !== 'all' || statusFilter !== 'all' 
              ? 'No clients match your filters' 
              : 'No clients in the system yet'}
          </h3>
          <p className="text-[14px] text-ink-muted mb-6">
            {searchTerm || managerFilter !== 'all' || packageFilter !== 'all' || statusFilter !== 'all' 
              ? 'Try adjusting your search or filters' 
              : (internalOnly ? 'Internal accounts will appear here once added.' : 'Clients will appear here once they are added.')}
          </p>
          {!searchTerm && managerFilter === 'all' && packageFilter === 'all' && statusFilter === 'all' && (
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              {!internalOnly && (
                <button
                  onClick={() => {
                    const event = new CustomEvent('switchTab', { detail: 'internal' });
                    window.dispatchEvent(event);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-surface-3 text-ink text-[14px] font-medium hover:bg-hairline-strong transition-colors"
                >
                  View Internal Accounts
                </button>
              )}
              <button
                onClick={async () => {
                  try {
                    const testClient = {
                      clientName: 'Test Client',
                      clientEmail: `test-${Date.now()}@example.com`,
                      packageType: 'Standard',
                      packageSize: 12,
                      postsUsed: 0,
                      postsRemaining: 10,
                      postedOn: 'Luxury Listings',
                      paymentStatus: 'Paid',
                      approvalStatus: 'Approved',
                      notes: 'Test client created for demonstration',
                      startDate: new Date().toISOString().split('T')[0],
                      lastContact: new Date().toISOString().split('T')[0],
                      customPrice: 0,
                      overduePosts: 0
                    };
                    await supabaseService.addClient(testClient);
                    toast.success('Test client created!');
                    await loadData();
                  } catch (error) {
                    console.error('Error creating test client:', error);
                    toast.error('Failed to create test client: ' + error.message);
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-surface-3 text-ink text-[14px] font-medium hover:bg-hairline-strong transition-colors"
              >
                Create Test Client
              </button>
            </div>
          )}
        </div>
      ) : viewMode === 'list' ? (
        /* List View */
        <div className="rounded-xl bg-surface backdrop-blur-xl border border-hairline overflow-hidden">
          {/* List Header */}
          <div className="hidden sm:grid grid-cols-12 gap-4 px-4 py-3 bg-black/[0.02] dark:bg-white/[0.02] border-b border-black/5 dark:border-white/5 text-[11px] font-semibold text-ink-muted uppercase tracking-wide">
            <div className="col-span-4">Client</div>
            <div className="col-span-2">Package</div>
            <div className="col-span-2">Manager</div>
            <div className="col-span-2">Posts</div>
            <div className="col-span-2">Socials</div>
          </div>
          {/* List Items */}
          <div className="divide-y divide-black/5 dark:divide-white/5">
            {filteredClients.map((client) => {
              const manager = getAssignedManager(client);
              const greyOut = isPaused(client) || isCancelled(client);
              return (
                <div 
                  key={client.id} 
                  className={`grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 px-4 py-3 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] cursor-pointer group items-center ${greyOut ? 'opacity-60 bg-black/[0.02] dark:bg-white/[0.02]' : ''}`}
                  onClick={() => openClientCard(client)}
                >
                  {/* Client Info */}
                  <div className="col-span-4 flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0">
                      {client.profilePhoto ? (
                        <img src={client.profilePhoto} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-brand to-brand flex items-center justify-center">
                          <span className="text-white font-medium text-sm">
                            {client.clientName ? client.clientName.charAt(0).toUpperCase() : 'C'}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-[13px] font-medium truncate">
                          <ClientLink client={client} showId />
                        </h3>
                        {client.healthStatus && client.healthStatus !== 'monitor' && (
                          <span
                            title={`Health: ${client.healthStatus}${client.healthScore != null ? ` (${client.healthScore})` : ''}`}
                            className={`flex-shrink-0 w-2 h-2 rounded-full ${
                              client.healthStatus === 'healthy' ? 'bg-positive' :
                              client.healthStatus === 'at_risk' ? 'bg-danger' :
                              'bg-warning'
                            }`}
                          />
                        )}
                      </div>
                      <p className="text-[11px] text-ink-muted truncate">{client.clientEmail || 'No email'}</p>
                    </div>
                  </div>

                  {/* Package */}
                  <div className="col-span-2 flex items-center">
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-brand/10 text-brand font-medium">
                      {client.packageType || 'Standard'}
                    </span>
                  </div>

                  {/* Manager */}
                  <div className="col-span-2 flex items-center">
                    {manager ? (
                      <span className="text-[12px] text-positive font-medium truncate">
                        {manager.displayName || manager.email}
                      </span>
                    ) : (
                      <span className="text-[12px] text-warning">Unassigned</span>
                    )}
                  </div>

                  {/* Posts */}
                  <div className="col-span-2 flex items-center">
                    <span className="text-[12px] text-ink-muted">
                      {`${getPostsRemaining(client)} remaining`}
                    </span>
                  </div>

                  {/* Social Accounts */}
                  <div className="col-span-2 flex items-center gap-1.5">
                    {client.platforms?.instagram && <Instagram className="w-4 h-4 text-[#E4405F]" />}
                    {client.platforms?.facebook && <Facebook className="w-4 h-4 text-[#1877F2]" />}
                    {client.platforms?.linkedin && <Linkedin className="w-4 h-4 text-[#0A66C2]" />}
                    {client.platforms?.youtube && <Youtube className="w-4 h-4 text-[#FF0000]" />}
                    {client.platforms?.tiktok && <TikTokIcon className="w-4 h-4 text-[#000000] dark:text-white" />}
                    {client.platforms?.x && <XIcon className="w-4 h-4 text-[#000000] dark:text-white" />}
                    {!client.platforms || !Object.values(client.platforms).some(v => v) ? (
                      <span className="text-[11px] text-ink-muted">—</span>
                    ) : null}
                    {canManageClients && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTogglePause(client);
                        }}
                        className="p-1.5 rounded-lg hover:bg-[#ff9f0a]/10 transition-colors"
                        title={isPaused(client) ? 'Resume client' : 'Pause client'}
                      >
                        {isPaused(client) ? <Play className="w-3.5 h-3.5 text-positive" /> : <Pause className="w-3.5 h-3.5 text-[#ff9f0a]" />}
                      </button>
                    )}
                    {canManageClients && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowDeleteConfirm(client);
                        }}
                        className="p-1.5 rounded-lg hover:bg-danger/10 transition-colors"
                        title="Remove client"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-danger" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Card View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredClients.map((client) => {
            const manager = getAssignedManager(client);
            const greyOut = isPaused(client) || isCancelled(client);
            return (
              <div 
                key={client.id} 
                className={`relative rounded-xl bg-surface backdrop-blur-xl border border-hairline p-5 hover:shadow-md transition-all cursor-pointer group ${greyOut ? 'opacity-60' : ''}`}
                onClick={() => openClientCard(client)}
              >
                {/* Edit/Delete buttons at top right */}
                <div className="absolute top-3 right-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                  {(canManageClients || canEditPackages) && (
                    <button
                      onClick={(e) => { e.stopPropagation(); openClientCard(client); }}
                      className="p-2 rounded-lg bg-surface shadow-sm border border-hairline hover:bg-surface-3 transition-colors"
                      title="Edit client"
                    >
                      <Pencil className="w-3.5 h-3.5 text-brand" />
                    </button>
                  )}
                  {canManageClients && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePause(client);
                      }}
                      className="p-2 rounded-lg bg-surface shadow-sm border border-hairline hover:bg-[#ff9f0a]/10 transition-colors"
                      title={isPaused(client) ? 'Resume client' : 'Pause client'}
                    >
                      {isPaused(client) ? <Play className="w-3.5 h-3.5 text-positive" /> : <Pause className="w-3.5 h-3.5 text-[#ff9f0a]" />}
                    </button>
                  )}
                  {canManageClients && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowDeleteConfirm(client);
                      }}
                      className="p-2 rounded-lg bg-surface shadow-sm border border-hairline hover:bg-danger/10 transition-colors"
                      title="Remove client"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-danger" />
                    </button>
                  )}
                </div>

                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-12 h-12 rounded-full overflow-hidden flex-shrink-0">
                      {client.profilePhoto ? (
                        <img src={client.profilePhoto} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-brand to-brand flex items-center justify-center">
                          <span className="text-white font-semibold text-lg">
                            {client.clientName ? client.clientName.charAt(0).toUpperCase() : 'C'}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-[14px] font-medium truncate">
                          <ClientLink client={client} showId />
                        </h3>
                        {client.healthStatus && client.healthStatus !== 'monitor' && (
                          <span
                            title={`Health: ${client.healthStatus}${client.healthScore != null ? ` (${client.healthScore})` : ''}`}
                            className={`flex-shrink-0 w-2 h-2 rounded-full ${
                              client.healthStatus === 'healthy' ? 'bg-positive' :
                              client.healthStatus === 'at_risk' ? 'bg-danger' :
                              'bg-warning'
                            }`}
                          />
                        )}
                      </div>
                      {client.brokerage && (
                        <p className="text-[11px] text-ink-muted truncate">{client.brokerage}</p>
                      )}
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-brand/10 text-brand font-medium">
                          {client.packageType || 'Standard'}
                        </span>
                        {client.healthStatus === 'at_risk' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-danger/10 text-danger font-medium">At Risk</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 mb-4">
                  {/* Platform icons */}
                  {client.platforms && Object.values(client.platforms).some(Boolean) && (
                    <div className="mb-1">
                      <PlatformIcons platforms={client.platforms} compact size={16} />
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-[12px] text-ink-muted">
                    <div className="h-5 w-5 rounded-full bg-surface-3 flex items-center justify-center flex-shrink-0">
                      <Mail className="w-3 h-3" />
                    </div>
                    <span className="truncate">{client.clientEmail || 'No email'}</span>
                  </div>

                  {client.phone && (
                    <div className="flex items-center gap-2 text-[12px] text-ink-muted">
                      <div className="h-5 w-5 rounded-full bg-surface-3 flex items-center justify-center flex-shrink-0">
                        <Phone className="w-3 h-3" />
                      </div>
                      <span>{client.phone}</span>
                    </div>
                  )}

                  {manager ? (
                    <div className="flex items-center gap-2 text-[12px]">
                      <div className="h-5 w-5 rounded-full bg-positive/10 flex items-center justify-center flex-shrink-0">
                        <User className="w-3 h-3 text-positive" />
                      </div>
                      <span className="text-ink-muted">
                        Manager: <span className="font-medium text-positive">{manager.displayName || manager.email}</span>
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-[12px] text-warning">
                      <div className="h-5 w-5 rounded-full bg-warning/10 flex items-center justify-center flex-shrink-0">
                        <AlertCircle className="w-3 h-3" />
                      </div>
                      <span>No manager assigned</span>
                    </div>
                  )}

                  {client.startDate && (
                    <div className="flex items-center gap-2 text-[12px] text-ink-muted">
                      <div className="h-5 w-5 rounded-full bg-surface-3 flex items-center justify-center flex-shrink-0">
                        <Calendar className="w-3 h-3" />
                      </div>
                      <span>Since {format(new Date(client.startDate), 'MMM yyyy')}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-[12px] text-ink-muted">
                    <div className="h-5 w-5 rounded-full bg-surface-3 flex items-center justify-center flex-shrink-0">
                      <Package className="w-3 h-3" />
                    </div>
                    <span>{getPostsRemaining(client)} posts remaining</span>
                  </div>
                </div>

                <div className="flex gap-2 pt-4 border-t border-hairline">
                  {canAssignManagers && (
                    <button
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-surface-3 text-ink text-[12px] font-medium hover:bg-hairline-strong transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedClient(client);
                        setShowManagerAssignModal(true);
                      }}
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      {manager ? 'Reassign' : 'Assign'}
                    </button>
                  )}
                  <button
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-surface-3 text-ink text-[12px] font-medium hover:bg-hairline-strong transition-colors"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEmailInGmail(client.clientEmail);
                    }}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Contact
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Unified client card modal */}
      {clientForModal && (
        <ClientDetailModal
          client={clientForModal}
          onClose={closeClientCard}
          onClientUpdate={(updated) => {
            setClients(prev => prev.map(c => c.id === updated.id ? updated : c));
          }}
          employees={employees}
          showManagerAssignment={true}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-surface rounded-xl max-w-sm w-full border border-hairline-strong shadow-lg">
            <div className="p-6 text-center">
              <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-danger/10 flex items-center justify-center">
                <Trash2 className="w-7 h-7 text-danger" />
              </div>
              <h2 className="text-[17px] font-semibold text-ink mb-2">Remove Client?</h2>
              <p className="text-[14px] text-ink-muted mb-6">
                Are you sure you want to remove <span className="font-medium text-ink">{showDeleteConfirm.clientName || 'this client'}</span>? The client will be removed from all views.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowDeleteConfirm(null)}
                  disabled={deleting}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-surface-3 text-ink text-[14px] font-medium hover:bg-hairline-strong transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDeleteClient(showDeleteConfirm.id)}
                  disabled={deleting}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-danger text-white text-[14px] font-medium hover:bg-[#e53529] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {deleting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Removing...
                    </>
                  ) : (
                    'Remove'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  )}
      {/* Potential duplicates modal */}
      {showDuplicatesModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-surface rounded-xl max-w-lg w-full max-h-[85vh] overflow-hidden border border-hairline-strong shadow-lg flex flex-col">
            <div className="px-6 py-4 border-b border-hairline flex items-center justify-between">
              <h2 className="text-[17px] font-semibold text-ink">Potential duplicates</h2>
              <button onClick={() => { setShowDuplicatesModal(false); setDuplicateGroups([]); setMergeChoice(null); }} className="p-2 rounded-lg hover:bg-surface-3">
                <X className="w-5 h-5 text-ink-muted" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              {duplicateGroups.length === 0 ? (
                <p className="text-[14px] text-ink-muted">No potential duplicates found. Names and emails are compared to detect possible duplicates.</p>
              ) : (
                <p className="text-[13px] text-ink-muted mb-4">These groups look like the same person (matching name and/or email). Pick which record to keep, then merge the others into it.</p>
              )}
              {duplicateGroups.map((group, groupIndex) => {
                const keepId = mergeChoice?.groupIndex === groupIndex ? mergeChoice.keepId : null;
                return (
                  <div key={groupIndex} className="mb-6 last:mb-0 p-4 rounded-xl bg-surface-3 border border-hairline">
                    <div className="text-[12px] font-semibold text-ink-muted uppercase tracking-wide mb-2">Group {groupIndex + 1}</div>
                    <ul className="space-y-2 mb-3">
                      {group.map((c) => (
                        <li key={c.id} className="flex items-center justify-between gap-2 text-[14px]">
                          <span className="text-ink font-medium">{c.clientName || c.contactName || '—'}</span>
                          <span className="text-ink-muted truncate">{c.clientEmail || c.email || 'No email'}</span>
                          {canManageClients && (
                            <button
                              onClick={() => setMergeChoice({ groupIndex, keepId: c.id })}
                              className={`flex-shrink-0 px-2 py-1 rounded-lg text-[12px] font-medium ${keepId === c.id ? 'bg-positive text-white' : 'bg-black/10 dark:bg-white/10 text-ink-muted hover:bg-black/15 dark:hover:bg-white/15'}`}
                            >
                              {keepId === c.id ? 'Keep' : 'Keep this one'}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                    {canManageClients && (
                      <button
                        disabled={!keepId || merging}
                        onClick={async () => {
                          if (!keepId) return;
                          const keepClient = group.find((c) => c.id === keepId);
                          const others = group.filter((c) => c.id !== keepId);
                          const names = others.map((c) => c.clientName || c.contactName || '—').join(', ');
                          const confirmed = await confirm({
                            title: 'Confirm merge',
                            message: `Merge ${others.length} duplicate(s) (${names}) into "${keepClient?.clientName || keepClient?.contactName || 'this client'}"? Their data will be combined and the duplicate records removed.`,
                            confirmText: 'Merge',
                            variant: 'default'
                          });
                          if (!confirmed) return;
                          setMerging(true);
                          try {
                            for (const other of others) {
                              const result = await supabaseService.mergeClientInto(keepId, other.id);
                              if (!result.success) {
                                toast.error(`Merge failed: ${result.error}`);
                                break;
                              }
                            }
                            toast.success('Duplicates merged.');
                            const nextClients = await loadData();
                            const display = internalOnly ? nextClients.filter(c => c.isInternal === true) : nextClients.filter(c => c.isInternal !== true);
                            const groups = findPotentialDuplicateGroups(display);
                            setDuplicateGroups(groups);
                            setMergeChoice(null);
                            if (groups.length === 0) setShowDuplicatesModal(false);
                          } catch (e) {
                            toast.error(e.message || 'Merge failed');
                          } finally {
                            setMerging(false);
                          }
                        }}
                        className="w-full py-2 rounded-xl bg-brand text-white text-[13px] font-medium hover:bg-brand-hover disabled:opacity-50 disabled:pointer-events-none"
                      >
                        {merging ? 'Merging…' : `Merge ${group.length - 1} into kept record`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Possible existing client – prompt to open or add anyway */}
      {possibleExistingMatches.length > 0 && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-surface rounded-xl max-w-md w-full p-6 border border-hairline-strong shadow-lg">
            <h3 className="text-[17px] font-semibold text-ink mb-1">Possible existing client</h3>
            <p className="text-[13px] text-ink-muted mb-4">
              A client with the same or similar name/email may already exist. Open existing or add as new?
            </p>
            <ul className="space-y-2 mb-4 max-h-40 overflow-y-auto">
              {possibleExistingMatches.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surface-3">
                  <span className="text-[14px] font-medium text-ink truncate">
                    {c.clientName || c.contactName || '—'}
                  </span>
                  <span className="text-[12px] text-ink-muted truncate">{c.clientEmail || c.email || ''}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddModal(false);
                      setPossibleExistingMatches([]);
                      openClientCard(c);
                    }}
                    className="flex-shrink-0 px-3 py-1.5 rounded-lg bg-brand text-white text-[12px] font-medium hover:bg-brand-hover"
                  >
                    Open
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleAddAsNewAnyway}
                disabled={adding}
                className="flex-1 py-2.5 rounded-xl bg-black/10 dark:bg-white/10 text-ink text-[13px] font-medium hover:bg-black/15 dark:hover:bg-white/15 disabled:opacity-50"
              >
                {adding ? 'Adding…' : 'Add as new anyway'}
              </button>
              <button
                type="button"
                onClick={() => setPossibleExistingMatches([])}
                className="flex-1 py-2.5 rounded-xl border border-hairline-strong text-ink-muted text-[13px] font-medium hover:bg-surface-3"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Client Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-surface rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto border border-hairline-strong shadow-lg">
            <div className="sticky top-0 bg-surface px-6 py-4 border-b border-hairline flex items-center justify-between z-10">
              <h2 className="text-[17px] font-semibold text-ink">{internalOnly ? 'Add Internal Account' : 'Add New Client'}</h2>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setAddForm({
                    firstName: '',
                    lastName: '',
                    clientEmail: '',
                    clientTypes: [],
                    location: '',
                    primaryContact: { name: '', email: '', phone: '', role: '' },
                    phone: '',
                    notes: '',
                    packageType: 'Standard',
                    packageSize: 12,
                    postsRemaining: 10,
                    paymentStatus: 'Pending',
                    platforms: { instagram: false, facebook: false, linkedin: false, youtube: false, tiktok: false, x: false },
                    isInternal: false
                  });
                }}
                className="p-2 rounded-lg hover:bg-surface-3 transition-colors"
              >
                <X className="w-5 h-5 text-ink-muted" />
              </button>
            </div>
            <div className="p-6">
              {!internalOnly && (
                <p className="text-[13px] text-ink-muted mb-4">
                  This will add the client to your CRM and record today&apos;s date.
                </p>
              )}
              <div className="space-y-4">
                {/* Type(s) multi-select */}
                <div>
                  <label className="block text-[13px] font-medium text-ink mb-2">
                    Type(s) *
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {CLIENT_TYPE_OPTIONS.map(({ value, label }) => (
                      <label key={value} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={(addForm.clientTypes || []).includes(value)}
                          onChange={(e) => {
                            const prev = addForm.clientTypes || [];
                            setAddForm(prev2 => ({
                              ...prev2,
                              clientTypes: e.target.checked ? [...prev, value] : prev.filter(t => t !== value)
                            }));
                          }}
                          className="w-4 h-4 rounded border-black/20 text-brand focus:ring-brand"
                        />
                        <span className="text-[13px] text-ink">{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
                {/* First name / Last name */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[13px] font-medium text-ink mb-2">
                      First name *
                    </label>
                    <input
                      value={addForm.firstName}
                      onChange={(e) => setAddForm({...addForm, firstName: e.target.value})}
                      placeholder="First name"
                      className="w-full h-11 px-4 text-[14px] rounded-xl bg-surface border border-hairline-strong text-ink placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-ink mb-2">
                      Last name *
                    </label>
                    <input
                      value={addForm.lastName}
                      onChange={(e) => setAddForm({...addForm, lastName: e.target.value})}
                      placeholder="Last name"
                      className="w-full h-11 px-4 text-[14px] rounded-xl bg-surface border border-hairline-strong text-ink placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
                    />
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label className="block text-[13px] font-medium text-ink mb-2">
                    Email *
                  </label>
                  <input
                    type="email"
                    value={addForm.clientEmail}
                    onChange={(e) => setAddForm({...addForm, clientEmail: e.target.value})}
                    placeholder="client@example.com"
                    className="w-full h-11 px-4 text-[14px] rounded-xl bg-surface border border-hairline-strong text-ink placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>

                {/* Location */}
                <div>
                  <label className="block text-[13px] font-medium text-ink mb-2">
                    Location
                  </label>
                  <LocationSelect
                    value={addForm.location || ''}
                    onChange={(loc) => setAddForm({ ...addForm, location: loc || '' })}
                    placeholder="Search or select location"
                    className="w-full h-11 px-4 text-[14px] rounded-xl bg-surface border border-hairline-strong text-ink placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
                    allowLegacy={false}
                  />
                </div>

                {/* Primary contact (optional) */}
                <div className="border-t border-hairline pt-4">
                  <h4 className="text-[13px] font-semibold text-ink mb-3">Primary contact (optional)</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-ink-muted mb-1">Name</label>
                      <input type="text" value={addForm.primaryContact?.name || ''} onChange={(e) => setAddForm(prev => ({ ...prev, primaryContact: { ...(prev.primaryContact || {}), name: e.target.value } }))} placeholder="Contact name" className="w-full h-10 px-3 text-[14px] rounded-xl bg-surface border border-hairline-strong" />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-ink-muted mb-1">Email</label>
                      <input type="email" value={addForm.primaryContact?.email || ''} onChange={(e) => setAddForm(prev => ({ ...prev, primaryContact: { ...(prev.primaryContact || {}), email: e.target.value } }))} placeholder="contact@example.com" className="w-full h-10 px-3 text-[14px] rounded-xl bg-surface border border-hairline-strong" />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-ink-muted mb-1">Phone</label>
                      <input type="tel" value={addForm.primaryContact?.phone || ''} onChange={(e) => setAddForm(prev => ({ ...prev, primaryContact: { ...(prev.primaryContact || {}), phone: e.target.value } }))} placeholder="+1 (555) 000-0000" className="w-full h-10 px-3 text-[14px] rounded-xl bg-surface border border-hairline-strong" />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-ink-muted mb-1">Role</label>
                      <input type="text" value={addForm.primaryContact?.role || ''} onChange={(e) => setAddForm(prev => ({ ...prev, primaryContact: { ...(prev.primaryContact || {}), role: e.target.value } }))} placeholder="e.g. Marketing Manager" className="w-full h-10 px-3 text-[14px] rounded-xl bg-surface border border-hairline-strong" />
                    </div>
                  </div>
                </div>

                {/* Phone */}
                <div>
                  <label className="block text-[13px] font-medium text-ink mb-2">
                    Phone
                  </label>
                  <input
                    value={addForm.phone}
                    onChange={(e) => setAddForm({...addForm, phone: e.target.value})}
                    placeholder="+1 (555) 123-4567"
                    className="w-full h-11 px-4 text-[14px] rounded-xl bg-surface border border-hairline-strong text-ink placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>

                {/* Internal Account */}
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!addForm.isInternal}
                    onChange={(e) => setAddForm({ ...addForm, isInternal: e.target.checked })}
                    className="w-4 h-4 rounded border-black/20 dark:border-white/20 text-brand focus:ring-brand"
                  />
                  <span className="text-[13px] font-medium text-ink">Internal account (our company page)</span>
                </label>

                {/* Package Type & Size */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[13px] font-medium text-ink mb-2">
                      Package Type
                    </label>
                    <select
                      value={addForm.packageType}
                      onChange={(e) => setAddForm({...addForm, packageType: e.target.value})}
                      className="w-full h-11 px-4 text-[14px] rounded-xl bg-surface border border-hairline-strong text-ink focus:outline-none focus:ring-2 focus:ring-brand"
                    >
                      <option value="Standard">Standard</option>
                      <option value="Bundled">Bundled</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-ink mb-2">
                      Posts Included
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={addForm.postsRemaining}
                      onChange={(e) => setAddForm({...addForm, postsRemaining: parseInt(e.target.value) || 0, packageSize: parseInt(e.target.value) || 0})}
                      className="w-full h-11 px-4 text-[14px] rounded-xl bg-surface border border-hairline-strong text-ink focus:outline-none focus:ring-2 focus:ring-brand"
                    />
                  </div>
                </div>

                {/* Social Media Platforms */}
                <div>
                  <label className="block text-[13px] font-medium text-ink mb-3">
                    Social Media Platforms
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { key: 'instagram', label: 'Instagram', icon: Instagram },
                      { key: 'facebook', label: 'Facebook', icon: Facebook },
                      { key: 'linkedin', label: 'LinkedIn', icon: Linkedin },
                      { key: 'youtube', label: 'YouTube', icon: Youtube },
                      { key: 'tiktok', label: 'TikTok', icon: null },
                      { key: 'x', label: 'X', icon: null }
                    ].map(({ key, label, icon: Icon }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAddForm({
                          ...addForm,
                          platforms: {
                            ...addForm.platforms,
                            [key]: !addForm.platforms[key]
                          }
                        })}
                        className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-[12px] font-medium transition-colors ${
                          addForm.platforms[key]
                            ? 'bg-brand text-white'
                            : 'bg-surface-3 text-ink-muted hover:text-ink dark:hover:text-white'
                        }`}
                      >
                        {Icon && <Icon className="w-3.5 h-3.5" />}
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-[13px] font-medium text-ink mb-2">
                    Notes
                  </label>
                  <textarea
                    value={addForm.notes}
                    onChange={(e) => setAddForm({...addForm, notes: e.target.value})}
                    placeholder="Additional notes about this client..."
                    className="w-full px-4 py-3 text-[14px] rounded-xl bg-surface border border-hairline-strong text-ink placeholder-ink-muted focus:outline-none focus:ring-2 focus:ring-brand resize-none"
                    rows={3}
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6 pt-6 border-t border-hairline">
                <button
                  onClick={handleAddClient}
                  disabled={adding || !([addForm.firstName, addForm.lastName].filter(Boolean).join(' ').trim()) || (!internalOnly && !addForm.clientEmail?.trim())}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand text-white text-[14px] font-medium hover:bg-brand-hover transition-colors disabled:opacity-50"
                >
                  {adding ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Adding...
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      {internalOnly ? 'Add Internal Account' : 'Add Client'}
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    setShowAddModal(false);
                    setAddForm({
                      firstName: '',
                      lastName: '',
                      clientEmail: '',
                      clientTypes: [],
                      location: '',
                      primaryContact: { name: '', email: '', phone: '', role: '' },
                      phone: '',
                      notes: '',
                      packageType: 'Standard',
                      packageSize: 12,
                      postsRemaining: 10,
                      paymentStatus: 'Pending',
                      platforms: { instagram: false, facebook: false, linkedin: false, youtube: false, tiktok: false, x: false },
                      isInternal: false
                    });
                  }}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-surface-3 text-ink text-[14px] font-medium hover:bg-hairline-strong transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ClientProfilesList;

