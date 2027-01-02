import { useEffect, useRef, useState } from 'react';
import { User, onAuthStateChanged, signOut } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Sun,
  Kanban,
  Calendar,
  FileText,
  Receipt,
  FileCheck2,
  ShoppingCart,
  Users,
  LayoutDashboard,
  LogIn,
  LogOut,
  ExternalLink,
  AlertCircle,
  ChevronDown,
  Briefcase,
  Wallet,
  CalendarCheck,
  IndianRupee,
  Link2,
  FileSpreadsheet,
} from 'lucide-react';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  signInWithGoogle,
} from './firebase';
import {
  AttendanceRecord,
  AttendanceStatus,
  CompanyHoliday,
  DEFAULT_2027_HOLIDAYS,
  DEFAULT_PIPELINE_STAGES,
  DEFAULT_ROLES,
  FULL_ADMIN_PERMISSIONS,
  GpsLocation,
  Invoice,
  LEAVE_AUTO_APPROVE_DAYS,
  LeaveRequest,
  MaterialPurchase,
  MetaIntegration,
  MiscExpense,
  PaymentReceipt,
  PayrollRecord,
  PipelineStage,
  Quotation,
  QuoteStatus,
  RolePermissions,
  SiteSurvey,
  SolarLead,
  StaffProfile,
  StageColor,
  WEEKDAY_NAMES,
  isLeaveAutoApproved,
  TeamUser,
  UserRole,
  Vendor,
  WeekdayName,
} from './types';
import { PipelineView } from './components/PipelineView';
import { LeadModal } from './components/LeadModal';
import { StageManagerModal } from './components/StageManagerModal';
import { CalendarView } from './components/CalendarView';
import { SurveyModal } from './components/SurveyModal';
import { QuotationsView } from './components/QuotationsView';
import { QuoteModal } from './components/QuoteModal';
import { ReceiptsView } from './components/ReceiptsView';
import { ReceiptModal } from './components/ReceiptModal';
import { InvoicesView } from './components/InvoicesView';
import { InvoiceModal } from './components/InvoiceModal';
import { PurchasesView } from './components/PurchasesView';
import { PurchaseModal } from './components/PurchaseModal';
import { VendorModal } from './components/VendorModal';
import { UsersView } from './components/UsersView';
import { AttendanceView } from './components/AttendanceView';
import { PayslipsView } from './components/PayslipsView';
import { ExpensesView } from './components/ExpensesView';
import { GstProfitLossView } from './components/GstProfitLossView';
import {
  MetaLeadsView,
  MetaRawLead,
  mapMetaRawLeadToSolarLead,
} from './components/MetaLeadsView';
import { SignInScreen } from './components/SignInScreen';
import { DashboardView } from './components/DashboardView';
import { ParsedPurchasePdf } from './lib/pdfPurchaseParser';

type ActiveModule =
  | 'dashboard'
  | 'pipeline'
  | 'calendar'
  | 'quotations'
  | 'meta_leads'
  | 'receipts'
  | 'invoices'
  | 'purchases'
  | 'expenses'
  | 'gst_pnl'
  | 'attendance'
  | 'payslips'
  | 'users';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [needsBrowserOpen, setNeedsBrowserOpen] = useState(false);

  const [activeModule, setActiveModule] = useState<ActiveModule>('dashboard');
  const [openMenu, setOpenMenu] = useState<'sales' | 'accounts' | 'hr' | null>(null);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [leads, setLeads] = useState<SolarLead[]>([]);
  const [surveys, setSurveys] = useState<SiteSurvey[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [receipts, setReceipts] = useState<PaymentReceipt[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [purchases, setPurchases] = useState<MaterialPurchase[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [teamUsers, setTeamUsers] = useState<TeamUser[]>([]);
  const [staffProfiles, setStaffProfiles] = useState<StaffProfile[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>([]);
  const [miscExpenses, setMiscExpenses] = useState<MiscExpense[]>([]);
  const [holidays, setHolidays] = useState<CompanyHoliday[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [metaIntegrations, setMetaIntegrations] = useState<MetaIntegration[]>([]);
  const autoApprovedLeaveIdsRef = useRef<Set<string>>(new Set());
  const [previewRoleId, setPreviewRoleId] = useState<string | null>(null);
  const [workspaceOwnerId, setWorkspaceOwnerId] = useState<string | null>(null);
  const [memberAccess, setMemberAccess] = useState<{
    ownerId: string;
    teamUserId?: string;
    roleId: string;
    roleName: string;
    name: string;
    active: boolean;
  } | null>(null);
  const [accessDisabled, setAccessDisabled] = useState(false);
  const [seededUserId, setSeededUserId] = useState<string | null>(null);
  const [seededRolesUserId, setSeededRolesUserId] = useState<string | null>(null);
  const [seededHolidaysUserId, setSeededHolidaysUserId] = useState<string | null>(null);

  // Modals
  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<SolarLead | null>(null);
  const [defaultLeadStageId, setDefaultLeadStageId] = useState<string | undefined>();
  const [stageManagerOpen, setStageManagerOpen] = useState(false);

  const [surveyModalOpen, setSurveyModalOpen] = useState(false);
  const [editingSurvey, setEditingSurvey] = useState<SiteSurvey | null>(null);
  const [defaultSurveyDate, setDefaultSurveyDate] = useState<string | undefined>();
  const [defaultSurveyTime, setDefaultSurveyTime] = useState<string | undefined>();

  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [editingQuote, setEditingQuote] = useState<Quotation | null>(null);
  const [defaultQuoteLeadId, setDefaultQuoteLeadId] = useState<string | undefined>();

  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [editingReceipt, setEditingReceipt] = useState<PaymentReceipt | null>(null);
  const [defaultReceiptQuoteId, setDefaultReceiptQuoteId] = useState<string | undefined>();

  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [defaultInvoiceQuoteId, setDefaultInvoiceQuoteId] = useState<string | undefined>();

  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState<MaterialPurchase | null>(null);
  const [initialPurchasePdf, setInitialPurchasePdf] = useState<ParsedPurchasePdf | null>(null);
  const [vendorModalOpen, setVendorModalOpen] = useState(false);

  // Auth state & scoped Firestore listeners
  useEffect(() => {
    let unsubStages: (() => void) | null = null;
    let unsubLeads: (() => void) | null = null;
    let unsubSurveys: (() => void) | null = null;
    let unsubQuotes: (() => void) | null = null;
    let unsubReceipts: (() => void) | null = null;
    let unsubInvoices: (() => void) | null = null;
    let unsubPurchases: (() => void) | null = null;
    let unsubVendors: (() => void) | null = null;
    let unsubRoles: (() => void) | null = null;
    let unsubTeamUsers: (() => void) | null = null;
    let unsubStaffProfiles: (() => void) | null = null;
    let unsubAttendance: (() => void) | null = null;
    let unsubPayroll: (() => void) | null = null;
    let unsubExpenses: (() => void) | null = null;
    let unsubHolidays: (() => void) | null = null;
    let unsubLeaveRequests: (() => void) | null = null;
    let unsubWorkspaceAccess: (() => void) | null = null;
    let unsubMetaIntegrations: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      unsubStages?.();
      unsubLeads?.();
      unsubSurveys?.();
      unsubQuotes?.();
      unsubReceipts?.();
      unsubInvoices?.();
      unsubPurchases?.();
      unsubVendors?.();
      unsubRoles?.();
      unsubTeamUsers?.();
      unsubStaffProfiles?.();
      unsubAttendance?.();
      unsubPayroll?.();
      unsubExpenses?.();
      unsubHolidays?.();
      unsubLeaveRequests?.();
      unsubWorkspaceAccess?.();
      unsubMetaIntegrations?.();
      unsubStages = null;
      unsubLeads = null;
      unsubSurveys = null;
      unsubQuotes = null;
      unsubReceipts = null;
      unsubInvoices = null;
      unsubPurchases = null;
      unsubVendors = null;
      unsubRoles = null;
      unsubTeamUsers = null;
      unsubStaffProfiles = null;
      unsubAttendance = null;
      unsubPayroll = null;
      unsubExpenses = null;
      unsubHolidays = null;
      unsubLeaveRequests = null;
      unsubWorkspaceAccess = null;
      unsubMetaIntegrations = null;

      setUser(currentUser);

      if (!currentUser) {
        setWorkspaceOwnerId(null);
        setMemberAccess(null);
        setAccessDisabled(false);
        setStages([]);
        setLeads([]);
        setSurveys([]);
        setQuotations([]);
        setReceipts([]);
        setInvoices([]);
        setPurchases([]);
        setVendors([]);
        setRoles([]);
        setTeamUsers([]);
        setStaffProfiles([]);
        setAttendanceRecords([]);
        setPayrollRecords([]);
        setMiscExpenses([]);
        setHolidays([]);
        setLeaveRequests([]);
        setMetaIntegrations([]);
        setPreviewRoleId(null);
        setSeededUserId(null);
        setSeededRolesUserId(null);
        setSeededHolidaysUserId(null);
        setAuthReady(true);
        return;
      }

      let targetOwnerId = currentUser.uid;
      let resolvedMember: {
        ownerId: string;
        teamUserId?: string;
        roleId: string;
        roleName: string;
        name: string;
        active: boolean;
      } | null = null;

      if (currentUser.email) {
        try {
          const accessSnap = await getDoc(
            doc(db, 'workspace_access', currentUser.email.toLowerCase())
          );
          if (accessSnap.exists()) {
            const d = accessSnap.data() as {
              ownerId: string;
              teamUserId?: string;
              roleId: string;
              roleName: string;
              name: string;
              active: boolean;
            };
            resolvedMember = d;
            targetOwnerId = d.ownerId;
            if (!d.active) {
              setMemberAccess(d);
              setWorkspaceOwnerId(null);
              setAccessDisabled(true);
              setAuthReady(true);
              return;
            }
          }
        } catch {
          // Not a team member; continue as primary workspace owner
        }
      }

      setMemberAccess(resolvedMember);
      setAccessDisabled(false);
      setWorkspaceOwnerId(targetOwnerId);
      setAuthReady(true);

      if (currentUser.email && resolvedMember) {
        unsubWorkspaceAccess = onSnapshot(
          doc(db, 'workspace_access', currentUser.email.toLowerCase()),
          (snap) => {
            if (!snap.exists()) return;
            const d = snap.data() as {
              ownerId: string;
              teamUserId?: string;
              roleId: string;
              roleName: string;
              name: string;
              active: boolean;
            };
            setMemberAccess(d);
            setAccessDisabled(!d.active);
            setWorkspaceOwnerId(d.ownerId);
          }
        );
      }

      const stagesQ = query(
        collection(db, 'pipeline_stages'),
        where('ownerId', '==', targetOwnerId)
      );
      unsubStages = onSnapshot(
        stagesQ,
        async (snap) => {
          if (!resolvedMember && snap.empty && seededUserId !== targetOwnerId) {
            setSeededUserId(targetOwnerId);
            try {
              const batch = writeBatch(db);
              const now = new Date().toISOString();
              DEFAULT_PIPELINE_STAGES.forEach((st, idx) => {
                const ref = doc(collection(db, 'pipeline_stages'));
                batch.set(ref, {
                  ownerId: targetOwnerId,
                  name: st.name,
                  order: idx,
                  color: st.color,
                  createdAt: now,
                  updatedAt: now,
                });
              });
              await batch.commit();
            } catch (err) {
              setAuthError(
                `[stages-seed] ${err instanceof Error ? err.message : String(err)}`
              );
              handleFirestoreError(err, OperationType.WRITE, 'pipeline_stages');
            }
            return;
          }
          const loadedStages = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PipelineStage, 'id'>),
          }));
          loadedStages.sort((a, b) => a.order - b.order);
          setStages(loadedStages);
        },
        (err) => {
          setAuthError(`[stages-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'pipeline_stages');
        }
      );

      const leadsQ = query(
        collection(db, 'leads'),
        where('ownerId', '==', targetOwnerId)
      );
      unsubLeads = onSnapshot(
        leadsQ,
        (snap) => {
          const loadedLeads = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SolarLead, 'id'>),
          }));
          loadedLeads.sort((a, b) =>
            (b.updatedAt || '').localeCompare(a.updatedAt || '')
          );
          setLeads(loadedLeads);
        },
        (err) => {
          setAuthError(`[leads-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'leads');
        }
      );

      const surveysQ = query(
        collection(db, 'site_surveys'),
        where('ownerId', '==', targetOwnerId)
      );
      unsubSurveys = onSnapshot(
        surveysQ,
        (snap) => {
          const loadedSurveys = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SiteSurvey, 'id'>),
          }));
          loadedSurveys.sort((a, b) =>
            `${a.surveyDate} ${a.startTime}`.localeCompare(
              `${b.surveyDate} ${b.startTime}`
            )
          );
          setSurveys(loadedSurveys);
        },
        (err) => {
          setAuthError(`[surveys-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'site_surveys');
        }
      );

      const quotesQ = query(
        collection(db, 'quotations'),
        where('ownerId', '==', targetOwnerId)
      );
      unsubQuotes = onSnapshot(
        quotesQ,
        (snap) => {
          const loadedQuotes = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Quotation, 'id'>),
          }));
          loadedQuotes.sort((a, b) =>
            (b.updatedAt || '').localeCompare(a.updatedAt || '')
          );
          setQuotations(loadedQuotes);
        },
        (err) => {
          setAuthError(`[quotes-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'quotations');
        }
      );

      const receiptsQ = query(
        collection(db, 'payment_receipts'),
        where('ownerId', '==', targetOwnerId)
      );
      unsubReceipts = onSnapshot(
        receiptsQ,
        (snap) => {
          const loadedReceipts = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PaymentReceipt, 'id'>),
          }));
          loadedReceipts.sort((a, b) =>
            (b.paymentDate || b.updatedAt || '').localeCompare(
              a.paymentDate || a.updatedAt || ''
            )
          );
          setReceipts(loadedReceipts);
        },
        (err) => {
          setAuthError(`[receipts-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'payment_receipts');
        }
      );

      const invoicesQ = query(
        collection(db, 'invoices'),
        where('ownerId', '==', targetOwnerId)
      );
      unsubInvoices = onSnapshot(
        invoicesQ,
        (snap) => {
          const loadedInvoices = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Invoice, 'id'>),
          }));
          loadedInvoices.sort((a, b) =>
            (b.invoiceDate || b.updatedAt || '').localeCompare(
              a.invoiceDate || a.updatedAt || ''
            )
          );
          setInvoices(loadedInvoices);
        },
        (err) => {
          setAuthError(`[invoices-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'invoices');
        }
      );

      const purchasesQ = query(
        collection(db, 'purchases'),
        where('ownerId', '==', targetOwnerId)
      );
      unsubPurchases = onSnapshot(
        purchasesQ,
        (snap) => {
          const loadedPurchases = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MaterialPurchase, 'id'>),
          }));
          loadedPurchases.sort((a, b) =>
            (b.purchaseDate || b.updatedAt || '').localeCompare(
              a.purchaseDate || a.updatedAt || ''
            )
          );
          setPurchases(loadedPurchases);
        },
        (err) => {
          setAuthError(`[purchases-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'purchases');
        }
      );

      const vendorsQ = query(
        collection(db, 'vendors'),
        where('ownerId', '==', targetOwnerId)
      );
      unsubVendors = onSnapshot(
        vendorsQ,
        (snap) => {
          const loadedVendors = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Vendor, 'id'>),
          }));
          loadedVendors.sort((a, b) => a.name.localeCompare(b.name));
          setVendors(loadedVendors);
        },
        (err) => {
          setAuthError(`[vendors-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'vendors');
        }
      );

      const rolesQ = query(
        collection(db, 'roles'),
        where('ownerId', '==', targetOwnerId)
      );
      unsubRoles = onSnapshot(
        rolesQ,
        async (snap) => {
          if (!resolvedMember && snap.empty && seededRolesUserId !== targetOwnerId) {
            setSeededRolesUserId(targetOwnerId);
            try {
              const batch = writeBatch(db);
              const now = new Date().toISOString();
              DEFAULT_ROLES.forEach((r) => {
                const ref = doc(collection(db, 'roles'));
                batch.set(ref, {
                  ownerId: targetOwnerId,
                  name: r.name,
                  description: r.description,
                  isSystem: r.isSystem,
                  permissions: r.permissions,
                  createdAt: now,
                  updatedAt: now,
                });
              });
              await batch.commit();
            } catch (err) {
              setAuthError(
                `[roles-seed] ${err instanceof Error ? err.message : String(err)}`
              );
              handleFirestoreError(err, OperationType.WRITE, 'roles');
            }
            return;
          }
          const loadedRoles = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<UserRole, 'id'>),
          }));
          loadedRoles.sort((a, b) => {
            if (a.isSystem && !b.isSystem) return -1;
            if (!a.isSystem && b.isSystem) return 1;
            return a.name.localeCompare(b.name);
          });
          setRoles(loadedRoles);
        },
        (err) => {
          setAuthError(`[roles-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'roles');
        }
      );

      const teamUsersQ = query(
        collection(db, 'team_users'),
        where('ownerId', '==', targetOwnerId)
      );
      unsubTeamUsers = onSnapshot(
        teamUsersQ,
        (snap) => {
          const loadedUsers = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TeamUser, 'id'>),
          }));
          loadedUsers.sort((a, b) => a.name.localeCompare(b.name));
          setTeamUsers(loadedUsers);
        },
        (err) => {
          setAuthError(`[team-users-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'team_users');
        }
      );

      const isNonAdminMember = Boolean(
        resolvedMember && resolvedMember.roleName !== 'Administrator'
      );
      const staffProfilesQ =
        isNonAdminMember && resolvedMember?.teamUserId
          ? query(
              collection(db, 'staff_profiles'),
              where('ownerId', '==', targetOwnerId),
              where('userId', '==', resolvedMember.teamUserId)
            )
          : query(
              collection(db, 'staff_profiles'),
              where('ownerId', '==', targetOwnerId)
            );

      unsubStaffProfiles = onSnapshot(
        staffProfilesQ,
        (snap) => {
          setStaffProfiles(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<StaffProfile, 'id'>),
            }))
          );
        },
        (err) => {
          setAuthError(`[staff-profiles-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'staff_profiles');
        }
      );

      unsubAttendance = onSnapshot(
        query(collection(db, 'attendance_records'), where('ownerId', '==', targetOwnerId)),
        (snap) => {
          setAttendanceRecords(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<AttendanceRecord, 'id'>),
            }))
          );
        },
        (err) => {
          setAuthError(`[attendance-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'attendance_records');
        }
      );

      const payrollQ =
        isNonAdminMember && resolvedMember?.teamUserId
          ? query(
              collection(db, 'payroll_records'),
              where('ownerId', '==', targetOwnerId),
              where('userId', '==', resolvedMember.teamUserId)
            )
          : query(
              collection(db, 'payroll_records'),
              where('ownerId', '==', targetOwnerId)
            );

      unsubPayroll = onSnapshot(
        payrollQ,
        (snap) => {
          setPayrollRecords(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<PayrollRecord, 'id'>),
            }))
          );
        },
        (err) => {
          setAuthError(`[payroll-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'payroll_records');
        }
      );

      let canReadExpenses = !resolvedMember;
      if (resolvedMember?.roleId) {
        try {
          const roleSnap = await getDoc(doc(db, 'roles', resolvedMember.roleId));
          if (roleSnap.exists()) {
            const rolePerms = (roleSnap.data() as { permissions?: RolePermissions })
              .permissions;
            canReadExpenses = Boolean(
              rolePerms?.expenses?.read ?? rolePerms?.purchases?.read
            );
          }
        } catch {
          canReadExpenses = false;
        }
      }

      if (canReadExpenses) {
        unsubExpenses = onSnapshot(
          query(collection(db, 'misc_expenses'), where('ownerId', '==', targetOwnerId)),
          (snap) => {
            const loaded = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<MiscExpense, 'id'>),
            }));
            loaded.sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
            setMiscExpenses(loaded);
          },
          (err) => {
            setAuthError(`[expenses-list] ${err.message}`);
            handleFirestoreError(err, OperationType.LIST, 'misc_expenses');
          }
        );
      } else {
        setMiscExpenses([]);
      }

      unsubHolidays = onSnapshot(
        query(collection(db, 'company_holidays'), where('ownerId', '==', targetOwnerId)),
        async (snap) => {
          if (
            snap.empty &&
            targetOwnerId === currentUser.uid &&
            seededHolidaysUserId !== targetOwnerId
          ) {
            setSeededHolidaysUserId(targetOwnerId);
            const batch = writeBatch(db);
            const now = new Date().toISOString();
            DEFAULT_2027_HOLIDAYS.forEach((h) => {
              const ref = doc(db, 'company_holidays', `${targetOwnerId}_${h.date}`);
              batch.set(ref, {
                ownerId: targetOwnerId,
                date: h.date,
                name: h.name,
                createdAt: now,
                updatedAt: now,
              });
            });
            await batch.commit().catch(() => {});
            return;
          }
          const loaded = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CompanyHoliday, 'id'>),
          }));
          loaded.sort((a, b) => a.date.localeCompare(b.date));
          setHolidays(loaded);
        },
        (err) => {
          setAuthError(`[holidays-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'company_holidays');
        }
      );

      const leaveQ =
        isNonAdminMember && resolvedMember?.teamUserId
          ? query(
              collection(db, 'leave_requests'),
              where('ownerId', '==', targetOwnerId),
              where('userId', '==', resolvedMember.teamUserId)
            )
          : query(
              collection(db, 'leave_requests'),
              where('ownerId', '==', targetOwnerId)
            );

      unsubLeaveRequests = onSnapshot(
        leaveQ,
        (snap) => {
          const loaded = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<LeaveRequest, 'id'>),
          }));
          loaded.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setLeaveRequests(loaded);
        },
        (err) => {
          setAuthError(`[leave-requests-list] ${err.message}`);
          handleFirestoreError(err, OperationType.LIST, 'leave_requests');
        }
      );

      if (!isNonAdminMember) {
        unsubMetaIntegrations = onSnapshot(
          query(
            collection(db, 'meta_integrations'),
            where('ownerId', '==', targetOwnerId)
          ),
          (snap) => {
            const loaded = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<MetaIntegration, 'id'>),
            }));
            loaded.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
            setMetaIntegrations(loaded);
          },
          (err) => {
            setAuthError(`[meta-integrations-list] ${err.message}`);
            handleFirestoreError(err, OperationType.LIST, 'meta_integrations');
          }
        );
      } else {
        setMetaIntegrations([]);
      }
    });

    return () => {
      unsubAuth();
      unsubStages?.();
      unsubLeads?.();
      unsubSurveys?.();
      unsubQuotes?.();
      unsubReceipts?.();
      unsubInvoices?.();
      unsubPurchases?.();
      unsubVendors?.();
      unsubRoles?.();
      unsubTeamUsers?.();
      unsubStaffProfiles?.();
      unsubAttendance?.();
      unsubPayroll?.();
      unsubExpenses?.();
      unsubHolidays?.();
      unsubLeaveRequests?.();
      unsubWorkspaceAccess?.();
      unsubMetaIntegrations?.();
    };
  }, [seededUserId, seededRolesUserId, seededHolidaysUserId]);

  const ensureSignedIn = async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    setAuthError('');
    setNeedsBrowserOpen(false);
    try {
      return await signInWithGoogle();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain' ||
        window.self !== window.top
      ) {
        setNeedsBrowserOpen(true);
      }
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In did not complete.'
      );
      return null;
    }
  };

  // Unified Lead + Contact CRUD
  const handleSaveLead = async (
    data: Omit<SolarLead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in with Google to save solar leads.');
    const now = new Date().toISOString();

    const cleanPayload: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data)) {
      if (v !== undefined) cleanPayload[k] = v;
    }

    try {
      if (existingId) {
        await updateDoc(doc(db, 'leads', existingId), {
          ...cleanPayload,
          updatedAt: now,
        });
      } else {
        await addDoc(collection(db, 'leads'), {
          ...cleanPayload,
          ownerId: workspaceOwnerId || activeUser.uid,
          createdAt: now,
          updatedAt: now,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'leads');
    }
  };

  const handleMoveLeadStage = async (leadId: string, newStageId: string) => {
    if (!auth.currentUser) return;
    setAuthError('');
    const targetStage = stages.find((s) => s.id === newStageId);
    const lead = leads.find((l) => l.id === leadId);
    if (
      targetStage &&
      targetStage.name.toLowerCase() === 'site survey completed' &&
      (!lead?.sitePhotos ||
        lead.sitePhotos.length === 0 ||
        ((!lead.siteDimensions || lead.siteDimensions.length === 0) &&
          !(lead.shadowFreeAreaSqFt && lead.shadowFreeAreaSqFt > 0)))
    ) {
      setAuthError(
        'Cannot move to "Site Survey Completed": please upload at least 1 site photo and enter site dimensions (Length × Width) first.'
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'leads', leadId), {
        stageId: newStageId,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setAuthError(
        `[move-lead] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.UPDATE, `leads/${leadId}`);
    }
  };

  const handleDeleteLead = async (id: string) => {
    if (!auth.currentUser) return;
    try {
      await deleteDoc(doc(db, 'leads', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `leads/${id}`);
    }
  };

  // Pipeline Stage CRUD
  const handleAddStage = async (name: string, color: StageColor) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    const now = new Date().toISOString();
    const maxOrder = stages.reduce((m, s) => Math.max(m, s.order), -1);
    try {
      await addDoc(collection(db, 'pipeline_stages'), {
        ownerId: workspaceOwnerId || activeUser.uid,
        name,
        order: maxOrder + 1,
        color,
        createdAt: now,
        updatedAt: now,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'pipeline_stages');
    }
  };

  const handleUpdateStage = async (id: string, name: string, color: StageColor) => {
    if (!auth.currentUser) return;
    try {
      await updateDoc(doc(db, 'pipeline_stages', id), {
        name,
        color,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `pipeline_stages/${id}`);
    }
  };

  const handleReorderStages = async (reordered: PipelineStage[]) => {
    if (!auth.currentUser) return;
    try {
      const batch = writeBatch(db);
      const now = new Date().toISOString();
      reordered.forEach((st, idx) => {
        batch.update(doc(db, 'pipeline_stages', st.id), {
          order: idx,
          updatedAt: now,
        });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'pipeline_stages');
    }
  };

  const handleDeleteStage = async (id: string) => {
    if (!auth.currentUser) return;
    try {
      await deleteDoc(doc(db, 'pipeline_stages', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `pipeline_stages/${id}`);
    }
  };

  const handleLoadSampleLeads = async () => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    setAuthError('');

    try {
      await activeUser.getIdToken();
    } catch {
      // proceed with existing token
    }

    const now = new Date().toISOString();

    let targetStages = stages;
    if (targetStages.length === 0) {
      try {
        const existingSnap = await getDocs(
          query(
            collection(db, 'pipeline_stages'),
            where('ownerId', '==', activeUser.uid)
          )
        );
        if (!existingSnap.empty) {
          targetStages = existingSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<PipelineStage, 'id'>) }))
            .sort((a, b) => a.order - b.order);
        }
      } catch (err) {
        setAuthError(
          `Checking stages: ${err instanceof Error ? err.message : String(err)}`
        );
        handleFirestoreError(err, OperationType.LIST, 'pipeline_stages');
      }
    }

    if (targetStages.length === 0) {
      const stageBatch = writeBatch(db);
      targetStages = DEFAULT_PIPELINE_STAGES.map((st, idx) => {
        const ref = doc(collection(db, 'pipeline_stages'));
        const stageObj: PipelineStage = {
          id: ref.id,
          ownerId: workspaceOwnerId || activeUser.uid,
          name: st.name,
          order: idx,
          color: st.color,
          createdAt: now,
          updatedAt: now,
        };
        stageBatch.set(ref, {
          ownerId: workspaceOwnerId || activeUser.uid,
          name: st.name,
          order: idx,
          color: st.color,
          createdAt: now,
          updatedAt: now,
        });
        return stageObj;
      });
      setSeededUserId(activeUser.uid);
      try {
        await stageBatch.commit();
      } catch (err) {
        setAuthError(
          `[sample-stages-write] ${err instanceof Error ? err.message : String(err)}`
        );
        handleFirestoreError(err, OperationType.WRITE, 'pipeline_stages');
      }
    }

    const stageIdAt = (idx: number) =>
      targetStages[Math.min(idx, targetStages.length - 1)]?.id || targetStages[0].id;

    const samples = [
      {
        contactName: 'Rajeshwari Sundaram',
        contactPhone: '+91 98401 23456',
        whatsappNumber: '+91 98401 23456',
        email: 'rajeshwari.s@example.com',
        address: 'No. 18, 3rd Main Road, Vijaya Nagar',
        locality: 'Velachery',
        city: 'Chennai',
        district: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600042',
        leadSource: 'Meta / Instagram Ads',
        stageId: stageIdAt(0),
        priority: 'Hot' as const,
        assignedTo: 'Arun Kumar',
        followUpDate: '2026-12-31',
        discomName: 'TANGEDCO / TNPDCL (Tamil Nadu)',
        consumerNumber: '09-214-018-112',
        sanctionedLoadKw: 5,
        connectionPhase: 'Three Phase' as const,
        meterCategory: 'Domestic / Residential',
        billingCycle: 'Bi-Monthly' as const,
        avgMonthlyBillInr: 3400,
        monthlyUnitsKwh: 420,
        systemType: 'On-Grid' as const,
        proposedCapacityKw: 3,
        panelType: 'DCR (PM Surya Ghar Eligible)' as const,
        panelBrand: 'Waaree',
        inverterBrand: 'Growatt',
        structureType: 'Standard Elevated (GI / HDG)',
        roofType: 'RCC Flat Roof',
        shadowFreeAreaSqFt: 320,
        buildingFloors: 'G+1',
        roofAccess: 'Easy (Staircase)',
        shadingIssues: 'None',
        quotedAmountInr: 195000,
        subsidyEligible: true,
        estimatedSubsidyInr: 78000,
        paymentMode: 'Self-Funded',
        notes: 'Bi-monthly EB bill ₹6,800. Clear open terrace.',
      },
      {
        contactName: 'Meenakshi Iyer',
        contactPhone: '+91 94431 77889',
        whatsappNumber: '+91 94431 77889',
        email: 'meenakshi.iyer@example.com',
        address: '42, Avinashi Road, Peelamedu',
        locality: 'Peelamedu',
        city: 'Coimbatore',
        district: 'Coimbatore',
        state: 'Tamil Nadu',
        pincode: '641004',
        leadSource: 'Referral',
        stageId: stageIdAt(1),
        priority: 'Warm' as const,
        assignedTo: 'Priya N',
        followUpDate: '2027-01-02',
        discomName: 'TANGEDCO / TNPDCL (Tamil Nadu)',
        consumerNumber: '03-112-044-890',
        sanctionedLoadKw: 3,
        connectionPhase: 'Single Phase' as const,
        meterCategory: 'Domestic / Residential',
        billingCycle: 'Bi-Monthly' as const,
        avgMonthlyBillInr: 2100,
        monthlyUnitsKwh: 240,
        systemType: 'On-Grid' as const,
        proposedCapacityKw: 2,
        panelType: 'DCR (PM Surya Ghar Eligible)' as const,
        panelBrand: 'Tata Power Solar',
        inverterBrand: 'Havells',
        structureType: 'Low-Rise / Flush Mount',
        roofType: 'RCC Flat Roof',
        shadowFreeAreaSqFt: 210,
        buildingFloors: 'G',
        roofAccess: 'Easy (Staircase)',
        shadingIssues: 'None',
        quotedAmountInr: 138000,
        subsidyEligible: true,
        estimatedSubsidyInr: 60000,
        paymentMode: 'Self-Funded',
        notes: 'Wants quote comparison for 2 kW DCR.',
      },
      {
        contactName: 'Vikramaditya Deshmukh',
        contactPhone: '+91 98220 55441',
        whatsappNumber: '+91 98220 55441',
        email: 'v.deshmukh@example.com',
        address: 'Plot 7, Baner Pashan Link Road',
        locality: 'Baner',
        city: 'Pune',
        district: 'Pune',
        state: 'Maharashtra',
        pincode: '411045',
        leadSource: 'Google Ads',
        stageId: stageIdAt(3),
        priority: 'Hot' as const,
        assignedTo: 'Rohan S',
        followUpDate: '2026-12-30',
        siteSurveyDate: '2027-01-03',
        discomName: 'MSEDCL / Mahavitaran (Maharashtra)',
        consumerNumber: '170012349876',
        sanctionedLoadKw: 7,
        connectionPhase: 'Three Phase' as const,
        meterCategory: 'Domestic / Residential',
        billingCycle: 'Monthly' as const,
        avgMonthlyBillInr: 5800,
        monthlyUnitsKwh: 560,
        systemType: 'On-Grid' as const,
        proposedCapacityKw: 5,
        panelType: 'DCR (PM Surya Ghar Eligible)' as const,
        panelBrand: 'Adani Solar',
        inverterBrand: 'Sungrow',
        structureType: 'Standard Elevated (GI / HDG)',
        roofType: 'RCC Flat Roof',
        shadowFreeAreaSqFt: 520,
        buildingFloors: 'G+2',
        roofAccess: 'Easy (Staircase)',
        shadingIssues: 'Partial (Trees / Water Tank)',
        quotedAmountInr: 305000,
        subsidyEligible: true,
        estimatedSubsidyInr: 78000,
        paymentMode: 'Bank Loan (JanSamarth / Solar Loan)',
        notes: 'Site survey scheduled for Jan 3 morning.',
      },
      {
        contactName: 'Ananya & Karthik Nair',
        contactPhone: '+91 99001 66772',
        whatsappNumber: '+91 99001 66772',
        email: 'karthik.nair@example.com',
        address: '12th Main, HAL 2nd Stage',
        locality: 'Indiranagar',
        city: 'Bengaluru',
        district: 'Bengaluru Urban',
        state: 'Karnataka',
        pincode: '560038',
        leadSource: 'Website',
        stageId: stageIdAt(4),
        priority: 'Warm' as const,
        assignedTo: 'Arun Kumar',
        followUpDate: '2027-01-04',
        siteSurveyDate: '2026-12-28',
        discomName: 'BESCOM (Bengaluru, Karnataka)',
        consumerNumber: 'BES-88412093',
        sanctionedLoadKw: 5,
        connectionPhase: 'Three Phase' as const,
        meterCategory: 'Domestic / Residential',
        billingCycle: 'Monthly' as const,
        avgMonthlyBillInr: 4600,
        monthlyUnitsKwh: 480,
        systemType: 'Hybrid' as const,
        proposedCapacityKw: 4,
        panelType: 'Non-DCR' as const,
        panelBrand: 'Vikram Solar',
        inverterBrand: 'Deye (Hybrid)',
        structureType: 'Super Elevated / Walkable Pergola',
        roofType: 'Pergola / Terrace',
        shadowFreeAreaSqFt: 430,
        buildingFloors: 'G+1',
        roofAccess: 'Easy (Staircase)',
        shadingIssues: 'None',
        quotedAmountInr: 345000,
        subsidyEligible: false,
        estimatedSubsidyInr: 0,
        paymentMode: 'Self-Funded',
        notes: 'Survey done. Wants walkable pergola structure.',
      },
      {
        contactName: 'Harpreet Singh Gill',
        contactPhone: '+91 98140 33219',
        whatsappNumber: '+91 98140 33219',
        email: 'harpreet.gill@example.com',
        address: 'House 204, Sarabha Nagar',
        locality: 'Sarabha Nagar',
        city: 'Ludhiana',
        district: 'Ludhiana',
        state: 'Punjab',
        pincode: '141001',
        leadSource: 'PM Surya Ghar Portal',
        stageId: stageIdAt(5),
        priority: 'Hot' as const,
        assignedTo: 'Rohan S',
        followUpDate: '2027-01-05',
        expectedCloseDate: '2027-01-12',
        siteSurveyDate: '2026-12-24',
        discomName: 'PSPCL (Punjab)',
        consumerNumber: 'PS-300491827',
        sanctionedLoadKw: 8,
        connectionPhase: 'Three Phase' as const,
        meterCategory: 'Domestic / Residential',
        billingCycle: 'Bi-Monthly' as const,
        avgMonthlyBillInr: 7200,
        monthlyUnitsKwh: 750,
        systemType: 'On-Grid' as const,
        proposedCapacityKw: 6,
        panelType: 'DCR (PM Surya Ghar Eligible)' as const,
        panelBrand: 'Waaree',
        inverterBrand: 'Solis',
        structureType: 'Standard Elevated (GI / HDG)',
        roofType: 'RCC Flat Roof',
        shadowFreeAreaSqFt: 650,
        buildingFloors: 'G+1',
        roofAccess: 'Easy (Staircase)',
        shadingIssues: 'None',
        quotedAmountInr: 355000,
        subsidyEligible: true,
        estimatedSubsidyInr: 78000,
        paymentMode: 'Self-Funded',
        advancePaidInr: 50000,
        pmSuryaGharRegNo: 'PMSG-PB-2026-09124',
        notes: '₹50,000 advance received. Material dispatch planned.',
      },
    ];

    try {
      await Promise.all(
        samples.map((item) =>
          addDoc(collection(db, 'leads'), {
            ...item,
            ownerId: workspaceOwnerId || activeUser.uid,
            createdAt: now,
            updatedAt: now,
          })
        )
      );
    } catch (err) {
      setAuthError(
        `[sample-leads-write] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.WRITE, 'leads');
    }
  };

  const handleSaveSurvey = async (
    data: Omit<SiteSurvey, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    syncLeadStage: boolean,
    existingId?: string
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in with Google to book site surveys.');
    const now = new Date().toISOString();

    const cleanPayload: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data)) {
      if (v !== undefined) cleanPayload[k] = v;
    }

    try {
      if (existingId) {
        await updateDoc(doc(db, 'site_surveys', existingId), {
          ...cleanPayload,
          updatedAt: now,
        });
      } else {
        await addDoc(collection(db, 'site_surveys'), {
          ...cleanPayload,
          ownerId: workspaceOwnerId || activeUser.uid,
          createdAt: now,
          updatedAt: now,
        });
      }

      if (data.leadId) {
        const leadUpdates: Record<string, unknown> = {
          updatedAt: now,
        };
        if (data.sitePhotos && data.sitePhotos.length > 0) {
          leadUpdates.sitePhotos = data.sitePhotos;
        }
        if (data.siteDimensions && data.siteDimensions.length > 0) {
          leadUpdates.siteDimensions = data.siteDimensions;
          leadUpdates.shadowFreeAreaSqFt = Math.round(
            data.siteDimensions.reduce((sum, d) => sum + d.lengthFt * d.widthFt, 0)
          );
        }
        if (syncLeadStage) {
          const targetStageName =
            data.status === 'Completed'
              ? 'site survey completed'
              : 'site survey booked';
          const matchedStage = stages.find(
            (s) => s.name.toLowerCase() === targetStageName
          );
          leadUpdates.siteSurveyDate = data.surveyDate;
          if (matchedStage && data.status !== 'Cancelled') {
            leadUpdates.stageId = matchedStage.id;
          }
        }
        if (Object.keys(leadUpdates).length > 1) {
          await updateDoc(doc(db, 'leads', data.leadId), leadUpdates);
        }
      }
    } catch (err) {
      setAuthError(
        `[survey-save] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.WRITE, 'site_surveys');
    }
  };

  const handleDeleteSurvey = async (id: string) => {
    if (!auth.currentUser) return;
    try {
      await deleteDoc(doc(db, 'site_surveys', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `site_surveys/${id}`);
    }
  };

  const handleSaveQuote = async (
    data: Omit<Quotation, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ): Promise<string | void> => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in with Google to save quotations.');

    if (data.status === 'Accepted') {
      const existingAccepted = quotations.find(
        (q) =>
          q.id !== existingId &&
          q.status === 'Accepted' &&
          (data.leadId
            ? q.leadId === data.leadId
            : q.customerPhone === data.customerPhone)
      );
      if (existingAccepted) {
        throw new Error(
          `Only one quote can be Accepted per customer at a time (${existingAccepted.quoteNumber} is already Accepted).`
        );
      }
    }

    const now = new Date().toISOString();
    const targetOwner = workspaceOwnerId || activeUser.uid;

    const cleanPayload: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data)) {
      if (v !== undefined && v !== null) cleanPayload[k] = v;
    }
    const quoteStrLimits: Record<string, number> = {
      quoteNumber: 40,
      leadId: 128,
      customerName: 120,
      customerPhone: 20,
      customerEmail: 160,
      customerAddress: 300,
      quoteDate: 20,
      validUntil: 20,
      panelBrand: 80,
      panelTechnology: 60,
      inverterBrand: 80,
      inverterType: 40,
      inverterMppt: 40,
      inverterPhase: 40,
      structureType: 80,
      acCableBrand: 60,
      acCableSizeSqmm: 30,
      dcCableBrand: 60,
      dcCableSizeSqmm: 30,
      earthingCableSpec: 100,
      lightningArresterSpec: 100,
      earthingEnclosure: 60,
      warrantySummary: 1000,
      paymentTerms: 1000,
      notes: 2000,
      sentAt: 40,
      sentVia: 40,
    };
    for (const [k, max] of Object.entries(quoteStrLimits)) {
      if (typeof cleanPayload[k] === 'string') {
        const trimmed = (cleanPayload[k] as string).trim().slice(0, max);
        if (!trimmed && k !== 'quoteNumber' && k !== 'customerName' && k !== 'customerPhone' && k !== 'quoteDate' && k !== 'validUntil') {
          delete cleanPayload[k];
        } else {
          cleanPayload[k] = trimmed;
        }
      }
    }

    try {
      let resolvedLeadId = data.leadId;

      if (!resolvedLeadId) {
        const phoneDigits = data.customerPhone.replace(/\D/g, '').slice(-10);
        const emailLower = (data.customerEmail || '').trim().toLowerCase();
        const matchedLead = leads.find((l) => {
          const lDigits = (l.contactPhone || '').replace(/\D/g, '').slice(-10);
          if (phoneDigits && phoneDigits.length >= 8 && lDigits === phoneDigits) {
            return true;
          }
          if (
            emailLower &&
            l.email &&
            l.email.trim().toLowerCase() === emailLower
          ) {
            return true;
          }
          return false;
        });

        if (matchedLead) {
          resolvedLeadId = matchedLead.id;
        } else {
          const quoteStage =
            stages.find(
              (s) => s.name.toLowerCase() === 'quote without site survey'
            ) || stages[0];
          const newLeadPayload: Record<string, unknown> = {
            ownerId: targetOwner,
            contactName: data.customerName.trim().slice(0, 120),
            contactPhone: data.customerPhone.trim().slice(0, 20),
            whatsappNumber: data.customerPhone.trim().slice(0, 20),
            state: 'Tamil Nadu',
            stageId: quoteStage?.id || 'default-stage',
            priority: 'Warm',
            systemType: data.systemType || 'On-Grid',
            proposedCapacityKw: data.capacityKw || 3,
            quotedAmountInr: data.totalAmountInr,
            subsidyEligible: data.subsidyEligible ?? true,
            estimatedSubsidyInr: data.estimatedSubsidyInr ?? 0,
            createdAt: now,
            updatedAt: now,
          };
          if (data.customerEmail?.trim()) {
            newLeadPayload.email = data.customerEmail.trim().slice(0, 160);
          }
          if (data.customerAddress?.trim()) {
            newLeadPayload.address = data.customerAddress.trim().slice(0, 300);
          }
          if (data.panelBrand) newLeadPayload.panelBrand = data.panelBrand;
          if (data.inverterBrand) newLeadPayload.inverterBrand = data.inverterBrand;
          if (data.structureType) newLeadPayload.structureType = data.structureType;

          try {
            const newLeadRef = await addDoc(collection(db, 'leads'), newLeadPayload);
            resolvedLeadId = newLeadRef.id;
          } catch (leadErr) {
            console.warn('[quote-lead-create] Could not auto-create lead:', leadErr);
          }
        }
        if (resolvedLeadId) {
          cleanPayload.leadId = resolvedLeadId;
        }
      }

      let savedId = existingId;
      if (existingId) {
        delete cleanPayload.ownerId;
        delete cleanPayload.createdAt;
        await updateDoc(doc(db, 'quotations', existingId), {
          ...cleanPayload,
          updatedAt: now,
        });
      } else {
        const docRef = await addDoc(collection(db, 'quotations'), {
          ...cleanPayload,
          ownerId: targetOwner,
          createdAt: now,
          updatedAt: now,
        });
        savedId = docRef.id;
      }

      if (resolvedLeadId) {
        try {
          await updateDoc(doc(db, 'leads', resolvedLeadId), {
            quotedAmountInr: data.totalAmountInr,
            estimatedSubsidyInr: data.estimatedSubsidyInr ?? 0,
            updatedAt: now,
          });
        } catch (leadSyncErr) {
          console.warn('[quote-lead-sync] Could not update lead quoted amount:', leadSyncErr);
        }
      }
      return savedId;
    } catch (err) {
      setAuthError(
        `[quote-save] ${err instanceof Error ? err.message : String(err)} (owner=${targetOwner}, uid=${activeUser.uid}, mode=${existingId ? 'update' : 'create'}, role=${memberAccess?.roleName || 'owner'}, active=${memberAccess?.active ?? true})`
      );
      handleFirestoreError(err, OperationType.WRITE, 'quotations');
    }
  };

  const handleDeleteQuote = async (id: string) => {
    if (!auth.currentUser) return;
    try {
      await deleteDoc(doc(db, 'quotations', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `quotations/${id}`);
    }
  };

  const handleMarkQuoteSent = async (q: Quotation, via: 'WhatsApp' | 'Email') => {
    if (!auth.currentUser) return;
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'quotations', q.id), {
        status: q.status === 'Draft' ? 'Sent' : q.status,
        sentVia: via,
        sentAt: now,
        updatedAt: now,
      });
    } catch (err) {
      setAuthError(
        `[quote-send] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.UPDATE, `quotations/${q.id}`);
    }
  };

  const handleChangeQuoteStatus = async (
    q: Quotation,
    newStatus: QuoteStatus
  ) => {
    if (!auth.currentUser) return;
    setAuthError('');
    if (newStatus === 'Accepted') {
      const existingAccepted = quotations.find(
        (other) =>
          other.id !== q.id &&
          other.status === 'Accepted' &&
          (q.leadId
            ? other.leadId === q.leadId
            : other.customerPhone === q.customerPhone)
      );
      if (existingAccepted) {
        setAuthError(
          `Only one quote can be Accepted per customer at a time (${existingAccepted.quoteNumber} is already Accepted).`
        );
        return;
      }
    }
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'quotations', q.id), {
        status: newStatus,
        updatedAt: now,
      });
    } catch (err) {
      setAuthError(
        `[quote-status] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.UPDATE, `quotations/${q.id}`);
    }
  };

  const nextQuoteNumber = `QT-${new Date().getFullYear()}-${String(
    quotations.length + 1
  ).padStart(3, '0')}`;

  const handleSaveReceipt = async (
    data: Omit<PaymentReceipt, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in with Google to save payment receipts.');
    const now = new Date().toISOString();

    const optionalStrKeys = new Set([
      'leadId',
      'customerEmail',
      'customerAddress',
      'transactionRef',
      'notes',
      'sentAt',
      'sentVia',
    ]);
    const numericKeys = new Set([
      'amountInr',
      'quoteTotalInr',
      'previouslyPaidInr',
      'balanceAfterPaymentInr',
    ]);

    const cleanPayload: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data)) {
      if (v === undefined || v === null) continue;
      if (optionalStrKeys.has(k) && typeof v === 'string' && v.trim() === '') {
        continue;
      }
      if (numericKeys.has(k)) {
        const num = Number(v);
        cleanPayload[k] = Number.isFinite(num) && num >= 0 ? num : 0;
        continue;
      }
      cleanPayload[k] = v;
    }

    cleanPayload.receiptNumber =
      (typeof cleanPayload.receiptNumber === 'string'
        ? cleanPayload.receiptNumber.trim().slice(0, 40)
        : '') || `REC-${Date.now().toString().slice(-6)}`;
    cleanPayload.quotationId =
      (typeof cleanPayload.quotationId === 'string'
        ? cleanPayload.quotationId.trim().slice(0, 128)
        : '') || 'manual';
    cleanPayload.quoteNumber =
      (typeof cleanPayload.quoteNumber === 'string'
        ? cleanPayload.quoteNumber.trim().slice(0, 40)
        : '') || 'QT';
    cleanPayload.customerName =
      (typeof cleanPayload.customerName === 'string'
        ? cleanPayload.customerName.trim().slice(0, 120)
        : '') || 'Customer';
    cleanPayload.customerPhone =
      (typeof cleanPayload.customerPhone === 'string'
        ? cleanPayload.customerPhone.trim().slice(0, 20)
        : '') || 'N/A';
    cleanPayload.paymentDate =
      (typeof cleanPayload.paymentDate === 'string'
        ? cleanPayload.paymentDate.trim().slice(0, 20)
        : '') || now.slice(0, 10);

    const maxLengths: Record<string, number> = {
      leadId: 128,
      customerEmail: 160,
      customerAddress: 300,
      transactionRef: 120,
      notes: 1000,
      sentAt: 40,
      sentVia: 40,
    };
    for (const [k, max] of Object.entries(maxLengths)) {
      if (typeof cleanPayload[k] === 'string') {
        const trimmed = (cleanPayload[k] as string).trim().slice(0, max);
        if (optionalStrKeys.has(k) && !trimmed) {
          delete cleanPayload[k];
        } else {
          cleanPayload[k] = trimmed;
        }
      }
    }

    let savedId = existingId;
    try {
      if (existingId) {
        delete cleanPayload.ownerId;
        delete cleanPayload.createdAt;
        await updateDoc(doc(db, 'payment_receipts', existingId), {
          ...cleanPayload,
          updatedAt: now,
        });
      } else {
        const docRef = await addDoc(collection(db, 'payment_receipts'), {
          ...cleanPayload,
          ownerId: workspaceOwnerId || activeUser.uid,
          createdAt: now,
          updatedAt: now,
        });
        savedId = docRef.id;
      }
    } catch (err) {
      setAuthError(
        `[receipt-save] ${err instanceof Error ? err.message : String(err)} (owner=${workspaceOwnerId || activeUser.uid}, uid=${activeUser.uid}, mode=${existingId ? 'update' : 'create'}, role=${memberAccess?.roleName || 'owner'}, active=${memberAccess?.active ?? true})`
      );
      handleFirestoreError(err, OperationType.WRITE, 'payment_receipts');
      return;
    }

    if (data.leadId) {
      try {
        const otherReceipts = receipts.filter(
          (r) => r.leadId === data.leadId && r.id !== savedId
        );
        const allLeadReceipts = [
          ...otherReceipts,
          {
            id: savedId || 'new',
            ownerId: workspaceOwnerId || activeUser.uid,
            createdAt: now,
            updatedAt: now,
            ...data,
          },
        ];
        const advancePaidInr = allLeadReceipts
          .filter((r) => r.paymentType === 'Advance Payment')
          .reduce((s, r) => s + (r.amountInr || 0), 0);
        const finalPaymentInr = allLeadReceipts
          .filter((r) => r.paymentType === 'Final Payment')
          .reduce((s, r) => s + (r.amountInr || 0), 0);
        await updateDoc(doc(db, 'leads', data.leadId), {
          advancePaidInr: Math.max(0, advancePaidInr),
          finalPaymentInr: Math.max(0, finalPaymentInr),
          updatedAt: now,
        });
      } catch (err) {
        console.warn('[receipt-lead-sync] Could not update lead totals:', err);
      }
    }

    // Auto-create Draft Tax Invoice once 100% of Accepted Quote value is received
    const linkedQuote = quotations.find((q) => q.id === data.quotationId);
    const quoteReceipts = receipts.filter(
      (r) => r.quotationId === data.quotationId && r.id !== savedId
    );
    const totalPaidForQuote =
      quoteReceipts.reduce((s, r) => s + (r.amountInr || 0), 0) +
      (Number(data.amountInr) || 0);
    const alreadyHasInvoice = invoices.some(
      (inv) => inv.quotationId === data.quotationId
    );
    if (
      linkedQuote &&
      linkedQuote.status === 'Accepted' &&
      linkedQuote.totalAmountInr > 0 &&
      totalPaidForQuote >= linkedQuote.totalAmountInr &&
      !alreadyHasInvoice
    ) {
      try {
        const clampStr = (v: unknown, max: number) =>
          typeof v === 'string' ? v.trim().slice(0, max) : '';
        const draftItems =
          Array.isArray(linkedQuote.items) && linkedQuote.items.length > 0
            ? linkedQuote.items.slice(0, 15)
            : [
                {
                  description: 'Solar PV System',
                  hsnSac: '85414300',
                  quantity: 1,
                  unit: 'Set',
                  rateInr: Math.max(0, Number(linkedQuote.subtotalInr) || 0),
                  gstRate: 12,
                  gstAmountInr: Math.max(0, Number(linkedQuote.gstTotalInr) || 0),
                  totalInr: Math.max(0, Number(linkedQuote.totalAmountInr) || 0),
                },
              ];
        const draftPayload: Record<string, unknown> = {
          ownerId: workspaceOwnerId || activeUser.uid,
          invoiceNumber: nextInvoiceNumber.slice(0, 40),
          quotationId: linkedQuote.id.slice(0, 128),
          quoteNumber: (linkedQuote.quoteNumber || 'QT').slice(0, 40),
          customerName: clampStr(linkedQuote.customerName, 120) || 'Customer',
          customerPhone: clampStr(linkedQuote.customerPhone, 20) || 'N/A',
          invoiceDate:
            clampStr(data.paymentDate, 20) || new Date().toISOString().slice(0, 10),
          status: 'Draft',
          panelSerialNumbers: [],
          inverterSerialNumber: '',
          items: draftItems,
          subtotalInr: Math.max(0, Number(linkedQuote.subtotalInr) || 0),
          gstTotalInr: Math.max(0, Number(linkedQuote.gstTotalInr) || 0),
          totalAmountInr: Math.max(0, Number(linkedQuote.totalAmountInr) || 0),
          totalPaidInr: Math.max(0, Number(totalPaidForQuote) || 0),
          createdAt: now,
          updatedAt: now,
        };
        const strLimits: Array<[string, unknown, number]> = [
          ['leadId', linkedQuote.leadId, 128],
          ['customerEmail', linkedQuote.customerEmail, 160],
          ['customerAddress', linkedQuote.customerAddress, 500],
          ['panelBrand', linkedQuote.panelBrand, 80],
          ['panelTechnology', linkedQuote.panelTechnology, 60],
          ['inverterBrand', linkedQuote.inverterBrand, 80],
          ['inverterType', linkedQuote.inverterType, 40],
          ['inverterMppt', linkedQuote.inverterMppt, 40],
          ['inverterPhase', linkedQuote.inverterPhase, 40],
          ['structureType', linkedQuote.structureType, 80],
          ['acCableBrand', linkedQuote.acCableBrand, 60],
          ['acCableSizeSqmm', linkedQuote.acCableSizeSqmm, 30],
          ['dcCableBrand', linkedQuote.dcCableBrand, 60],
          ['dcCableSizeSqmm', linkedQuote.dcCableSizeSqmm, 30],
          ['earthingCableSpec', linkedQuote.earthingCableSpec, 100],
          ['lightningArresterSpec', linkedQuote.lightningArresterSpec, 100],
          ['earthingEnclosure', linkedQuote.earthingEnclosure, 60],
          ['warrantySummary', linkedQuote.warrantySummary, 1000],
        ];
        for (const [k, v, max] of strLimits) {
          const s = clampStr(v, max);
          if (s) draftPayload[k] = s;
        }
        if (
          linkedQuote.systemType === 'On-Grid' ||
          linkedQuote.systemType === 'Hybrid' ||
          linkedQuote.systemType === 'Off-Grid'
        ) {
          draftPayload.systemType = linkedQuote.systemType;
        }
        const numFields: Array<[string, unknown]> = [
          ['capacityKw', linkedQuote.capacityKw],
          ['panelCapacityWp', linkedQuote.panelCapacityWp],
          ['numberOfPanels', linkedQuote.numberOfPanels],
          ['inverterCapacityKw', linkedQuote.inverterCapacityKw],
          ['earthingRodsCount', linkedQuote.earthingRodsCount],
          ['panelWarrantyYears', linkedQuote.panelWarrantyYears],
          ['inverterWarrantyYears', linkedQuote.inverterWarrantyYears],
        ];
        for (const [k, v] of numFields) {
          if (v !== undefined && v !== null && v !== '') {
            const n = Number(v);
            if (Number.isFinite(n) && n >= 0) draftPayload[k] = n;
          }
        }
        await addDoc(collection(db, 'invoices'), draftPayload);
      } catch (err) {
        console.warn('[receipt-draft-invoice] Could not auto-create draft invoice:', err);
      }
    }
  };

  const handleDeleteReceipt = async (id: string) => {
    if (!auth.currentUser) return;
    try {
      await deleteDoc(doc(db, 'payment_receipts', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `payment_receipts/${id}`);
    }
  };

  const handleMarkReceiptSent = async (
    r: PaymentReceipt,
    via: 'WhatsApp' | 'Email'
  ) => {
    if (!auth.currentUser) return;
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'payment_receipts', r.id), {
        sentVia: via,
        sentAt: now,
        updatedAt: now,
      });
    } catch (err) {
      setAuthError(
        `[receipt-send] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.UPDATE, `payment_receipts/${r.id}`);
    }
  };

  const nextReceiptNumber = `RCPT-${new Date().getFullYear()}-${String(
    receipts.length + 1
  ).padStart(3, '0')}`;

  const handleSaveInvoice = async (
    data: Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in with Google to issue invoices.');
    const now = new Date().toISOString();

    const optionalStrKeys = new Set([
      'leadId',
      'customerEmail',
      'customerAddress',
      'customerGstin',
      'panelBrand',
      'panelTechnology',
      'inverterBrand',
      'inverterType',
      'inverterMppt',
      'inverterPhase',
      'structureType',
      'acCableBrand',
      'acCableSizeSqmm',
      'dcCableBrand',
      'dcCableSizeSqmm',
      'earthingCableSpec',
      'lightningArresterSpec',
      'earthingEnclosure',
      'warrantySummary',
      'notes',
      'sentAt',
      'sentVia',
    ]);

    const numericKeys = new Set([
      'capacityKw',
      'panelCapacityWp',
      'numberOfPanels',
      'inverterCapacityKw',
      'earthingRodsCount',
      'panelWarrantyYears',
      'inverterWarrantyYears',
      'subtotalInr',
      'gstTotalInr',
      'totalAmountInr',
      'totalPaidInr',
    ]);

    const cleanPayload: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data)) {
      if (v === undefined || v === null) continue;
      if (k === 'systemType') {
        if (v === 'On-Grid' || v === 'Hybrid' || v === 'Off-Grid') {
          cleanPayload[k] = v;
        }
        continue;
      }
      if (optionalStrKeys.has(k) && typeof v === 'string' && v.trim() === '') {
        continue;
      }
      if (numericKeys.has(k)) {
        const num = Number(v);
        if (Number.isFinite(num) && num >= 0) {
          cleanPayload[k] = num;
        } else if (
          k === 'subtotalInr' ||
          k === 'gstTotalInr' ||
          k === 'totalAmountInr' ||
          k === 'totalPaidInr'
        ) {
          cleanPayload[k] = 0;
        }
        continue;
      }
      cleanPayload[k] = v;
    }

    cleanPayload.customerName =
      (typeof cleanPayload.customerName === 'string'
        ? cleanPayload.customerName.trim().slice(0, 120)
        : '') || 'Customer';
    cleanPayload.customerPhone =
      (typeof cleanPayload.customerPhone === 'string'
        ? cleanPayload.customerPhone.trim().slice(0, 20)
        : '') || 'N/A';
    cleanPayload.invoiceNumber =
      (typeof cleanPayload.invoiceNumber === 'string'
        ? cleanPayload.invoiceNumber.trim().slice(0, 40)
        : '') || `INV-${Date.now().toString().slice(-6)}`;
    cleanPayload.quoteNumber =
      (typeof cleanPayload.quoteNumber === 'string'
        ? cleanPayload.quoteNumber.trim().slice(0, 40)
        : '') || 'QT';
    cleanPayload.quotationId =
      (typeof cleanPayload.quotationId === 'string'
        ? cleanPayload.quotationId.trim().slice(0, 128)
        : '') || 'manual';
    cleanPayload.invoiceDate =
      (typeof cleanPayload.invoiceDate === 'string'
        ? cleanPayload.invoiceDate.trim().slice(0, 20)
        : '') || now.slice(0, 10);
    if (
      cleanPayload.status !== 'Draft' &&
      cleanPayload.status !== 'Issued' &&
      cleanPayload.status !== 'Sent'
    ) {
      cleanPayload.status = 'Draft';
    }
    cleanPayload.subtotalInr = Number(cleanPayload.subtotalInr) || 0;
    cleanPayload.gstTotalInr = Number(cleanPayload.gstTotalInr) || 0;
    cleanPayload.totalAmountInr = Number(cleanPayload.totalAmountInr) || 0;
    cleanPayload.totalPaidInr = Number(cleanPayload.totalPaidInr) || 0;

    const maxLengths: Record<string, number> = {
      invoiceNumber: 40,
      quotationId: 128,
      quoteNumber: 40,
      leadId: 128,
      customerEmail: 160,
      customerAddress: 500,
      customerGstin: 30,
      invoiceDate: 20,
      panelBrand: 80,
      panelTechnology: 60,
      inverterBrand: 80,
      inverterType: 40,
      inverterMppt: 40,
      inverterPhase: 40,
      inverterSerialNumber: 200,
      structureType: 80,
      acCableBrand: 60,
      acCableSizeSqmm: 30,
      dcCableBrand: 60,
      dcCableSizeSqmm: 30,
      earthingCableSpec: 100,
      lightningArresterSpec: 100,
      earthingEnclosure: 60,
      warrantySummary: 1000,
      notes: 2000,
      sentAt: 40,
      sentVia: 40,
    };
    for (const [k, max] of Object.entries(maxLengths)) {
      if (typeof cleanPayload[k] === 'string') {
        const trimmed = (cleanPayload[k] as string).trim().slice(0, max);
        if (optionalStrKeys.has(k) && !trimmed) {
          delete cleanPayload[k];
        } else {
          cleanPayload[k] = trimmed;
        }
      }
    }
    cleanPayload.inverterSerialNumber =
      typeof cleanPayload.inverterSerialNumber === 'string'
        ? cleanPayload.inverterSerialNumber.trim().slice(0, 200)
        : '';
    cleanPayload.panelSerialNumbers = Array.isArray(cleanPayload.panelSerialNumbers)
      ? cleanPayload.panelSerialNumbers
          .map((s) => String(s).trim())
          .filter(Boolean)
          .slice(0, 200)
      : [];
    cleanPayload.items =
      Array.isArray(cleanPayload.items) && cleanPayload.items.length > 0
        ? cleanPayload.items.slice(0, 15)
        : [
            {
              description: 'Solar PV System',
              hsnSac: '85414300',
              quantity: 1,
              unit: 'Set',
              rateInr: cleanPayload.subtotalInr,
              gstRate: 12,
              gstAmountInr: cleanPayload.gstTotalInr,
              totalInr: cleanPayload.totalAmountInr,
            },
          ];

    try {
      if (existingId) {
        delete cleanPayload.ownerId;
        delete cleanPayload.createdAt;
        await updateDoc(doc(db, 'invoices', existingId), {
          ...cleanPayload,
          updatedAt: now,
        });
      } else {
        await addDoc(collection(db, 'invoices'), {
          ...cleanPayload,
          ownerId: workspaceOwnerId || activeUser.uid,
          createdAt: now,
          updatedAt: now,
        });
      }
    } catch (err) {
      setAuthError(
        `[invoice-save] ${err instanceof Error ? err.message : String(err)} (owner=${workspaceOwnerId || activeUser.uid}, uid=${activeUser.uid}, mode=${existingId ? 'update' : 'create'}, role=${memberAccess?.roleName || 'owner'}, active=${memberAccess?.active ?? true})`
      );
      handleFirestoreError(err, OperationType.WRITE, 'invoices');
    }
  };

  const handleDeleteInvoice = async (id: string) => {
    if (!auth.currentUser) return;
    try {
      await deleteDoc(doc(db, 'invoices', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `invoices/${id}`);
    }
  };

  const handleMarkInvoiceSent = async (
    inv: Invoice,
    via: 'WhatsApp' | 'Email'
  ) => {
    if (!auth.currentUser) return;
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'invoices', inv.id), {
        status: 'Sent',
        sentVia: via,
        sentAt: now,
        updatedAt: now,
      });
    } catch (err) {
      setAuthError(
        `[invoice-send] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.UPDATE, `invoices/${inv.id}`);
    }
  };

  const nextInvoiceNumber = `INV-${new Date().getFullYear()}-${String(
    invoices.length + 1
  ).padStart(3, '0')}`;

  const handleSavePurchase = async (
    data: Omit<MaterialPurchase, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in with Google to record purchases.');

    const now = new Date().toISOString();
    try {
      if (existingId) {
        await updateDoc(doc(db, 'purchases', existingId), {
          ...data,
          updatedAt: now,
        });
      } else {
        await addDoc(collection(db, 'purchases'), {
          ...data,
          ownerId: workspaceOwnerId || activeUser.uid,
          createdAt: now,
          updatedAt: now,
        });
      }
    } catch (err) {
      setAuthError(
        `[purchase-save] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.WRITE, 'purchases');
    }
  };

  const handleDeletePurchase = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'purchases', id));
    } catch (err) {
      setAuthError(
        `[purchase-delete] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.DELETE, `purchases/${id}`);
    }
  };

  const nextPurchaseNumber = `PUR-${new Date().getFullYear()}-${String(
    purchases.length + 1
  ).padStart(3, '0')}`;

  const handleSaveVendor = async (
    data: Omit<Vendor, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ): Promise<string | void> => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in with Google to manage vendors.');

    const now = new Date().toISOString();
    try {
      if (existingId) {
        await updateDoc(doc(db, 'vendors', existingId), {
          ...data,
          updatedAt: now,
        });
        return existingId;
      } else {
        const docRef = await addDoc(collection(db, 'vendors'), {
          ...data,
          ownerId: workspaceOwnerId || activeUser.uid,
          createdAt: now,
          updatedAt: now,
        });
        return docRef.id;
      }
    } catch (err) {
      setAuthError(
        `[vendor-save] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.WRITE, 'vendors');
    }
  };

  const handleDeleteVendor = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'vendors', id));
    } catch (err) {
      setAuthError(
        `[vendor-delete] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.DELETE, `vendors/${id}`);
    }
  };

  const handleSaveTeamUser = async (
    data: Omit<TeamUser, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in with Google to manage users.');

    const now = new Date().toISOString();
    const targetOwner = workspaceOwnerId || activeUser.uid;
    const cleanEmail = data.email.trim().toLowerCase();
    try {
      let teamUserId = existingId;
      const prevUser = existingId
        ? teamUsers.find((u) => u.id === existingId)
        : undefined;

      if (existingId) {
        await updateDoc(doc(db, 'team_users', existingId), {
          ...data,
          email: cleanEmail,
          updatedAt: now,
        });
      } else {
        const ref = await addDoc(collection(db, 'team_users'), {
          ...data,
          email: cleanEmail,
          ownerId: targetOwner,
          createdAt: now,
          updatedAt: now,
        });
        teamUserId = ref.id;
      }

      if (prevUser && prevUser.email.toLowerCase() !== cleanEmail) {
        await deleteDoc(
          doc(db, 'workspace_access', prevUser.email.toLowerCase())
        ).catch(() => {});
      }

      await setDoc(doc(db, 'workspace_access', cleanEmail), {
        email: cleanEmail,
        ownerId: targetOwner,
        teamUserId: teamUserId || '',
        name: data.name,
        roleId: data.roleId,
        roleName: data.roleName,
        active: data.active,
        updatedAt: now,
      });
    } catch (err) {
      setAuthError(
        `[user-save] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.WRITE, 'team_users');
    }
  };

  const handleDeleteTeamUser = async (id: string) => {
    try {
      const target = teamUsers.find((u) => u.id === id);
      await deleteDoc(doc(db, 'team_users', id));
      if (target?.email) {
        await deleteDoc(
          doc(db, 'workspace_access', target.email.toLowerCase())
        ).catch(() => {});
      }
    } catch (err) {
      setAuthError(
        `[user-delete] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.DELETE, `team_users/${id}`);
    }
  };

  const handleSaveRole = async (
    data: Omit<UserRole, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in with Google to manage roles.');

    const now = new Date().toISOString();
    const targetOwner = workspaceOwnerId || activeUser.uid;
    try {
      if (existingId) {
        await updateDoc(doc(db, 'roles', existingId), {
          ...data,
          updatedAt: now,
        });
        // Sync updated roleName on any team users using this role
        const affected = teamUsers.filter(
          (u) => u.roleId === existingId && u.roleName !== data.name
        );
        for (const u of affected) {
          await updateDoc(doc(db, 'team_users', u.id), {
            roleName: data.name,
            updatedAt: now,
          });
          await setDoc(
            doc(db, 'workspace_access', u.email.toLowerCase()),
            {
              email: u.email.toLowerCase(),
              ownerId: targetOwner,
              teamUserId: u.id,
              name: u.name,
              roleId: u.roleId,
              roleName: data.name,
              active: u.active,
              updatedAt: now,
            },
            { merge: true }
          );
        }
      } else {
        await addDoc(collection(db, 'roles'), {
          ...data,
          ownerId: targetOwner,
          createdAt: now,
          updatedAt: now,
        });
      }
    } catch (err) {
      setAuthError(
        `[role-save] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.WRITE, 'roles');
    }
  };

  const handleDeleteRole = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'roles', id));
      if (previewRoleId === id) setPreviewRoleId(null);
    } catch (err) {
      setAuthError(
        `[role-delete] ${err instanceof Error ? err.message : String(err)}`
      );
      handleFirestoreError(err, OperationType.DELETE, `roles/${id}`);
    }
  };

  const previewRole = previewRoleId
    ? roles.find((r) => r.id === previewRoleId) || null
    : null;

  const handleSaveStaffProfile = async (
    staff: TeamUser,
    data: {
      weeklyOffDays: WeekdayName[];
      monthlySalaryInr: number;
      bankAccount?: string;
      upiId?: string;
      notes?: string;
    }
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in to save staff settings.');
    const ownerId = workspaceOwnerId || activeUser.uid;
    const now = new Date().toISOString();
    const docId = `${ownerId}_${staff.id}`;
    const existing = staffProfiles.find((p) => p.userId === staff.id);
    const payload: Record<string, unknown> = {
      ownerId,
      userId: staff.id,
      userName: staff.name.slice(0, 120),
      weeklyOffDays: data.weeklyOffDays.slice(0, 7),
      monthlySalaryInr: Math.max(0, Number(data.monthlySalaryInr) || 0),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    if (data.bankAccount?.trim()) payload.bankAccount = data.bankAccount.trim().slice(0, 120);
    if (data.upiId?.trim()) payload.upiId = data.upiId.trim().slice(0, 120);
    if (data.notes?.trim()) payload.notes = data.notes.trim().slice(0, 1000);
    try {
      await setDoc(doc(db, 'staff_profiles', existing?.id || docId), payload);
    } catch (err) {
      setAuthError(`[staff-profile-save] ${err instanceof Error ? err.message : String(err)}`);
      handleFirestoreError(err, OperationType.WRITE, `staff_profiles/${existing?.id || docId}`);
      throw err;
    }
  };

  const handleSaveAttendance = async (
    staff: TeamUser,
    date: string,
    data: {
      status: AttendanceStatus;
      checkIn?: string;
      checkOut?: string;
      checkInLocation?: GpsLocation;
      checkOutLocation?: GpsLocation;
      notes?: string;
    }
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in to mark attendance.');
    const ownerId = workspaceOwnerId || activeUser.uid;
    const now = new Date().toISOString();
    const docId = `${ownerId}_${staff.id}_${date}`;
    const existing = attendanceRecords.find(
      (r) => r.userId === staff.id && r.date === date
    );
    const payload: Record<string, unknown> = {
      ownerId,
      userId: staff.id,
      userName: staff.name.slice(0, 120),
      date,
      status: data.status,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    if (data.checkIn?.trim()) payload.checkIn = data.checkIn.trim().slice(0, 20);
    if (data.checkOut?.trim()) payload.checkOut = data.checkOut.trim().slice(0, 20);
    const inLoc = data.checkInLocation || existing?.checkInLocation;
    const outLoc = data.checkOutLocation || existing?.checkOutLocation;
    if (inLoc) {
      payload.checkInLocation = {
        lat: Number(inLoc.lat),
        lng: Number(inLoc.lng),
        ...(typeof inLoc.accuracyMeters === 'number'
          ? { accuracyMeters: Math.max(0, Math.round(inLoc.accuracyMeters)) }
          : {}),
      };
    }
    if (outLoc) {
      payload.checkOutLocation = {
        lat: Number(outLoc.lat),
        lng: Number(outLoc.lng),
        ...(typeof outLoc.accuracyMeters === 'number'
          ? { accuracyMeters: Math.max(0, Math.round(outLoc.accuracyMeters)) }
          : {}),
      };
    }
    if (data.notes?.trim()) payload.notes = data.notes.trim().slice(0, 500);
    try {
      await setDoc(doc(db, 'attendance_records', existing?.id || docId), payload);
    } catch (err) {
      setAuthError(`[attendance-save] ${err instanceof Error ? err.message : String(err)}`);
      handleFirestoreError(err, OperationType.WRITE, `attendance_records/${existing?.id || docId}`);
      throw err;
    }
  };

  const handleSavePayroll = async (
    data: Omit<PayrollRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in to save payroll.');
    const ownerId = workspaceOwnerId || activeUser.uid;
    const now = new Date().toISOString();
    const docId = existingId || `${ownerId}_${data.userId}_${data.month}`;
    const existing = payrollRecords.find(
      (p) => p.id === existingId || (p.userId === data.userId && p.month === data.month)
    );
    const payload: Record<string, unknown> = {
      ownerId,
      userId: data.userId,
      userName: data.userName.slice(0, 120),
      roleName: data.roleName.slice(0, 80),
      month: data.month,
      daysInMonth: Math.max(0, Math.min(31, Number(data.daysInMonth) || 0)),
      presentDays: Math.max(0, Math.min(31, Number(data.presentDays) || 0)),
      halfDays: Math.max(0, Math.min(31, Number(data.halfDays) || 0)),
      leaveDays: Math.max(0, Math.min(31, Number(data.leaveDays) || 0)),
      weeklyOffDays: Math.max(0, Math.min(31, Number(data.weeklyOffDays) || 0)),
      absentDays: Math.max(0, Math.min(31, Number(data.absentDays) || 0)),
      paidDays: Math.max(0, Math.min(31, Number(data.paidDays) || 0)),
      monthlySalaryInr: Math.max(0, Number(data.monthlySalaryInr) || 0),
      earnedSalaryInr: Math.max(0, Number(data.earnedSalaryInr) || 0),
      incentiveInr: Math.max(0, Number(data.incentiveInr) || 0),
      deductionInr: Math.max(0, Number(data.deductionInr) || 0),
      netPayableInr: Math.max(0, Number(data.netPayableInr) || 0),
      status: data.status,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    if (data.paymentMode) payload.paymentMode = data.paymentMode;
    if (data.paidDate?.trim()) payload.paidDate = data.paidDate.trim().slice(0, 20);
    if (data.notes?.trim()) payload.notes = data.notes.trim().slice(0, 1000);
    try {
      await setDoc(doc(db, 'payroll_records', existing?.id || docId), payload);
    } catch (err) {
      setAuthError(`[payroll-save] ${err instanceof Error ? err.message : String(err)}`);
      handleFirestoreError(err, OperationType.WRITE, `payroll_records/${existing?.id || docId}`);
      throw err;
    }
  };

  const isLeaveApprover =
    !memberAccess ||
    (memberAccess.roleName.trim().toLowerCase() === 'administrator' &&
      (roles.find((r) => r.id === memberAccess.roleId)?.permissions?.attendance
        ?.edit ??
        true));

  const resolvedCurrentStaff: TeamUser | null =
    teamUsers.find(
      (u) =>
        (memberAccess?.teamUserId && u.id === memberAccess.teamUserId) ||
        (user?.email && u.email.toLowerCase() === user.email.toLowerCase())
    ) ||
    (user
      ? {
          id: memberAccess?.teamUserId || user.uid,
          ownerId: workspaceOwnerId || user.uid,
          name: memberAccess?.name || user.displayName || user.email || 'Admin',
          email: user.email || '',
          roleId: memberAccess?.roleId || 'admin',
          roleName: memberAccess?.roleName || 'Administrator',
          active: true,
          createdAt: '',
          updatedAt: '',
        }
      : null);

  const handleApplyLeave = async (
    data: Omit<
      LeaveRequest,
      | 'id'
      | 'ownerId'
      | 'status'
      | 'autoApproveAt'
      | 'reviewedBy'
      | 'reviewedAt'
      | 'reviewNotes'
      | 'createdAt'
      | 'updatedAt'
    >
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in to apply for leave.');
    const ownerId = workspaceOwnerId || activeUser.uid;
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const autoApproveAt = new Date(
      nowMs + LEAVE_AUTO_APPROVE_DAYS * 24 * 60 * 60 * 1000
    ).toISOString();
    const docId = `${ownerId}_${data.userId}_${data.startDate}_${nowMs}`;
    const payload: Record<string, unknown> = {
      ownerId,
      userId: data.userId,
      userName: data.userName.slice(0, 120),
      roleName: data.roleName.slice(0, 80),
      startDate: data.startDate.slice(0, 10),
      endDate: data.endDate.slice(0, 10),
      daysCount: Math.max(1, Math.min(31, Number(data.daysCount) || 1)),
      isPaidLeave: Boolean(data.isPaidLeave),
      paidDaysUsed: Math.max(
        0,
        Math.min(
          Math.max(1, Math.min(31, Number(data.daysCount) || 1)),
          Number(data.paidDaysUsed) || 0
        )
      ),
      reason: data.reason.trim().slice(0, 1000),
      status: 'Pending',
      autoApproveAt,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await setDoc(doc(db, 'leave_requests', docId), payload);
    } catch (err) {
      setAuthError(`[leave-apply] ${err instanceof Error ? err.message : String(err)}`);
      handleFirestoreError(err, OperationType.WRITE, `leave_requests/${docId}`);
      throw err;
    }
  };

  const handleReviewLeave = async (
    leave: LeaveRequest,
    decision: 'Approved' | 'Rejected',
    reviewNotes?: string,
    reviewerLabel?: string
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in to review leave requests.');
    const now = new Date().toISOString();
    const reviewer =
      reviewerLabel ||
      (memberAccess?.name ? `Administrator ${memberAccess.name}` : 'Administrator Balachandar');
    const payload: Record<string, unknown> = {
      ownerId: leave.ownerId,
      userId: leave.userId,
      userName: leave.userName,
      roleName: leave.roleName,
      startDate: leave.startDate,
      endDate: leave.endDate,
      daysCount: leave.daysCount,
      isPaidLeave: leave.isPaidLeave,
      paidDaysUsed: leave.paidDaysUsed,
      reason: leave.reason,
      status: decision,
      autoApproveAt: leave.autoApproveAt,
      reviewedBy: reviewer.slice(0, 120),
      reviewedAt: now,
      createdAt: leave.createdAt,
      updatedAt: now,
    };
    if (reviewNotes?.trim()) {
      payload.reviewNotes = reviewNotes.trim().slice(0, 500);
    }
    try {
      await setDoc(doc(db, 'leave_requests', leave.id), payload);
      if (decision === 'Approved') {
        const holidayDates = new Set(holidays.map((h) => h.date));
        const profile = staffProfiles.find((p) => p.userId === leave.userId);
        const weeklyOffs: WeekdayName[] = profile?.weeklyOffDays || ['Sunday'];

        const [sy, sm, sd] = leave.startDate.split('-').map(Number);
        const [ey, em, ed] = leave.endDate.split('-').map(Number);
        const cur = new Date(sy, (sm || 1) - 1, sd || 1);
        const end = new Date(ey, (em || 1) - 1, ed || 1);

        let paidRemaining = leave.isPaidLeave ? leave.paidDaysUsed : 0;
        const staffObj: TeamUser = teamUsers.find((u) => u.id === leave.userId) || {
          id: leave.userId,
          ownerId: leave.ownerId,
          name: leave.userName,
          email: '',
          roleId: '',
          roleName: leave.roleName,
          active: true,
          createdAt: leave.createdAt,
          updatedAt: now,
        };

        while (cur <= end) {
          const dateStr = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(
            2,
            '0'
          )}-${String(cur.getDate()).padStart(2, '0')}`;
          const weekday = WEEKDAY_NAMES[cur.getDay()];
          if (!holidayDates.has(dateStr) && !weeklyOffs.includes(weekday)) {
            const isPaidDay = paidRemaining > 0;
            if (isPaidDay) paidRemaining--;
            await handleSaveAttendance(staffObj, dateStr, {
              status: isPaidDay ? 'Leave' : 'Absent',
              notes: isPaidDay
                ? `Approved Paid Leave (${reviewer}): ${leave.reason}`
                : `Approved Unpaid Leave / LOP (${reviewer}): ${leave.reason}`,
            });
          }
          cur.setDate(cur.getDate() + 1);
        }
      }
    } catch (err) {
      setAuthError(`[leave-review] ${err instanceof Error ? err.message : String(err)}`);
      handleFirestoreError(err, OperationType.WRITE, `leave_requests/${leave.id}`);
      throw err;
    }
  };

  const handleDeleteLeave = async (id: string) => {
    if (!auth.currentUser) return;
    try {
      await deleteDoc(doc(db, 'leave_requests', id));
    } catch (err) {
      setAuthError(`[leave-delete] ${err instanceof Error ? err.message : String(err)}`);
      handleFirestoreError(err, OperationType.DELETE, `leave_requests/${id}`);
      throw err;
    }
  };

  useEffect(() => {
    if (!isLeaveApprover || leaveRequests.length === 0) return;
    const overdue = leaveRequests.filter(
      (req) => isLeaveAutoApproved(req) && !autoApprovedLeaveIdsRef.current.has(req.id)
    );
    if (overdue.length === 0) return;
    overdue.forEach((req) => {
      autoApprovedLeaveIdsRef.current.add(req.id);
      void handleReviewLeave(
        req,
        'Approved',
        'Auto-approved after 3 days with no approval or rejection.',
        'Auto-Approved (3-Day SLA)'
      ).catch(() => {
        autoApprovedLeaveIdsRef.current.delete(req.id);
      });
    });
  }, [isLeaveApprover, leaveRequests]);

  const handleSaveExpense = async (
    data: Omit<MiscExpense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in to save expenses.');
    const ownerId = workspaceOwnerId || activeUser.uid;
    const now = new Date().toISOString();
    const existing = existingId
      ? miscExpenses.find((e) => e.id === existingId)
      : undefined;
    const payload: Record<string, unknown> = {
      ownerId,
      expenseNumber: data.expenseNumber.slice(0, 40),
      expenseDate: data.expenseDate.slice(0, 10),
      category: data.category,
      description: data.description.slice(0, 500),
      amountInr: Math.max(0, Number(data.amountInr) || 0),
      paymentMode: data.paymentMode,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    if (data.paidBy?.trim()) payload.paidBy = data.paidBy.trim().slice(0, 120);
    if (data.leadId?.trim()) payload.leadId = data.leadId.trim().slice(0, 128);
    if (data.customerName?.trim()) payload.customerName = data.customerName.trim().slice(0, 120);
    if (data.referenceNumber?.trim()) payload.referenceNumber = data.referenceNumber.trim().slice(0, 80);
    if (data.notes?.trim()) payload.notes = data.notes.trim().slice(0, 1000);
    try {
      if (existingId) {
        await updateDoc(doc(db, 'misc_expenses', existingId), payload);
      } else {
        await addDoc(collection(db, 'misc_expenses'), payload);
      }
    } catch (err) {
      setAuthError(`[expense-save] ${err instanceof Error ? err.message : String(err)}`);
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, existingId ? `misc_expenses/${existingId}` : 'misc_expenses');
      throw err;
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!auth.currentUser) return;
    try {
      await deleteDoc(doc(db, 'misc_expenses', id));
    } catch (err) {
      setAuthError(`[expense-delete] ${err instanceof Error ? err.message : String(err)}`);
      handleFirestoreError(err, OperationType.DELETE, `misc_expenses/${id}`);
    }
  };

  const handleSaveMetaIntegration = async (
    data: Omit<MetaIntegration, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) throw new Error('Sign in to save Meta Lead Ads settings.');
    const ownerId = workspaceOwnerId || activeUser.uid;
    const now = new Date().toISOString();
    const docId = existingId || `${ownerId}_${data.formId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const existing = metaIntegrations.find((m) => m.id === docId || m.id === existingId);
    const payload: Record<string, unknown> = {
      ownerId,
      pageId: data.pageId.slice(0, 128),
      pageName: data.pageName.slice(0, 160),
      formId: data.formId.slice(0, 128),
      formName: data.formName.slice(0, 200),
      verifyToken: data.verifyToken.slice(0, 128),
      defaultStageId: data.defaultStageId.slice(0, 128),
      defaultPriority: data.defaultPriority,
      autoSyncEnabled: Boolean(data.autoSyncEnabled),
      fieldMappings: (data.fieldMappings || []).slice(0, 40),
      syncedLeadIds: (data.syncedLeadIds || existing?.syncedLeadIds || []).slice(-500),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    if (data.accessToken?.trim()) {
      payload.accessToken = data.accessToken.trim().slice(0, 512);
    }
    if (data.lastSyncedAt) {
      payload.lastSyncedAt = data.lastSyncedAt;
    }
    await setDoc(doc(db, 'meta_integrations', docId), payload);
    return docId;
  };

  const handleDeleteMetaIntegration = async (id: string) => {
    if (!auth.currentUser) return;
    await deleteDoc(doc(db, 'meta_integrations', id));
  };

  const handleImportMetaLeads = async (
    integration: MetaIntegration,
    rawLeads: MetaRawLead[]
  ): Promise<number> => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return 0;
    const existingIds = new Set(integration.syncedLeadIds || []);
    const newLeads = rawLeads.filter((r) => r?.id && !existingIds.has(r.id));
    if (newLeads.length === 0) return 0;

    let importedCount = 0;
    const addedIds: string[] = [];
    for (const raw of newLeads) {
      const mapped = mapMetaRawLeadToSolarLead(raw, integration);
      await handleSaveLead(mapped);
      addedIds.push(raw.id);
      importedCount++;
    }

    const now = new Date().toISOString();
    const updatedSyncedIds = [...existingIds, ...addedIds].slice(-500);
    await updateDoc(doc(db, 'meta_integrations', integration.id), {
      syncedLeadIds: updatedSyncedIds,
      lastSyncedAt: now,
      updatedAt: now,
    });
    return importedCount;
  };

  // Register active Meta configs with backend & poll instant webhook/leads every 25s
  useEffect(() => {
    if (!isLeaveApprover || metaIntegrations.length === 0) return;

    metaIntegrations.forEach((intg) => {
      void fetch('/api/meta/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verifyToken: intg.verifyToken,
          formId: intg.formId,
          pageId: intg.pageId,
          accessToken: intg.accessToken || undefined,
        }),
      }).catch(() => {});
    });

    const pollMeta = async () => {
      try {
        const whRes = await fetch('/api/meta/webhook/events');
        if (whRes.ok) {
          const whJson = await whRes.json();
          const whLeads: Array<MetaRawLead & { integrationId?: string }> =
            whJson.leads || [];
          if (whLeads.length > 0) {
            const ackIds: string[] = [];
            for (const intg of metaIntegrations) {
              const matching = whLeads.filter(
                (l) =>
                  (l.integrationId && l.integrationId === intg.id) ||
                  (!l.integrationId && (!l.formId || l.formId === intg.formId))
              );
              if (matching.length > 0) {
                await handleImportMetaLeads(intg, matching);
                ackIds.push(...matching.map((m) => m.id));
              }
            }
            if (ackIds.length > 0) {
              await fetch('/api/meta/webhook/ack', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: ackIds }),
              }).catch(() => {});
            }
          }
        }

        for (const intg of metaIntegrations) {
          if (!intg.autoSyncEnabled || intg.pageId === 'webhook') continue;
          const res = await fetch('/api/meta/leads', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              formId: intg.formId,
              accessToken: intg.accessToken || undefined,
              limit: 20,
            }),
          });
          if (res.ok) {
            const json = await res.json();
            const rawLeads: MetaRawLead[] = json.leads || [];
            if (rawLeads.length > 0) {
              await handleImportMetaLeads(intg, rawLeads);
            }
          }
        }
      } catch {
        // Silent background poll retry on next interval
      }
    };

    void pollMeta();
    const timer = setInterval(pollMeta, 25000);
    return () => clearInterval(timer);
  }, [isLeaveApprover, metaIntegrations]);

  const memberRole = memberAccess
    ? roles.find((r) => r.id === memberAccess.roleId) || null
    : null;

  const rawPermissions: RolePermissions = previewRole
    ? previewRole.permissions
    : memberRole
      ? memberRole.permissions
      : FULL_ADMIN_PERMISSIONS;

  const effectivePermissions: RolePermissions = {
    ...rawPermissions,
    expenses: rawPermissions.expenses || rawPermissions.purchases,
    attendance: rawPermissions.attendance || {
      visible: true,
      read: true,
      create: false,
      edit: false,
      delete: false,
    },
  };

  useEffect(() => {
    if (activeModule !== 'dashboard') {
      const permKey =
        activeModule === 'payslips'
          ? 'attendance'
          : activeModule === 'meta_leads'
          ? 'pipeline'
          : activeModule === 'gst_pnl'
          ? 'invoices'
          : activeModule;
      if (!effectivePermissions[permKey]?.visible) {
        const order: ActiveModule[] = [
          'dashboard',
          'pipeline',
          'calendar',
          'quotations',
          'meta_leads',
          'receipts',
          'invoices',
          'purchases',
          'expenses',
          'gst_pnl',
          'attendance',
          'payslips',
          'users',
        ];
        const firstVisible = order.find(
          (m) =>
            m === 'dashboard' ||
            effectivePermissions[
              m === 'payslips'
                ? 'attendance'
                : m === 'meta_leads'
                ? 'pipeline'
                : m === 'gst_pnl'
                ? 'invoices'
                : m
            ]?.visible
        );
        if (firstVisible) {
          setActiveModule(firstVisible);
        }
      }
    }
  }, [activeModule, effectivePermissions]);

  const standaloneUrl = (() => {
    const u = new URL(window.location.href);
    if (u.hostname === '127.0.0.1') u.hostname = 'localhost';
    return u.toString();
  })();

  const displayedStages: PipelineStage[] =
    stages.length > 0
      ? stages
      : DEFAULT_PIPELINE_STAGES.map((st, idx) => ({
          id: `preview-${idx}`,
          ownerId: '',
          name: st.name,
          order: idx,
          color: st.color,
          createdAt: '',
          updatedAt: '',
        }));

  const mobileScreenTitle: Record<ActiveModule, string> = {
    dashboard: 'Dashboard',
    pipeline: 'Leads',
    calendar: 'Site Survey',
    quotations: 'Quotations',
    meta_leads: 'Meta Lead Ads',
    receipts: 'Receipts',
    invoices: 'Invoices',
    purchases: 'Purchases',
    expenses: 'Misc. Expenses',
    gst_pnl: 'GST & P&L',
    attendance: 'Attendance & Payroll',
    payslips: 'Payslips',
    users: 'Staffs & Roles',
  };

  const isSalesActive =
    activeModule === 'pipeline' ||
    activeModule === 'calendar' ||
    activeModule === 'quotations' ||
    activeModule === 'meta_leads';
  const isAccountsActive =
    activeModule === 'receipts' ||
    activeModule === 'invoices' ||
    activeModule === 'purchases' ||
    activeModule === 'expenses' ||
    activeModule === 'gst_pnl';
  const isHrActive =
    activeModule === 'attendance' ||
    activeModule === 'payslips' ||
    activeModule === 'users';

  const hasSalesVisible =
    effectivePermissions.pipeline.visible ||
    effectivePermissions.calendar.visible ||
    effectivePermissions.quotations.visible;
  const hasAccountsVisible =
    effectivePermissions.receipts.visible ||
    effectivePermissions.invoices.visible ||
    effectivePermissions.purchases.visible ||
    effectivePermissions.expenses.visible;
  const hasHrVisible =
    effectivePermissions.attendance.visible ||
    effectivePermissions.users.visible;

  if (!authReady) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-slate-50 px-4">
        <img
          src="/rgp-solar-crm-logo.png"
          alt="RGP Solar CRM"
          className="h-16 w-auto object-contain animate-pulse"
        />
        <p className="mt-3 text-xs font-medium text-slate-500">
          Loading RGP Solar CRM...
        </p>
      </div>
    );
  }

  if (user && accessDisabled) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-lg">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Workspace Access Disabled
          </h2>
          <p className="mt-1.5 text-xs text-slate-500">
            Your account (<strong>{user.email}</strong>) is currently hidden or disabled by the workspace Administrator.
          </p>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <SignInScreen
        onGoogleSignIn={ensureSignedIn}
        authError={authError}
        needsBrowserOpen={needsBrowserOpen}
        standaloneUrl={standaloneUrl}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-24 md:pb-6">
      {/* Native Mobile Top App Bar (< md) */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md md:hidden pt-[env(safe-area-inset-top)]">
        <div className="flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/rgp-solar-crm-logo.png"
              alt="RGP Solar CRM"
              className="h-10 w-auto shrink-0 object-contain"
            />
            <div className="min-w-0 border-l border-slate-200 pl-2.5">
              <h1 className="truncate text-sm font-bold leading-tight text-slate-900">
                {mobileScreenTitle[activeModule]}
              </h1>
              <p className="text-[10px] font-medium text-slate-500">
                RGP Solar CRM
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {effectivePermissions.users.visible && (
              <button
                type="button"
                onClick={() => setActiveModule('users')}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition active:scale-95 ${
                  activeModule === 'users'
                    ? 'border-amber-500 bg-amber-50 text-amber-700'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
                title="Users & Roles"
              >
                <Users className="h-3.5 w-3.5" />
              </button>
            )}
            {user && (
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 active:scale-95 transition"
                title={`Signed in as ${user.displayName || user.email} — Tap to sign out`}
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Native Segmented Switcher for Sales (Leads / Site Survey / Quotations) on Mobile */}
        {isSalesActive && (
          <div className="px-4 pb-2.5">
            <div className="flex rounded-xl bg-slate-100 p-1 gap-1">
              {effectivePermissions.pipeline.visible && (
                <button
                  type="button"
                  onClick={() => setActiveModule('pipeline')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    activeModule === 'pipeline'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <Kanban className="h-3.5 w-3.5" />
                  Leads ({leads.length})
                </button>
              )}
              {effectivePermissions.calendar.visible && (
                <button
                  type="button"
                  onClick={() => setActiveModule('calendar')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    activeModule === 'calendar'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" />
                  Survey ({surveys.length})
                </button>
              )}
              {effectivePermissions.quotations.visible && (
                <button
                  type="button"
                  onClick={() => setActiveModule('quotations')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    activeModule === 'quotations'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Quotes ({quotations.length})
                </button>
              )}
              {isLeaveApprover && effectivePermissions.pipeline.visible && (
                <button
                  type="button"
                  onClick={() => setActiveModule('meta_leads')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    activeModule === 'meta_leads'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Meta Ads
                </button>
              )}
            </div>
          </div>
        )}

        {/* Native Segmented Switcher for Accounts (Receipts / Invoices / Purchases) on Mobile */}
        {isAccountsActive && (
          <div className="px-4 pb-2.5">
            <div className="flex rounded-xl bg-slate-100 p-1 gap-1">
              {effectivePermissions.receipts.visible && (
                <button
                  type="button"
                  onClick={() => setActiveModule('receipts')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    activeModule === 'receipts'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <Receipt className="h-3.5 w-3.5" />
                  Receipts ({receipts.length})
                </button>
              )}
              {effectivePermissions.invoices.visible && (
                <button
                  type="button"
                  onClick={() => setActiveModule('invoices')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    activeModule === 'invoices'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <FileCheck2 className="h-3.5 w-3.5" />
                  Invoices ({invoices.length})
                </button>
              )}
              {effectivePermissions.purchases.visible && (
                <button
                  type="button"
                  onClick={() => setActiveModule('purchases')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                    activeModule === 'purchases'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  Purchase ({purchases.length})
                </button>
              )}
              {effectivePermissions.expenses.visible && (
                <button
                  type="button"
                  onClick={() => setActiveModule('expenses')}
                  className={`flex flex-1 shrink-0 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                    activeModule === 'expenses'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <IndianRupee className="h-3.5 w-3.5" />
                  Expenses ({miscExpenses.length})
                </button>
              )}
              {effectivePermissions.invoices.visible && (
                <button
                  type="button"
                  onClick={() => setActiveModule('gst_pnl')}
                  className={`flex flex-1 shrink-0 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                    activeModule === 'gst_pnl'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  GST &amp; P&amp;L
                </button>
              )}
            </div>
          </div>
        )}

        {/* Native Segmented Switcher for HR & Payroll (Attendance / Payslips / Staffs) on Mobile */}
        {isHrActive && (
          <div className="px-4 pb-2.5">
            <div className="flex rounded-xl bg-slate-100 p-1 gap-1">
              {effectivePermissions.attendance.visible && (
                <button
                  type="button"
                  onClick={() => setActiveModule('attendance')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    activeModule === 'attendance'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <CalendarCheck className="h-3.5 w-3.5" />
                  Attendance
                </button>
              )}
              {effectivePermissions.attendance.visible && (
                <button
                  type="button"
                  onClick={() => setActiveModule('payslips')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    activeModule === 'payslips'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Payslips
                </button>
              )}
              {effectivePermissions.users.visible && (
                <button
                  type="button"
                  onClick={() => setActiveModule('users')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    activeModule === 'users'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  Staffs ({teamUsers.length})
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Desktop Website Top Navigation (md+) */}
      <header className="sticky top-0 z-30 hidden border-b border-slate-200 bg-white/95 backdrop-blur-md md:block">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-6 px-6 py-2.5">
          <div className="flex items-center gap-8">
            <button
              type="button"
              onClick={() => {
                setActiveModule('dashboard');
                setOpenMenu(null);
              }}
              className="flex items-center text-left focus:outline-none"
              title="RGP Solar CRM — Dashboard"
            >
              <img
                src="/rgp-solar-crm-logo.png"
                alt="RGP Solar CRM"
                className="h-12 w-auto object-contain"
              />
            </button>

            <nav ref={navRef} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setActiveModule('dashboard');
                  setOpenMenu(null);
                }}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                  activeModule === 'dashboard'
                    ? 'bg-amber-50 text-amber-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </button>

              {hasSalesVisible && (
                <div
                  className="relative"
                  onMouseEnter={() => setOpenMenu('sales')}
                  onMouseLeave={() => setOpenMenu((cur) => (cur === 'sales' ? null : cur))}
                >
                  <button
                    type="button"
                    aria-expanded={openMenu === 'sales'}
                    onClick={() =>
                      setOpenMenu((cur) => (cur === 'sales' ? null : 'sales'))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                      isSalesActive
                        ? 'bg-amber-50 text-amber-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Briefcase className="h-4 w-4" />
                    Sales
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        openMenu === 'sales' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openMenu === 'sales' && (
                    <div className="absolute left-0 top-full z-50 w-56 pt-1.5">
                      <div className="rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                        {effectivePermissions.pipeline.visible && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule('pipeline');
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                              activeModule === 'pipeline'
                                ? 'bg-amber-50 text-amber-700 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <Kanban className="h-4 w-4" />
                              Leads
                            </span>
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                              {leads.length}
                            </span>
                          </button>
                        )}
                        {effectivePermissions.calendar.visible && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule('calendar');
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                              activeModule === 'calendar'
                                ? 'bg-amber-50 text-amber-700 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <Calendar className="h-4 w-4" />
                              Site Survey
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                              {surveys.length}
                            </span>
                          </button>
                        )}
                        {effectivePermissions.quotations.visible && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule('quotations');
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                              activeModule === 'quotations'
                                ? 'bg-amber-50 text-amber-700 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <FileText className="h-4 w-4" />
                              Quotations
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                              {quotations.length}
                            </span>
                          </button>
                        )}
                        {isLeaveApprover && effectivePermissions.pipeline.visible && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule('meta_leads');
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                              activeModule === 'meta_leads'
                                ? 'bg-amber-50 text-amber-700 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <Link2 className="h-4 w-4 text-blue-600" />
                              Meta Lead Ads
                            </span>
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-800">
                              {metaIntegrations.length}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {hasAccountsVisible && (
                <div
                  className="relative"
                  onMouseEnter={() => setOpenMenu('accounts')}
                  onMouseLeave={() =>
                    setOpenMenu((cur) => (cur === 'accounts' ? null : cur))
                  }
                >
                  <button
                    type="button"
                    aria-expanded={openMenu === 'accounts'}
                    onClick={() =>
                      setOpenMenu((cur) => (cur === 'accounts' ? null : 'accounts'))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                      isAccountsActive
                        ? 'bg-amber-50 text-amber-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Wallet className="h-4 w-4" />
                    Accounts
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        openMenu === 'accounts' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openMenu === 'accounts' && (
                    <div className="absolute left-0 top-full z-50 w-56 pt-1.5">
                      <div className="rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                        {effectivePermissions.receipts.visible && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule('receipts');
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                              activeModule === 'receipts'
                                ? 'bg-amber-50 text-amber-700 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <Receipt className="h-4 w-4" />
                              Receipts
                            </span>
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                              {receipts.length}
                            </span>
                          </button>
                        )}
                        {effectivePermissions.invoices.visible && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule('invoices');
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                              activeModule === 'invoices'
                                ? 'bg-amber-50 text-amber-700 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <FileCheck2 className="h-4 w-4" />
                              Invoices
                            </span>
                            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                              {invoices.length}
                            </span>
                          </button>
                        )}
                        {effectivePermissions.purchases.visible && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule('purchases');
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                              activeModule === 'purchases'
                                ? 'bg-amber-50 text-amber-700 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <ShoppingCart className="h-4 w-4" />
                              Purchases
                            </span>
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                              {purchases.length}
                            </span>
                          </button>
                        )}
                        {effectivePermissions.expenses.visible && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule('expenses');
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                              activeModule === 'expenses'
                                ? 'bg-amber-50 text-amber-700 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <IndianRupee className="h-4 w-4" />
                              Misc. Expenses
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                              {miscExpenses.length}
                            </span>
                          </button>
                        )}
                        {effectivePermissions.invoices.visible && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule('gst_pnl');
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                              activeModule === 'gst_pnl'
                                ? 'bg-amber-50 text-amber-700 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <FileSpreadsheet className="h-4 w-4" />
                              GST &amp; P&amp;L Statement
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {hasHrVisible && (
                <div
                  className="relative"
                  onMouseEnter={() => setOpenMenu('hr')}
                  onMouseLeave={() =>
                    setOpenMenu((cur) => (cur === 'hr' ? null : cur))
                  }
                >
                  <button
                    type="button"
                    aria-expanded={openMenu === 'hr'}
                    onClick={() =>
                      setOpenMenu((cur) => (cur === 'hr' ? null : 'hr'))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                      isHrActive
                        ? 'bg-amber-50 text-amber-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Users className="h-4 w-4" />
                    HR &amp; Payroll
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        openMenu === 'hr' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openMenu === 'hr' && (
                    <div className="absolute left-0 top-full z-50 w-56 pt-1.5">
                      <div className="rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                        {effectivePermissions.attendance.visible && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule('attendance');
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                              activeModule === 'attendance'
                                ? 'bg-amber-50 text-amber-700 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <CalendarCheck className="h-4 w-4" />
                              Attendance
                            </span>
                          </button>
                        )}
                        {effectivePermissions.attendance.visible && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule('payslips');
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                              activeModule === 'payslips'
                                ? 'bg-amber-50 text-amber-700 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <FileText className="h-4 w-4" />
                              Payslips
                            </span>
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                              {payrollRecords.length}
                            </span>
                          </button>
                        )}
                        {effectivePermissions.users.visible && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule('users');
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                              activeModule === 'users'
                                ? 'bg-amber-50 text-amber-700 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <Users className="h-4 w-4" />
                              Staffs
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                              {teamUsers.length}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {authReady && !user && (
              <button
                type="button"
                onClick={ensureSignedIn}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <LogIn className="h-4 w-4" />
                Sign in with Google
              </button>
            )}
            {user && (
              <div className="flex items-center gap-2.5">
                <div className="text-right">
                  <div className="text-xs font-semibold text-slate-800">
                    {user.displayName || 'Signed In'}
                  </div>
                  <div className="text-[11px] text-slate-500">{user.email}</div>
                </div>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  title="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1600px] px-3 py-3 md:px-6 md:py-5 space-y-3 md:space-y-4">
        {previewRole && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs text-indigo-900">
            <div>
              Previewing CRM as role: <strong>{previewRole.name}</strong> — hidden modules are removed from navigation.
            </div>
            <button
              type="button"
              onClick={() => setPreviewRoleId(null)}
              className="rounded-lg bg-indigo-600 px-3 py-1 font-semibold text-white hover:bg-indigo-700"
            >
              Exit Role Preview
            </button>
          </div>
        )}
        {authError && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>{authError}</span>
            </div>
            {needsBrowserOpen && (
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Open in Browser to Sign In
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}

        {authReady && !user && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-2xs">
            <span>
              Sign in with Google to save solar leads, site survey appointments,
              quotations, and custom pipeline stages to your workspace.
            </span>
            <button
              type="button"
              onClick={ensureSignedIn}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign in with Google
            </button>
          </div>
        )}

        {activeModule === 'dashboard' && (
          <DashboardView
            stages={displayedStages}
            leads={leads}
            surveys={surveys}
            quotations={quotations}
            receipts={receipts}
            invoices={invoices}
            purchases={purchases}
            expenses={miscExpenses}
            payrollRecords={payrollRecords}
            attendanceRecords={attendanceRecords}
            isPayrollAdmin={isLeaveApprover}
            currentStaff={
              teamUsers.find(
                (u) =>
                  (memberAccess?.teamUserId && u.id === memberAccess.teamUserId) ||
                  (user?.email && u.email.toLowerCase() === user.email.toLowerCase())
              ) ||
              (user
                ? {
                    id: memberAccess?.teamUserId || user.uid,
                    ownerId: workspaceOwnerId || user.uid,
                    name: memberAccess?.name || user.displayName || user.email || 'Admin',
                    email: user.email || '',
                    roleId: memberAccess?.roleId || 'admin',
                    roleName: previewRole?.name || memberAccess?.roleName || 'Administrator',
                    active: true,
                    createdAt: '',
                    updatedAt: '',
                  }
                : null)
            }
            onSaveAttendance={handleSaveAttendance}
            vendors={vendors}
            teamUsers={teamUsers}
            canEditLeads={effectivePermissions.pipeline.edit}
            canCreateSurveys={effectivePermissions.calendar.create}
            onEditLead={(lead) => {
              setEditingLead(lead);
              setDefaultLeadStageId(undefined);
              setLeadModalOpen(true);
            }}
            onMarkContacted={async (leadId) => {
              const contactedStage = displayedStages.find(
                (s) => s.name.trim().toLowerCase() === 'contacted'
              );
              if (contactedStage) {
                await handleMoveLeadStage(leadId, contactedStage.id);
              }
            }}
            onBookSurvey={() => {
              setEditingSurvey(null);
              setDefaultSurveyDate(undefined);
              setDefaultSurveyTime(undefined);
              setSurveyModalOpen(true);
            }}
            onNavigate={(mod) => setActiveModule(mod)}
          />
        )}

        {activeModule === 'pipeline' && (
          <PipelineView
            stages={displayedStages}
            leads={leads}
            onAddLead={(stageId) => {
              setEditingLead(null);
              setDefaultLeadStageId(stageId || displayedStages[0]?.id);
              setLeadModalOpen(true);
            }}
            onEditLead={(lead) => {
              setEditingLead(lead);
              setDefaultLeadStageId(undefined);
              setLeadModalOpen(true);
            }}
            onMoveLeadStage={handleMoveLeadStage}
            onOpenStageManager={() => setStageManagerOpen(true)}
            onLoadSampleLeads={handleLoadSampleLeads}
          />
        )}

        {activeModule === 'calendar' && (
          <CalendarView
            surveys={surveys}
            onBookSurvey={(date, time) => {
              setEditingSurvey(null);
              setDefaultSurveyDate(date);
              setDefaultSurveyTime(time);
              setSurveyModalOpen(true);
            }}
            onEditSurvey={(s) => {
              setEditingSurvey(s);
              setDefaultSurveyDate(undefined);
              setDefaultSurveyTime(undefined);
              setSurveyModalOpen(true);
            }}
          />
        )}

        {activeModule === 'quotations' && (
          <QuotationsView
            quotations={quotations}
            receipts={receipts}
            onCreateQuote={() => {
              setEditingQuote(null);
              setDefaultQuoteLeadId(undefined);
              setQuoteModalOpen(true);
            }}
            onEditQuote={(q) => {
              setEditingQuote(q);
              setDefaultQuoteLeadId(undefined);
              setQuoteModalOpen(true);
            }}
            onMarkSent={handleMarkQuoteSent}
            onStatusChange={handleChangeQuoteStatus}
            onRecordPayment={(q) => {
              setActiveModule('receipts');
              setEditingReceipt(null);
              setDefaultReceiptQuoteId(q.id);
              setReceiptModalOpen(true);
            }}
          />
        )}

        {activeModule === 'meta_leads' &&
          isLeaveApprover &&
          effectivePermissions.pipeline.visible && (
            <MetaLeadsView
              integrations={metaIntegrations}
              stages={displayedStages}
              canEdit={effectivePermissions.pipeline.edit || isLeaveApprover}
              onSaveIntegration={handleSaveMetaIntegration}
              onDeleteIntegration={handleDeleteMetaIntegration}
              onImportMetaLeads={handleImportMetaLeads}
            />
          )}

        {activeModule === 'receipts' && (
          <ReceiptsView
            receipts={receipts}
            quotations={quotations}
            invoices={invoices}
            onCreateReceipt={(qId) => {
              setEditingReceipt(null);
              setDefaultReceiptQuoteId(qId);
              setReceiptModalOpen(true);
            }}
            onEditReceipt={(r) => {
              setEditingReceipt(r);
              setDefaultReceiptQuoteId(undefined);
              setReceiptModalOpen(true);
            }}
            onMarkSent={handleMarkReceiptSent}
            onCreateInvoice={(qId) => {
              setActiveModule('invoices');
              setEditingInvoice(null);
              setDefaultInvoiceQuoteId(qId);
              setInvoiceModalOpen(true);
            }}
            onEditInvoice={(inv) => {
              setActiveModule('invoices');
              setEditingInvoice(inv);
              setDefaultInvoiceQuoteId(undefined);
              setInvoiceModalOpen(true);
            }}
          />
        )}

        {activeModule === 'invoices' && (
          <InvoicesView
            invoices={invoices}
            onEditInvoice={(inv) => {
              setEditingInvoice(inv);
              setDefaultInvoiceQuoteId(undefined);
              setInvoiceModalOpen(true);
            }}
            onMarkSent={handleMarkInvoiceSent}
          />
        )}

        {activeModule === 'purchases' && (
          <PurchasesView
            purchases={purchases}
            vendorCount={vendors.length}
            onCreatePurchase={() => {
              setEditingPurchase(null);
              setInitialPurchasePdf(null);
              setPurchaseModalOpen(true);
            }}
            onCreateFromPdf={(parsed) => {
              setEditingPurchase(null);
              setInitialPurchasePdf(parsed);
              setPurchaseModalOpen(true);
            }}
            onEditPurchase={(p) => {
              setEditingPurchase(p);
              setInitialPurchasePdf(null);
              setPurchaseModalOpen(true);
            }}
            onManageVendors={() => setVendorModalOpen(true)}
          />
        )}

        {activeModule === 'expenses' && effectivePermissions.expenses.visible && (
          <ExpensesView
            expenses={miscExpenses}
            leads={leads}
            staffs={teamUsers}
            canCreate={effectivePermissions.expenses.create}
            canEdit={effectivePermissions.expenses.edit}
            canDelete={effectivePermissions.expenses.delete}
            onSaveExpense={handleSaveExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {activeModule === 'gst_pnl' && effectivePermissions.invoices.visible && (
          <GstProfitLossView
            invoices={invoices}
            receipts={receipts}
            purchases={purchases}
            expenses={miscExpenses}
            payrollRecords={payrollRecords}
          />
        )}

        {activeModule === 'attendance' && effectivePermissions.attendance.visible && (
          <AttendanceView
            staffs={teamUsers}
            staffProfiles={staffProfiles}
            attendanceRecords={attendanceRecords}
            payrollRecords={payrollRecords}
            holidays={holidays}
            leaveRequests={leaveRequests}
            currentStaff={resolvedCurrentStaff}
            isLeaveApprover={isLeaveApprover}
            canCreate={effectivePermissions.attendance.create}
            canEdit={effectivePermissions.attendance.edit}
            canDelete={effectivePermissions.attendance.delete}
            onSaveStaffProfile={handleSaveStaffProfile}
            onSaveAttendance={handleSaveAttendance}
            onSavePayroll={handleSavePayroll}
            onApplyLeave={handleApplyLeave}
            onReviewLeave={handleReviewLeave}
            onDeleteLeave={handleDeleteLeave}
            onSaveHoliday={async (date, name) => {
              const activeUser = await ensureSignedIn();
              if (!activeUser) return;
              const ownerId = workspaceOwnerId || activeUser.uid;
              const now = new Date().toISOString();
              await setDoc(doc(db, 'company_holidays', `${ownerId}_${date}`), {
                ownerId,
                date: date.slice(0, 10),
                name: name.trim().slice(0, 120),
                createdAt: now,
                updatedAt: now,
              });
            }}
            onDeleteHoliday={async (id) => {
              if (!auth.currentUser) return;
              await deleteDoc(doc(db, 'company_holidays', id));
            }}
            onSaveShiftHours={async (staff, shiftStart, shiftEnd) => {
              await handleSaveTeamUser(
                {
                  name: staff.name,
                  email: staff.email,
                  ...(staff.phone ? { phone: staff.phone } : {}),
                  roleId: staff.roleId,
                  roleName: staff.roleName,
                  active: staff.active,
                  shiftStart,
                  shiftEnd,
                  ...(staff.notes ? { notes: staff.notes } : {}),
                },
                staff.id
              );
            }}
            onOpenStaffs={() => setActiveModule('users')}
          />
        )}

        {activeModule === 'payslips' && effectivePermissions.attendance.visible && (
          <PayslipsView
            payrollRecords={payrollRecords}
            staffs={teamUsers}
            staffProfiles={staffProfiles}
            currentStaff={resolvedCurrentStaff}
            canViewAll={!memberAccess || effectivePermissions.attendance.edit}
            onOpenPayrollRun={() => setActiveModule('attendance')}
          />
        )}

        {activeModule === 'users' && effectivePermissions.users.visible && (
          <UsersView
            users={teamUsers}
            roles={roles}
            canCreate={effectivePermissions.users.create}
            canEdit={effectivePermissions.users.edit}
            canDelete={effectivePermissions.users.delete}
            previewRoleId={previewRoleId}
            onChangePreviewRole={setPreviewRoleId}
            onSaveUser={handleSaveTeamUser}
            onDeleteUser={handleDeleteTeamUser}
            onSaveRole={handleSaveRole}
            onDeleteRole={handleDeleteRole}
          />
        )}
      </main>

      {/* Modals */}
      {leadModalOpen && (
        <LeadModal
          lead={editingLead}
          defaultStageId={defaultLeadStageId}
          stages={displayedStages}
          quotations={quotations}
          surveys={surveys}
          receipts={receipts}
          invoices={invoices}
          onOpenQuote={(q) => {
            setEditingQuote(q);
            setDefaultQuoteLeadId(undefined);
            setQuoteModalOpen(true);
          }}
          onCreateQuoteForLead={(leadId) => {
            setEditingQuote(null);
            setDefaultQuoteLeadId(leadId);
            setQuoteModalOpen(true);
          }}
          onOpenReceipt={(r) => {
            setEditingReceipt(r);
            setDefaultReceiptQuoteId(undefined);
            setReceiptModalOpen(true);
          }}
          onRecordPaymentForQuote={(qId) => {
            setEditingReceipt(null);
            setDefaultReceiptQuoteId(qId);
            setReceiptModalOpen(true);
          }}
          onOpenInvoice={(inv) => {
            setEditingInvoice(inv);
            setDefaultInvoiceQuoteId(undefined);
            setInvoiceModalOpen(true);
          }}
          onClose={() => {
            setLeadModalOpen(false);
            setEditingLead(null);
          }}
          onSave={handleSaveLead}
          onDelete={handleDeleteLead}
        />
      )}

      {stageManagerOpen && (
        <StageManagerModal
          stages={displayedStages}
          leads={leads}
          onClose={() => setStageManagerOpen(false)}
          onAddStage={handleAddStage}
          onUpdateStage={handleUpdateStage}
          onReorderStages={handleReorderStages}
          onDeleteStage={handleDeleteStage}
        />
      )}

      {surveyModalOpen && (
        <SurveyModal
          survey={editingSurvey}
          defaultDate={defaultSurveyDate}
          defaultTime={defaultSurveyTime}
          leads={leads}
          onClose={() => {
            setSurveyModalOpen(false);
            setEditingSurvey(null);
          }}
          onSave={handleSaveSurvey}
          onDelete={handleDeleteSurvey}
        />
      )}

      {quoteModalOpen && (
        <QuoteModal
          quotation={editingQuote}
          defaultLeadId={defaultQuoteLeadId}
          nextQuoteNumber={nextQuoteNumber}
          leads={leads}
          onClose={() => {
            setQuoteModalOpen(false);
            setEditingQuote(null);
          }}
          onSave={handleSaveQuote}
          onDelete={handleDeleteQuote}
          onRecordPayment={(qId) => {
            setActiveModule('receipts');
            setEditingReceipt(null);
            setDefaultReceiptQuoteId(qId);
            setReceiptModalOpen(true);
          }}
        />
      )}

      {receiptModalOpen && (
        <ReceiptModal
          receipt={editingReceipt}
          defaultQuotationId={defaultReceiptQuoteId}
          nextReceiptNumber={nextReceiptNumber}
          quotations={quotations}
          existingReceipts={receipts}
          onClose={() => {
            setReceiptModalOpen(false);
            setEditingReceipt(null);
          }}
          onSave={handleSaveReceipt}
          onDelete={handleDeleteReceipt}
        />
      )}

      {invoiceModalOpen && (
        <InvoiceModal
          invoice={editingInvoice}
          defaultQuotationId={defaultInvoiceQuoteId}
          nextInvoiceNumber={nextInvoiceNumber}
          quotations={quotations}
          receipts={receipts}
          existingInvoices={invoices}
          onClose={() => {
            setInvoiceModalOpen(false);
            setEditingInvoice(null);
          }}
          onSave={handleSaveInvoice}
          onDelete={handleDeleteInvoice}
        />
      )}

      {purchaseModalOpen && (
        <PurchaseModal
          purchase={editingPurchase}
          initialPdfData={initialPurchasePdf}
          nextPurchaseNumber={nextPurchaseNumber}
          leads={leads}
          vendors={vendors}
          onQuickAddVendor={(data) => handleSaveVendor(data)}
          onClose={() => {
            setPurchaseModalOpen(false);
            setEditingPurchase(null);
            setInitialPurchasePdf(null);
          }}
          onSave={handleSavePurchase}
          onDelete={handleDeletePurchase}
        />
      )}

      {vendorModalOpen && (
        <VendorModal
          vendors={vendors}
          onClose={() => setVendorModalOpen(false)}
          onSave={handleSaveVendor}
          onDelete={handleDeleteVendor}
        />
      )}

      {/* Native Mobile Bottom Tab Bar (< md) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex items-center justify-around h-16 px-1">
          <button
            type="button"
            onClick={() => setActiveModule('dashboard')}
            className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition active:scale-95 ${
              activeModule === 'dashboard' ? 'text-amber-600' : 'text-slate-500'
            }`}
          >
            {activeModule === 'dashboard' && (
              <span className="absolute top-0 h-0.5 w-7 rounded-full bg-amber-600" />
            )}
            <LayoutDashboard className="h-5 w-5" />
            <span>Dashboard</span>
          </button>

          {hasSalesVisible && (
            <button
              type="button"
              onClick={() => {
                if (!isSalesActive) {
                  setActiveModule(
                    effectivePermissions.pipeline.visible
                      ? 'pipeline'
                      : effectivePermissions.calendar.visible
                      ? 'calendar'
                      : 'quotations'
                  );
                }
              }}
              className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition active:scale-95 ${
                isSalesActive ? 'text-amber-600' : 'text-slate-500'
              }`}
            >
              {isSalesActive && (
                <span className="absolute top-0 h-0.5 w-7 rounded-full bg-amber-600" />
              )}
              <Briefcase className="h-5 w-5" />
              <span>Sales</span>
            </button>
          )}

          {hasAccountsVisible && (
            <button
              type="button"
              onClick={() => {
                if (!isAccountsActive) {
                  setActiveModule(
                    effectivePermissions.receipts.visible
                      ? 'receipts'
                      : effectivePermissions.invoices.visible
                      ? 'invoices'
                      : 'purchases'
                  );
                }
              }}
              className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition active:scale-95 ${
                isAccountsActive ? 'text-amber-600' : 'text-slate-500'
              }`}
            >
              {isAccountsActive && (
                <span className="absolute top-0 h-0.5 w-7 rounded-full bg-amber-600" />
              )}
              <Wallet className="h-5 w-5" />
              <span>Accounts</span>
            </button>
          )}

          {hasHrVisible && (
            <button
              type="button"
              onClick={() => {
                if (!isHrActive) {
                  setActiveModule(
                    effectivePermissions.attendance.visible
                      ? 'attendance'
                      : 'users'
                  );
                }
              }}
              className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition active:scale-95 ${
                isHrActive ? 'text-amber-600' : 'text-slate-500'
              }`}
            >
              {isHrActive && (
                <span className="absolute top-0 h-0.5 w-7 rounded-full bg-amber-600" />
              )}
              <Users className="h-5 w-5" />
              <span>HR &amp; Payroll</span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}
