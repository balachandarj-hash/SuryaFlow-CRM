import { useMemo, useState } from 'react';
import {
  Users,
  Shield,
  Plus,
  Search,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
  X,
  Check,
  Phone,
  Mail,
} from 'lucide-react';
import {
  ALL_MODULE_KEYS,
  AppModuleKey,
  FULL_ADMIN_PERMISSIONS,
  MODULE_LABELS,
  ModulePermission,
  RolePermissions,
  TeamUser,
  UserRole,
} from '../types';
import { SortableTh, SortState, sortRows, toggleSort } from './SortableTh';

interface UsersViewProps {
  users: TeamUser[];
  roles: UserRole[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  previewRoleId: string | null;
  onChangePreviewRole: (roleId: string | null) => void;
  onSaveUser: (
    data: Omit<TeamUser, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteUser: (id: string) => Promise<void>;
  onSaveRole: (
    data: Omit<UserRole, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteRole: (id: string) => Promise<void>;
}

function emptyPermissions(): RolePermissions {
  const mk = (): ModulePermission => ({
    visible: false,
    read: false,
    create: false,
    edit: false,
    delete: false,
  });
  return {
    pipeline: { visible: true, read: true, create: false, edit: false, delete: false },
    calendar: mk(),
    quotations: mk(),
    receipts: mk(),
    invoices: mk(),
    purchases: mk(),
    expenses: mk(),
    attendance: mk(),
    users: mk(),
  };
}

export function UsersView({
  users,
  roles,
  canCreate,
  canEdit,
  canDelete,
  previewRoleId,
  onChangePreviewRole,
  onSaveUser,
  onDeleteUser,
  onSaveRole,
  onDeleteRole,
}: UsersViewProps) {
  const [subTab, setSubTab] = useState<'users' | 'roles'>('users');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [visibilityFilter, setVisibilityFilter] = useState<'ALL' | 'ACTIVE' | 'HIDDEN'>('ALL');
  const [sort, setSort] = useState<SortState | null>({ key: 'staff', dir: 'asc' });

  // User Modal state
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<TeamUser | null>(null);
  const [uName, setUName] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uPhone, setUPhone] = useState('');
  const [uRoleId, setURoleId] = useState('');
  const [uActive, setUActive] = useState(true);
  const [uShiftStart, setUShiftStart] = useState('09:30');
  const [uShiftEnd, setUShiftEnd] = useState('18:30');
  const [uNotes, setUNotes] = useState('');
  const [savingUser, setSavingUser] = useState(false);
  const [userError, setUserError] = useState('');

  // Role Editor Modal state
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<UserRole | null>(null);
  const [rName, setRName] = useState('');
  const [rDesc, setRDesc] = useState('');
  const [rPerms, setRPerms] = useState<RolePermissions>(emptyPermissions());
  const [savingRole, setSavingRole] = useState(false);
  const [roleError, setRoleError] = useState('');

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.roleId !== roleFilter) return false;
      if (visibilityFilter === 'ACTIVE' && !u.active) return false;
      if (visibilityFilter === 'HIDDEN' && u.active) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        u.roleName.toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter, visibilityFilter]);

  const openNewUser = () => {
    setEditingUser(null);
    setUName('');
    setUEmail('');
    setUPhone('');
    setURoleId(roles[0]?.id ?? '');
    setUActive(true);
    setUShiftStart('09:30');
    setUShiftEnd('18:30');
    setUNotes('');
    setUserError('');
    setUserModalOpen(true);
  };

  const openEditUser = (u: TeamUser) => {
    setEditingUser(u);
    setUName(u.name);
    setUEmail(u.email);
    setUPhone(u.phone ?? '');
    setURoleId(u.roleId);
    setUActive(u.active);
    setUShiftStart(u.shiftStart || '09:30');
    setUShiftEnd(u.shiftEnd || '18:30');
    setUNotes(u.notes ?? '');
    setUserError('');
    setUserModalOpen(true);
  };

  const handleSubmitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserError('');
    if (!uName.trim()) {
      setUserError('User full name is required.');
      return;
    }
    if (!uEmail.trim() || !uEmail.includes('@')) {
      setUserError('Valid Google email address is required.');
      return;
    }
    const selectedRole = roles.find((r) => r.id === uRoleId) || roles[0];
    if (!selectedRole) {
      setUserError('Please select a role.');
      return;
    }

    try {
      setSavingUser(true);
      await onSaveUser(
        {
          name: uName.trim(),
          email: uEmail.trim().toLowerCase(),
          ...(uPhone.trim() ? { phone: uPhone.trim() } : {}),
          roleId: selectedRole.id,
          roleName: selectedRole.name,
          active: uActive,
          shiftStart: uShiftStart || '09:30',
          shiftEnd: uShiftEnd || '18:30',
          ...(uNotes.trim() ? { notes: uNotes.trim() } : {}),
        },
        editingUser?.id
      );
      setUserModalOpen(false);
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Failed to save user');
    } finally {
      setSavingUser(false);
    }
  };

  const openNewRole = () => {
    setEditingRole(null);
    setRName('');
    setRDesc('');
    setRPerms(emptyPermissions());
    setRoleError('');
    setRoleModalOpen(true);
  };

  const openEditRole = (role: UserRole) => {
    setEditingRole(role);
    setRName(role.name);
    setRDesc(role.description ?? '');
    // Clone permissions cleanly ensuring all keys exist
    const cloned = { ...FULL_ADMIN_PERMISSIONS };
    for (const k of ALL_MODULE_KEYS) {
      cloned[k] = {
        ...(role.permissions?.[k] ?? {
          visible: false,
          read: false,
          create: false,
          edit: false,
          delete: false,
        }),
      };
    }
    setRPerms(cloned);
    setRoleError('');
    setRoleModalOpen(true);
  };

  const toggleModulePerm = (
    mod: AppModuleKey,
    field: keyof ModulePermission,
    val: boolean
  ) => {
    setRPerms((prev) => {
      const current = { ...prev[mod] };
      current[field] = val;
      if (field === 'visible' && !val) {
        current.read = false;
        current.create = false;
        current.edit = false;
        current.delete = false;
      } else if (field !== 'visible' && val) {
        current.visible = true;
        current.read = true;
      } else if (field === 'read' && !val) {
        current.create = false;
        current.edit = false;
        current.delete = false;
      }
      return { ...prev, [mod]: current };
    });
  };

  const handleSubmitRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoleError('');
    if (!rName.trim()) {
      setRoleError('Role name is required.');
      return;
    }

    try {
      setSavingRole(true);
      await onSaveRole(
        {
          name: rName.trim(),
          ...(rDesc.trim() ? { description: rDesc.trim() } : {}),
          isSystem: editingRole?.isSystem ?? false,
          permissions: rPerms,
        },
        editingRole?.id
      );
      setRoleModalOpen(false);
    } catch (err) {
      setRoleError(err instanceof Error ? err.message : 'Failed to save role');
    } finally {
      setSavingRole(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Staff &amp; Role Management
          </h2>
          <p className="text-xs text-slate-500">
            Add staff members, configure editable roles (Telecaller, Field Sales, Technician, Supervisor), show/hide modules, and set Read / Create / Edit / Delete rights
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sub-tab Segmented Control */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSubTab('users')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                subTab === 'users'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Team Staffs ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('roles')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                subTab === 'roles'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              Roles &amp; Rights ({roles.length})
            </button>
          </div>

          {/* Admin Role Preview Switcher */}
          <select
            value={previewRoleId ?? ''}
            onChange={(e) => onChangePreviewRole(e.target.value || null)}
            className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 focus:outline-none"
            title="Preview CRM as a specific role"
          >
            <option value="">Preview: Full Admin</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                Preview as: {r.name}
              </option>
            ))}
          </select>

          {subTab === 'users' && canCreate && (
            <button
              type="button"
              onClick={openNewUser}
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-amber-700"
            >
              <Plus className="h-4 w-4" />
              Add Staff
            </button>
          )}
          {subTab === 'roles' && canCreate && (
            <button
              type="button"
              onClick={openNewRole}
              className="hidden md:inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-amber-700"
            >
              <Plus className="h-4 w-4" />
              Add Role
            </button>
          )}
        </div>
      </div>

      {/* USERS TAB */}
      {subTab === 'users' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
            <div className="relative w-full sm:flex-1 sm:min-w-[220px] sm:max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, phone, role..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none"
              >
                <option value="ALL">All Roles</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>

              <select
                value={visibilityFilter}
                onChange={(e) =>
                  setVisibilityFilter(e.target.value as 'ALL' | 'ACTIVE' | 'HIDDEN')
                }
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none"
              >
                <option value="ALL">All Users (Shown &amp; Hidden)</option>
                <option value="ACTIVE">Shown / Active Only</option>
                <option value="HIDDEN">Hidden / Disabled Only</option>
              </select>
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Users className="mx-auto h-10 w-10 text-amber-500" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                {users.length === 0
                  ? 'No team users added yet'
                  : 'No matching users'}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Add your Telecallers, Field Sales Executives, Field Supervisors, and Field Technicians with role-based permissions.
              </p>
              {users.length === 0 && canCreate && (
                <button
                  type="button"
                  onClick={openNewUser}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  <Plus className="h-4 w-4" />
                  Add First User
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Native Mobile User Cards (< md) */}
              <div className="space-y-2.5 md:hidden">
                {filteredUsers.map((u) => (
                  <div
                    key={u.id}
                    onClick={() => canEdit && openEditUser(u)}
                    className={`rounded-2xl border bg-white p-4 shadow-2xs transition ${
                      u.active
                        ? 'border-slate-200/80'
                        : 'border-slate-200 bg-slate-50/70 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-slate-900">
                          {u.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                          <Mail className="h-3 w-3" />
                          <span className="truncate">{u.email}</span>
                        </div>
                        {u.phone && (
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                            <Phone className="h-3 w-3" />
                            <span>{u.phone}</span>
                          </div>
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          u.active
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-300 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {u.active ? 'Active' : 'Hidden'}
                      </span>
                    </div>

                    <div
                      className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                        {u.roleName}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              onSaveUser(
                                {
                                  name: u.name,
                                  email: u.email,
                                  ...(u.phone ? { phone: u.phone } : {}),
                                  roleId: u.roleId,
                                  roleName: u.roleName,
                                  active: !u.active,
                                  ...(u.notes ? { notes: u.notes } : {}),
                                },
                                u.id
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                          >
                            {u.active ? (
                              <>
                                <EyeOff className="h-3 w-3" /> Hide
                              </>
                            ) : (
                              <>
                                <Eye className="h-3 w-3" /> Show
                              </>
                            )}
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (confirm(`Remove user ${u.name}?`)) {
                                await onDeleteUser(u.id);
                              }
                            }}
                            className="rounded-lg border border-red-200 p-1.5 text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Users Table (md+) */}
              <div className="hidden md:block overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <SortableTh label="Staff" sortKey="staff" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                      <SortableTh label="Role" sortKey="role" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                      <SortableTh label="Shift Hours" sortKey="shift" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                      <SortableTh label="Visibility" sortKey="visibility" sort={sort} onSort={(k) => setSort((s) => toggleSort(s, k))} />
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sortRows(filteredUsers, sort, {
                      staff: (u) => u.name,
                      role: (u) => u.roleName,
                      shift: (u) => u.shiftStart || '09:30',
                      visibility: (u) => (u.active ? 1 : 0),
                    }).map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {u.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {u.email}
                            {u.phone ? ` · ${u.phone}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                            <Shield className="h-3 w-3" />
                            {u.roleName}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-slate-700 whitespace-nowrap">
                          {u.shiftStart || '09:30'} – {u.shiftEnd || '18:30'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              u.active
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-slate-300 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {u.active ? (
                              <>
                                <Eye className="h-3 w-3" /> Shown / Active
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-3 w-3" /> Hidden
                              </>
                            )}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {canEdit && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSaveUser(
                                      {
                                        name: u.name,
                                        email: u.email,
                                        ...(u.phone ? { phone: u.phone } : {}),
                                        roleId: u.roleId,
                                        roleName: u.roleName,
                                        active: !u.active,
                                        ...(u.notes ? { notes: u.notes } : {}),
                                      },
                                      u.id
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  {u.active ? (
                                    <>
                                      <EyeOff className="h-3.5 w-3.5" /> Hide
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="h-3.5 w-3.5" /> Show
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditUser(u)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  Edit
                                </button>
                              </>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (confirm(`Delete user ${u.name}?`)) {
                                    await onDeleteUser(u.id);
                                  }
                                }}
                                className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                                title="Delete user"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {/* ROLES & PERMISSIONS TAB */}
      {subTab === 'roles' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {roles.map((role) => {
            const visibleCount = ALL_MODULE_KEYS.filter(
              (k) => role.permissions?.[k]?.visible
            ).length;
            return (
              <div
                key={role.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <Shield className="h-4 w-4 text-amber-600" />
                        {role.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {role.description || 'Custom CRM role'}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      {visibleCount}/{ALL_MODULE_KEYS.length} Modules
                    </span>
                  </div>

                  <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
                    {ALL_MODULE_KEYS.map((mod) => {
                      const p = role.permissions?.[mod];
                      const rights = [
                        p?.read ? 'R' : null,
                        p?.create ? 'C' : null,
                        p?.edit ? 'E' : null,
                        p?.delete ? 'D' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ');
                      return (
                        <div
                          key={mod}
                          className="flex items-center justify-between text-[11px]"
                        >
                          <span
                            className={
                              p?.visible
                                ? 'font-medium text-slate-700'
                                : 'text-slate-400 line-through'
                            }
                          >
                            {MODULE_LABELS[mod]}
                          </span>
                          {p?.visible ? (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
                              {rights || 'Show'}
                            </span>
                          ) : (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-400">
                              Hidden
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => openEditRole(role)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Role &amp; Rights
                    </button>
                  )}
                  {canDelete && !role.isSystem && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (confirm(`Delete role "${role.name}"?`)) {
                          await onDeleteRole(role.id);
                        }
                      }}
                      className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                      title="Delete custom role"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile FAB */}
      {((subTab === 'users' && canCreate) || (subTab === 'roles' && canCreate)) && (
        <button
          type="button"
          onClick={subTab === 'users' ? openNewUser : openNewRole}
          aria-label={subTab === 'users' ? 'Add User' : 'Add Role'}
          className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-amber-600 text-white shadow-lg shadow-amber-600/30 active:scale-95 transition md:hidden"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      {/* ADD / EDIT USER MODAL */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-0 sm:p-4 backdrop-blur-xs">
          <div className="flex h-[100dvh] sm:h-auto sm:max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-none sm:rounded-2xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-amber-600" />
                <h3 className="text-base font-semibold text-slate-900">
                  {editingUser ? `Edit User: ${editingUser.name}` : 'Add Team User'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitUser}
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                {userError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {userError}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={uName}
                    onChange={(e) => setUName(e.target.value)}
                    placeholder="e.g., Karthik S"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Google Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={uEmail}
                    onChange={(e) => setUEmail(e.target.value)}
                    placeholder="karthik@revgenpro.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={uPhone}
                      onChange={(e) => setUPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Assigned Role <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={uRoleId}
                      onChange={(e) => setURoleId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Shift Start Time
                    </label>
                    <input
                      type="time"
                      value={uShiftStart}
                      onChange={(e) => setUShiftStart(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Shift End Time
                    </label>
                    <input
                      type="time"
                      value={uShiftEnd}
                      onChange={(e) => setUShiftEnd(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Show / Enable User Access
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Hide to temporarily suspend access without deleting
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={uActive}
                    onChange={(e) => setUActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                  />
                </label>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Notes
                  </label>
                  <input
                    type="text"
                    value={uNotes}
                    onChange={(e) => setUNotes(e.target.value)}
                    placeholder="Branch / territory / remarks..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {savingUser
                    ? 'Saving...'
                    : editingUser
                      ? 'Update User'
                      : 'Add User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD / EDIT ROLE & PERMISSIONS MODAL */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-0 sm:p-4 backdrop-blur-xs">
          <div className="flex h-[100dvh] sm:h-auto sm:max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-none sm:rounded-2xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-amber-600" />
                <h3 className="text-base font-semibold text-slate-900">
                  {editingRole
                    ? `Edit Role: ${editingRole.name}`
                    : 'Create Custom Role'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitRole}
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-4 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5">
                {roleError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {roleError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Role Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={rName}
                      onChange={(e) => setRName(e.target.value)}
                      placeholder="e.g., Accounts Manager"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-amber-500 focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Role Description
                    </label>
                    <input
                      type="text"
                      value={rDesc}
                      onChange={(e) => setRDesc(e.target.value)}
                      placeholder="Responsibilities & scope"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-[560px] w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-semibold">
                      <tr>
                        <th className="px-3 py-2.5 text-left">Module</th>
                        <th className="px-3 py-2.5 text-center">Show / Hide</th>
                        <th className="px-3 py-2.5 text-center">Read</th>
                        <th className="px-3 py-2.5 text-center">Create</th>
                        <th className="px-3 py-2.5 text-center">Edit / Modify</th>
                        <th className="px-3 py-2.5 text-center">Delete</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {ALL_MODULE_KEYS.map((mod) => {
                        const p = rPerms[mod];
                        return (
                          <tr key={mod} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2.5 font-semibold text-slate-800">
                              {MODULE_LABELS[mod]}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleModulePerm(mod, 'visible', !p.visible)
                                }
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  p.visible
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {p.visible ? (
                                  <>
                                    <Eye className="h-3 w-3" /> Show
                                  </>
                                ) : (
                                  <>
                                    <EyeOff className="h-3 w-3" /> Hide
                                  </>
                                )}
                              </button>
                            </td>
                            {(['read', 'create', 'edit', 'delete'] as const).map(
                              (right) => (
                                <td key={right} className="px-3 py-2.5 text-center">
                                  <button
                                    type="button"
                                    disabled={!p.visible && right !== 'read'}
                                    onClick={() =>
                                      toggleModulePerm(mod, right, !p[right])
                                    }
                                    className={`inline-flex h-6 w-6 items-center justify-center rounded-md border transition ${
                                      p[right]
                                        ? 'border-amber-600 bg-amber-600 text-white'
                                        : 'border-slate-300 bg-white text-transparent hover:border-amber-400'
                                    } disabled:opacity-40`}
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                </td>
                              )
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRole}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {savingRole
                    ? 'Saving...'
                    : editingRole
                      ? 'Update Role'
                      : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
