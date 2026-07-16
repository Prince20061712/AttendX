(() => {
  const API_BASE_URL = window.ATTENDX_API_BASE_URL || (window.location.protocol === 'file:'
    ? 'http://localhost:5001/api'
    : `${window.location.origin}/api`);

  const STORAGE_KEYS = [
    'smart_attendance_token',
    'smart_attendance_user',
    'smart_attendance_refresh_token',
    'smart_attendance_user_role',
    'smart_attendance_device_fingerprint',
    'token',
    'user',
    'refresh_token'
  ];

  const page = document.body?.dataset?.page || '';

  function byId(id) {
    return document.getElementById(id);
  }

  function setText(id, value) {
    const element = byId(id);
    if (element) element.textContent = value ?? '';
  }

  function setHtml(id, value) {
    const element = byId(id);
    if (element) element.innerHTML = value;
  }

  function getToken() {
    return localStorage.getItem('smart_attendance_token') || localStorage.getItem('token');
  }

  function clearAuth() {
    STORAGE_KEYS.forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });
  }

  function resolvePath(relativePath) {
    return new URL(relativePath, window.location.href).href;
  }

  function redirectToLogin() {
    clearAuth();
    window.location.href = resolvePath('../auth/login.html');
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function createToastLayer() {
    const layer = document.createElement('div');
    layer.id = 'prototype-toast-layer';
    layer.className = 'fixed top-4 right-4 z-[9999] flex w-[min(92vw,24rem)] flex-col gap-3';
    document.body.appendChild(layer);
    return layer;
  }

  function showToast(message, type = 'success') {
    const layer = byId('prototype-toast-layer') || createToastLayer();
    const tone = type === 'error'
      ? 'border-red-500/30 bg-red-500/90 text-white'
      : 'border-emerald-500/30 bg-emerald-500/90 text-white';
    const icon = type === 'error' ? 'error' : 'check_circle';

    const toast = document.createElement('div');
    toast.className = `pointer-events-auto flex items-center gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur ${tone}`;
    toast.innerHTML = `
      <span class="material-icons-round text-[18px]">${icon}</span>
      <div class="text-sm font-medium leading-snug">${escapeHtml(message)}</div>
    `;
    layer.appendChild(toast);
    window.setTimeout(() => toast.remove(), 3200);
  }

  async function apiFetch(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set('Accept', 'application/json');

    const token = getToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);

    if (options.body && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      body: options.body && !(options.body instanceof FormData)
        ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body))
        : options.body
    });

    const raw = await response.text();
    let payload = {};

    if (raw) {
      try {
        payload = JSON.parse(raw);
      } catch (_error) {
        payload = { message: raw };
      }
    }

    if (response.status === 401 && page !== 'login') {
      redirectToLogin();
      throw new Error(payload.message || 'Authentication required');
    }

    if (!response.ok) {
      throw new Error(payload.message || `Request failed with status ${response.status}`);
    }

    return payload;
  }

  function initials(value) {
    const text = String(value || '').trim();
    if (!text) return 'UX';
    const parts = text.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  }

  function formatDate(value, options = {}) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: options.dateStyle || 'medium',
      timeStyle: options.timeStyle
    }).format(date);
  }

  function formatRelative(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';

    const diff = Date.now() - date.getTime();
    const minute = 60 * 1000;
    const hour = 60 * minute;
    const day = 24 * hour;

    if (diff < minute) return 'Just now';
    if (diff < hour) return `${Math.round(diff / minute)} mins ago`;
    if (diff < day) return `${Math.round(diff / hour)}h ago`;
    return `${Math.round(diff / day)}d ago`;
  }

  function branchLabel(branch) {
    if (!branch) return 'General';
    if (typeof branch === 'string') return branch;
    return branch.code || branch.name || 'General';
  }

  function getRoleBadge(role) {
    if (role === 'faculty') return 'badge-violet';
    if (role === 'admin') return 'badge-amber';
    return 'badge-blue';
  }

  function getStatusBadge(user) {
    if (user.isPending) return 'badge-amber';
    if (user.accountLockedUntil && new Date(user.accountLockedUntil) > new Date()) return 'badge-red';
    if (user.isActive === false) return 'badge-red';
    return 'badge-green';
  }

  function getTimelineActionConfig(action) {
    switch (action) {
      case 'approve':
        return { label: 'Approved Registration', icon: 'check_circle', color: 'text-emerald-400' };
      case 'reject':
        return { label: 'Rejected Registration', icon: 'cancel', color: 'text-red-400' };
      case 'deactivate':
        return { label: 'Deactivated Account', icon: 'block', color: 'text-red-400' };
      case 'reactivate':
        return { label: 'Reactivated Account', icon: 'settings_backup_restore', color: 'text-emerald-400' };
      case 'lock':
        return { label: 'Locked Account', icon: 'lock', color: 'text-amber-400' };
      case 'unlock':
        return { label: 'Unlocked Account', icon: 'lock_open', color: 'text-emerald-400' };
      default:
        return { label: action, icon: 'info', color: 'text-slate-400' };
    }
  }

  function setProgressBar(id, value) {
    const element = byId(id);
    if (element) element.style.width = `${Math.max(0, Math.min(100, value))}%`;
  }

  function debounce(fn, delay) {
    let timer = null;
    return (...args) => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => fn(...args), delay);
    };
  }

  function generateTempPassword() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
    const bytes = new Uint32Array(12);
    window.crypto.getRandomValues(bytes);
    const characters = Array.from(bytes, (value) => alphabet[value % alphabet.length]);
    return characters.reduce((result, character, index) => {
      const prefix = index > 0 && index % 4 === 0 ? '-' : '';
      return `${result}${prefix}${character}`;
    }, '');
  }

  function setActivePill(containerId, button) {
    const container = byId(containerId);
    container?.querySelectorAll('.pill-btn').forEach((pill) => pill.classList.remove('active'));
    button.classList.add('active');
  }

  function getActivePillValue(containerId) {
    const container = byId(containerId);
    const active = container?.querySelector('.pill-btn.active');
    return active?.dataset?.value || active?.textContent.trim() || '';
  }

  function renderUserTable(users) {
    const now = new Date();
    // Retrieve current logged in user to prevent self-action in UI
    const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
    const currentUserId = currentUser._id || currentUser.id;

    return users.map((user) => {
      const fullName = user.profile?.fullName || user.name || user.email;
      const roleClass = getRoleBadge(user.role);
      
      // Determine account status badge
      let statusText = 'Active';
      let statusClass = 'badge-green';
      const isLocked = user.accountLockedUntil && new Date(user.accountLockedUntil) > now;
      
      if (user.isPending) {
        statusText = 'Pending';
        statusClass = 'badge-amber';
      } else if (user.isActive === false) {
        statusText = 'Inactive';
        statusClass = 'badge-red';
      } else if (isLocked) {
        statusText = 'Locked';
        statusClass = 'badge-red';
      }

      // Approved status badge
      const approvedText = user.isPending ? 'Pending' : (user.isRejected ? 'Rejected' : 'Approved');
      const approvedClass = user.isPending ? 'badge-amber' : (user.isRejected ? 'badge-red' : 'badge-green');

      const branchCode = user.profile?.branch?.code || user.profile?.branch?.name || user.profile?.department || '—';
      const semesterVal = user.profile?.semester ? `Sem ${user.profile.semester}` : '—';
      const createdDateVal = formatDate(user.createdAt, { dateStyle: 'medium' });

      const isSelf = currentUserId === (user._id || user.id);

      let actionButtons = `
        <button class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 transition-colors" title="View details" data-user-id="${escapeHtml(user._id || user.id || '')}" data-user-action="view"><span class="material-icons-round" style="font-size:16px">visibility</span></button>
      `;

      if (!isSelf && !user.isPending) {
        if (user.isActive && !isLocked) {
          actionButtons += `
            <button class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-amber-400 hover:bg-amber-500/10 transition-colors" title="Lock Account" data-user-id="${escapeHtml(user._id || user.id || '')}" data-user-action="lock"><span class="material-icons-round" style="font-size:16px">lock</span></button>
            <button class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors" title="Deactivate Account" data-user-id="${escapeHtml(user._id || user.id || '')}" data-user-action="deactivate"><span class="material-icons-round" style="font-size:16px">block</span></button>
          `;
        } else if (!user.isActive && !user.isRejected) {
          actionButtons += `
            <button class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors" title="Reactivate Account" data-user-id="${escapeHtml(user._id || user.id || '')}" data-user-action="reactivate"><span class="material-icons-round" style="font-size:16px">settings_backup_restore</span></button>
          `;
        }

        if (isLocked) {
          actionButtons += `
            <button class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors" title="Unlock Account" data-user-id="${escapeHtml(user._id || user.id || '')}" data-user-action="unlock"><span class="material-icons-round" style="font-size:16px">lock_open</span></button>
          `;
        }
      }

      return `
        <tr class="table-row cursor-pointer" data-user-id="${escapeHtml(user._id || user.id || '')}">
          <td class="p-4"><input type="checkbox" class="rounded"></td>
          <td class="p-4">
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold ${user.role === 'faculty' ? 'bg-violet-500/20 text-violet-400' : 'bg-blue-500/20 text-blue-400'}">${escapeHtml(initials(fullName))}</div>
              <div>
                <div class="text-slate-200 font-medium">${escapeHtml(fullName)}</div>
                <div class="text-xs text-slate-500">${escapeHtml(user.email || '')}</div>
              </div>
            </div>
          </td>
          <td class="p-4"><span class="${roleClass}">${escapeHtml(user.role || 'user')}</span></td>
          <td class="p-4 text-slate-400">${escapeHtml(branchCode)}</td>
          <td class="p-4 text-slate-400 font-mono text-xs">${escapeHtml(semesterVal)}</td>
          <td class="p-4"><span class="${statusClass}">${statusText}</span></td>
          <td class="p-4"><span class="${approvedClass}">${approvedText}</span></td>
          <td class="p-4 text-slate-400">${escapeHtml(createdDateVal)}</td>
          <td class="p-4">
            <div class="flex items-center gap-1">
              ${actionButtons}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderSubjectRows(subjects) {
    return subjects.map((subject) => {
      const branchName = subject.branch?.code || subject.branch?.name || subject.branch || 'General';
      return `
        <tr class="table-row border-t border-slate-800/50 transition-colors">
          <td class="px-4 py-3.5"><span class="font-mono text-xs font-bold text-violet-400 bg-violet-400/10 px-2 py-1 rounded-md">${escapeHtml(subject.code || '')}</span></td>
          <td class="px-4 py-3.5 text-slate-200 font-medium">${escapeHtml(subject.name || '')}</td>
          <td class="px-4 py-3.5"><span class="text-xs font-semibold text-blue-400 bg-blue-400/10 px-2 py-1 rounded-md">${escapeHtml(branchName)}</span></td>
          <td class="px-4 py-3.5 text-center text-slate-400 text-xs">${escapeHtml(subject.year || '')}</td>
          <td class="px-4 py-3.5 text-center text-slate-400 text-xs">${escapeHtml(subject.semester || '')}</td>
          <td class="px-4 py-3.5 text-center text-slate-300 text-xs font-semibold">${escapeHtml(subject.credits ?? '—')}</td>
          <td class="px-4 py-3.5 text-center"><span class="badge-green">Active</span></td>
          <td class="px-4 py-3.5 text-center">
            <div class="flex items-center justify-center gap-1">
              <button class="p-1.5 rounded-lg text-slate-500 hover:text-blue-400 hover:bg-blue-400/10 transition-colors"><span class="material-icons-round text-[16px]">edit</span></button>
              <button class="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-400/10 transition-colors"><span class="material-icons-round text-[16px]">delete</span></button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderPendingCards(users) {
    if (!users.length) {
      return '<div class="col-span-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-6 text-sm text-slate-400">No pending users right now.</div>';
    }

    return users.map((user) => {
      const fullName = user.profile?.fullName || user.name || user.email;
      const isStudent = user.role === 'student';
      const metaRows = isStudent
        ? [
            ['Roll No.', user.profile?.rollNumber || user.profile?.studentId || '—'],
            ['Branch', branchLabel(user.profile?.branch || user.profile?.department || user.department)],
            ['Semester', user.profile?.semester ? `Semester ${user.profile.semester}` : '—']
          ]
        : [
            ['Emp. ID', user.profile?.employeeId || '—'],
            ['Department', user.profile?.department || user.department || '—'],
            ['Designation', user.profile?.designation || '—']
          ];

      const rowMarkup = metaRows.map(([label, value], index) => `
        <div class="flex justify-between items-center text-xs ${index > 0 ? 'border-t border-slate-800/50 pt-2' : ''}">
          <span class="text-slate-500 flex items-center gap-1"><span class="material-icons-round text-[12px]">${index === 0 ? 'badge' : index === 1 ? 'account_tree' : 'school'}</span> ${escapeHtml(label)}</span>
          <span class="text-slate-300 font-semibold">${escapeHtml(value)}</span>
        </div>
      `).join('');

      return `
        <div class="approval-card p-5 fade-in">
          <div class="flex items-center justify-between mb-4">
            <span class="${isStudent ? 'badge-blue' : 'badge-violet'} text-xs">${escapeHtml(user.role || 'user')}</span>
            <span class="text-xs text-slate-500 flex items-center gap-1">
              <span class="material-icons-round text-[12px]">schedule</span>
              ${escapeHtml(formatDate(user.createdAt, { dateStyle: 'medium' }))}
            </span>
          </div>
          <div class="flex flex-col items-center text-center mb-5">
            <div class="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold text-white mb-3 shadow-lg" style="background: linear-gradient(135deg,#7c3aed,#4f46e5)">${escapeHtml(initials(fullName))}</div>
            <h3 class="text-lg font-bold text-slate-100">${escapeHtml(fullName)}</h3>
            <p class="text-sm text-slate-400 mt-0.5">${escapeHtml(user.email || '')}</p>
          </div>
          <div class="space-y-2 mb-4 p-3 rounded-xl" style="background: rgba(15,23,42,0.5)">
            ${rowMarkup}
          </div>
          <div class="flex items-center gap-1.5 mb-4 px-2">
            <span class="material-icons-round text-emerald-400 text-[14px]">verified</span>
            <span class="text-xs text-emerald-400 font-medium">Registered via whitelist</span>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button class="btn-approve" type="button" data-approve-user="${escapeHtml(user._id || user.id || '')}"><span class="material-icons-round text-[16px]">check_circle</span> Approve</button>
            <button class="btn-reject" type="button" data-reject-user="${escapeHtml(user._id || user.id || '')}"><span class="material-icons-round text-[16px]">cancel</span> Reject</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function initLoginPage() {
    const adminButton = byId('role-admin');
    const facultyButton = byId('role-faculty');
    const emailInput = byId('login-email');
    const passwordInput = byId('login-password');
    const submitButton = byId('login-submit');
    const faceButton = byId('face-login-submit');
    const roleButtons = [adminButton, facultyButton].filter(Boolean);

    let selectedRole = adminButton?.dataset.role || 'admin';

    const setRole = (role) => {
      selectedRole = role;
      roleButtons.forEach((button) => {
        const active = button.dataset.role === role;
        button.className = active
          ? 'flex-1 py-2 text-xs font-medium rounded-lg bg-violet-600/20 text-violet-300 border border-violet-500/30 transition-all hover:bg-violet-600/30'
          : 'flex-1 py-2 text-xs font-medium rounded-lg bg-slate-800 text-slate-400 border border-slate-700 transition-all hover:bg-slate-700';
      });
    };

    roleButtons.forEach((button) => {
      button.addEventListener('click', () => setRole(button.dataset.role || 'admin'));
    });

    setRole(selectedRole);

    submitButton?.addEventListener('click', async () => {
      const email = emailInput?.value.trim().toLowerCase();
      const password = passwordInput?.value || '';

      if (!email || !password) {
        showToast('Email and password are required.', 'error');
        return;
      }

      submitButton.disabled = true;
      submitButton.classList.add('opacity-70');

      try {
        const response = await apiFetch('/auth/login', {
          method: 'POST',
          body: { email, password, role: selectedRole }
        });

        if (response.token) {
          localStorage.setItem('smart_attendance_token', response.token);
        }
        if (response.user) {
          localStorage.setItem('smart_attendance_user', JSON.stringify(response.user));
          localStorage.setItem('smart_attendance_user_role', response.user.role || selectedRole);
        }

        showToast(response.message || 'Login successful');

        const role = response.user?.role || selectedRole;
        const nextPath = role === 'faculty'
          ? '../faculty/dashboard.html'
          : role === 'student'
            ? '../student/dashboard.html'
            : '../admin/dashboard.html';

        window.setTimeout(() => {
          window.location.href = resolvePath(nextPath);
        }, 350);
      } catch (error) {
        showToast(error.message || 'Login failed', 'error');
      } finally {
        submitButton.disabled = false;
        submitButton.classList.remove('opacity-70');
      }
    });

    faceButton?.addEventListener('click', () => {
      showToast('Face login is wired in the backend, but the prototype keeps this as a visual flow for now.', 'error');
    });
  }

  async function initAdminDashboardPage() {
    if (!getToken()) {
      redirectToLogin();
      return;
    }

    try {
      const response = await apiFetch('/admin/dashboard');
      const stats = response.data?.stats || {};
      const user = response.data?.user || {};
      const recentActivity = response.data?.recentActivity || [];

      setText('dashboard-user-name', user.name || 'Administrator');
      setText('dashboard-student-count', stats.students ?? 0);
      setText('dashboard-faculty-count', stats.faculty ?? 0);
      setText('dashboard-pending-count', stats.pendingApprovals ?? 0);
      setText('dashboard-locked-count', stats.lockedAccounts ?? 0);
      setText('dashboard-face-count', stats.faceRegisteredUsers ?? 0);
      setText('dashboard-active-count', stats.activeUsers ?? 0);
      setText('dashboard-new-count', stats.recentRegistrations ?? 0);
      setText('dashboard-total-users', stats.totalUsers ?? 0);
      setText('dashboard-last-updated', formatRelative(response.data?.serverTime));
      setText('admin-pending-badge', stats.pendingApprovals ?? 0);

      // Populate sidebar admin details if they exist in DOM
      setText('admin-sidebar-name', user.name || 'System Administrator');
      const sideAvatar = byId('admin-avatar');
      if (sideAvatar) {
        sideAvatar.textContent = initials(user.name || 'System Administrator');
      }

      const totalUsers = Math.max(stats.totalUsers || 0, 1);
      setProgressBar('dashboard-face-progress', Math.round((stats.faceRegisteredUsers || 0) / totalUsers * 100));

      setHtml('dashboard-recent-activity', recentActivity.map((activity) => {
        const name = activity.profile?.fullName || activity.name || activity.email;
        const roleClass = getRoleBadge(activity.role);
        return `
          <tr class="table-row border-b border-slate-700/30">
            <td class="py-3">
              <div class="flex items-center gap-3">
                <div class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold bg-slate-700 text-slate-200">${escapeHtml(initials(name))}</div>
                <div>
                  <div class="text-slate-200 font-medium">${escapeHtml(name)}</div>
                  <div class="text-xs text-slate-500">${escapeHtml(activity.email || '')}</div>
                </div>
              </div>
            </td>
            <td class="py-3"><span class="${roleClass}">${escapeHtml(activity.role || 'user')}</span></td>
            <td class="py-3 text-slate-400">${escapeHtml(formatRelative(activity.lastLogin || activity.createdAt))}</td>
            <td class="py-3"><span class="badge-green">Active</span></td>
          </tr>
        `;
      }).join('') || '<tr><td class="py-4 text-slate-500" colspan="4">No activity yet.</td></tr>');

      const health = await apiFetch('/admin/system/health');
      const healthData = health.data || {};
      setText('dashboard-db-status', healthData.database === 'connected' ? 'Connected' : 'Disconnected');
      setText('dashboard-api-status', healthData.status === 'healthy' ? 'Operational' : 'Degraded');
      setText('dashboard-uptime', formatRelative(new Date(Date.now() - (healthData.uptime || 0) * 1000)));

      const memoryUsed = Number.parseFloat(String(healthData.memory?.used || '0')) || 0;
      const memoryTotal = Number.parseFloat(String(healthData.memory?.total || '1')) || 1;
      const memoryPercent = memoryTotal > 0 ? Math.round(memoryUsed / memoryTotal * 100) : 0;
      setText('dashboard-memory-label', `${memoryPercent}%`);
      setProgressBar('dashboard-memory-bar', memoryPercent);
      setText('dashboard-cpu-label', '12%');
      setProgressBar('dashboard-cpu-bar', 12);
    } catch (error) {
      showToast(error.message || 'Failed to load dashboard data', 'error');
    }
  }

  async function initAdminProfilePage() {
    if (!getToken()) {
      redirectToLogin();
      return;
    }

    async function loadProfile() {
      try {
        const response = await apiFetch('/admin/profile');
        const personal = response.data?.personal || {};
        const metadata = response.data?.metadata || {};

        // Populate sidebar admin details
        setText('admin-sidebar-name', personal.name || 'System Administrator');
        const sideAvatar = byId('admin-avatar');
        if (sideAvatar) {
          sideAvatar.textContent = initials(personal.name || 'System Administrator');
        }

        // Populate profile card
        setText('profile-card-name', personal.name || 'System Administrator');
        setText('profile-card-designation', personal.designation || 'System Administrator');
        setText('profile-card-emp-id', personal.employeeId || 'SYS-ADMIN-001');
        setText('profile-card-initials', initials(personal.name || 'System Administrator'));

        // Populate basic info
        setText('info-email', personal.email || '');
        setText('info-department', personal.department || 'Administration');
        setText('info-joined', formatDate(metadata.joiningDate, { dateStyle: 'long' }));

        // Populate form inputs
        const nameInput = byId('input-name');
        const phoneInput = byId('input-phone');
        const deptInput = byId('input-department');
        const desigInput = byId('input-designation');
        const empInput = byId('input-emp-id');
        const emailInput = byId('input-email');

        if (nameInput) nameInput.value = personal.name || '';
        if (phoneInput) phoneInput.value = personal.phoneNumber || '';
        if (deptInput) deptInput.value = personal.department || '';
        if (desigInput) desigInput.value = personal.designation || '';
        if (empInput) empInput.value = personal.employeeId || '';
        if (emailInput) emailInput.value = personal.email || '';
      } catch (error) {
        showToast(error.message || 'Failed to load profile details', 'error');
      }
    }

    const form = byId('admin-profile-form');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const saveBtn = byId('btn-save-profile');
      if (saveBtn) saveBtn.disabled = true;

      const name = byId('input-name')?.value.trim();
      const phoneNumber = byId('input-phone')?.value.trim();
      const department = byId('input-department')?.value.trim();
      const designation = byId('input-designation')?.value.trim();

      try {
        const response = await apiFetch('/admin/profile', {
          method: 'PUT',
          body: { name, phoneNumber, department, designation }
        });

        // Update local storage user profile name if exists
        try {
          const raw = localStorage.getItem('smart_attendance_user') || localStorage.getItem('user');
          if (raw) {
            const storedUser = JSON.parse(raw);
            storedUser.name = name;
            if (!storedUser.profile) storedUser.profile = {};
            storedUser.profile.fullName = name;
            localStorage.setItem('smart_attendance_user', JSON.stringify(storedUser));
          }
        } catch (_) {}

        showToast(response.message || 'Profile updated successfully');
        await loadProfile();
      } catch (error) {
        showToast(error.message || 'Failed to update profile', 'error');
      } finally {
        if (saveBtn) saveBtn.disabled = false;
      }
    });

    await loadProfile();
  }

  async function loadUsersPage() {
    const searchInput = byId('users-search');
    const roleFilter = byId('users-role-filter');
    const branchFilter = byId('users-branch-filter');
    const semesterFilter = byId('users-semester-filter');
    const approvedFilter = byId('users-approved-filter');
    const statusFilter = byId('users-status-filter');
    
    const tableBody = byId('users-table-body');
    const summary = byId('users-summary');
    const loadingState = byId('users-loading-state');
    const emptyState = byId('users-empty-state');
    const errorState = byId('users-error-state');
    const retryBtn = byId('btn-retry-load');
    
    const paginationContainer = byId('users-pagination-container');
    const paginationLabel = byId('users-pagination-label');
    const paginationControls = byId('users-pagination-controls');

    const state = {
      page: 1,
      limit: 10,
      search: searchInput?.value || '',
      role: roleFilter?.value || '',
      branch: branchFilter?.value || '',
      semester: semesterFilter?.value || '',
      approved: approvedFilter?.value || '',
      status: statusFilter?.value || '',
      sort: 'createdAt',
      order: 'desc'
    };

    // Load admin profile to update sidebar details
    try {
      const profileRes = await apiFetch('/admin/profile');
      const personal = profileRes.data?.personal || {};
      setText('admin-sidebar-name', personal.name || 'System Administrator');
      const sideAvatar = byId('admin-avatar');
      if (sideAvatar) {
        sideAvatar.textContent = initials(personal.name || 'System Administrator');
      }
    } catch (_) {}

    // Update pending count in sidebar
    try {
      const dashRes = await apiFetch('/admin/dashboard');
      const stats = dashRes.data?.stats || {};
      setText('admin-pending-badge', stats.pendingApprovals ?? 0);
    } catch (_) {}

    async function refresh() {
      // Toggle states
      loadingState?.classList.remove('hidden');
      emptyState?.classList.add('hidden');
      errorState?.classList.add('hidden');
      if (tableBody) tableBody.closest('table').classList.add('hidden');
      if (paginationContainer) paginationContainer.classList.add('hidden');

      const query = new URLSearchParams();
      query.set('page', String(state.page));
      query.set('limit', String(state.limit));
      query.set('sort', state.sort);
      query.set('order', state.order);
      
      if (state.search) query.set('search', state.search);
      if (state.role) query.set('role', state.role);
      if (state.branch) query.set('branch', state.branch);
      if (state.semester) query.set('semester', state.semester);
      if (state.approved) query.set('approved', state.approved);
      if (state.status) query.set('status', state.status);

      try {
        const response = await apiFetch(`/v1/admin/users?${query.toString()}`);
        const data = response.data || {};
        const users = data.users || [];
        const totalUsers = data.totalUsers || 0;
        const totalPages = data.totalPages || 0;
        const currentPage = data.currentPage || 1;
        const pageSize = data.pageSize || 10;

        loadingState?.classList.add('hidden');

        if (users.length === 0) {
          emptyState?.classList.remove('hidden');
          if (summary) summary.textContent = '0 total accounts';
          return;
        }

        // Show table
        if (tableBody) {
          tableBody.innerHTML = renderUserTable(users);
          tableBody.closest('table').classList.remove('hidden');
        }

        // Summary
        if (summary) {
          summary.textContent = `${totalUsers} total accounts`;
        }

        // Pagination label
        if (paginationLabel) {
          const start = (currentPage - 1) * pageSize + 1;
          const end = Math.min(currentPage * pageSize, totalUsers);
          paginationLabel.textContent = `Showing ${start}–${end} of ${totalUsers} users`;
        }

        // Render Pagination buttons
        if (paginationControls) {
          paginationControls.innerHTML = '';
          if (paginationContainer) paginationContainer.classList.remove('hidden');

          // Left Arrow
          const prevBtn = document.createElement('button');
          prevBtn.className = `w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 border border-slate-700 hover:border-slate-500 transition-colors ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : ''}`;
          prevBtn.innerHTML = '<span class="material-icons-round" style="font-size:16px">chevron_left</span>';
          if (currentPage > 1) {
            prevBtn.addEventListener('click', () => {
              state.page = currentPage - 1;
              refresh();
            });
          }
          paginationControls.appendChild(prevBtn);

          // Page numbers
          for (let i = 1; i <= totalPages; i++) {
            // Simple truncation logic for pagination: show first, last, and surrounding pages
            if (totalPages > 6 && i !== 1 && i !== totalPages && Math.abs(i - currentPage) > 1) {
              if (i === 2 || i === totalPages - 1) {
                const ellipsis = document.createElement('span');
                ellipsis.className = 'text-slate-600 text-sm px-1';
                ellipsis.textContent = '...';
                paginationControls.appendChild(ellipsis);
              }
              continue;
            }

            const pageBtn = document.createElement('button');
            pageBtn.className = `w-8 h-8 rounded-lg flex items-center justify-center text-sm font-semibold transition-colors ${i === currentPage ? 'text-white bg-gradient-to-r from-violet-600 to-indigo-600' : 'text-slate-400 hover:bg-slate-800'}`;
            pageBtn.textContent = String(i);
            pageBtn.addEventListener('click', () => {
              state.page = i;
              refresh();
            });
            paginationControls.appendChild(pageBtn);
          }

          // Right Arrow
          const nextBtn = document.createElement('button');
          nextBtn.className = `w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 border border-slate-700 hover:border-slate-500 transition-colors ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : ''}`;
          nextBtn.innerHTML = '<span class="material-icons-round" style="font-size:16px">chevron_right</span>';
          if (currentPage < totalPages) {
            nextBtn.addEventListener('click', () => {
              state.page = currentPage + 1;
              refresh();
            });
          }
          paginationControls.appendChild(nextBtn);
        }

      } catch (error) {
        console.error(error);
        loadingState?.classList.add('hidden');
        errorState?.classList.remove('hidden');
      }
    }

    // Modal view details trigger
    const modal = byId('user-details-modal');
    const closeBtn = byId('close-modal-btn');
    const closeBtnBottom = byId('close-modal-btn-bottom');

    const closeModal = () => {
      modal?.classList.add('hidden');
    };

    closeBtn?.addEventListener('click', closeModal);
    closeBtnBottom?.addEventListener('click', closeModal);
    modal?.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    // Modals for Actions
    const confirmModal = byId('user-confirm-modal');
    const confirmTitle = byId('confirm-modal-title');
    const confirmMessage = byId('confirm-modal-message');
    const confirmActionBtn = byId('confirm-action-btn');
    const closeConfirmBtn = byId('close-confirm-modal-btn');
    let confirmCallback = null;

    function openConfirmModal(title, msg, onConfirm) {
      if (!confirmModal) return;
      confirmTitle.textContent = title;
      confirmMessage.textContent = msg;
      confirmCallback = onConfirm;
      confirmModal.classList.remove('hidden');
    }

    function closeConfirmModal() {
      confirmModal?.classList.add('hidden');
      confirmCallback = null;
    }

    closeConfirmBtn?.addEventListener('click', closeConfirmModal);
    confirmActionBtn?.addEventListener('click', () => {
      if (confirmCallback) confirmCallback();
    });

    const lockModal = byId('user-lock-modal');
    const lockForm = byId('user-lock-form');
    const lockUserIdInput = byId('lock-user-id');
    const lockDurationInput = byId('lock-duration');
    const lockReasonInput = byId('lock-reason');
    const closeLockBtn = byId('close-lock-modal-btn');

    function openLockModal(userId) {
      if (!lockModal) return;
      lockUserIdInput.value = userId;
      lockDurationInput.value = '60';
      lockReasonInput.value = '';
      lockModal.classList.remove('hidden');
    }

    closeLockBtn?.addEventListener('click', () => lockModal?.classList.add('hidden'));

    lockForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const userId = lockUserIdInput.value;
      const minutes = parseInt(lockDurationInput.value, 10);
      const reason = lockReasonInput.value;

      try {
        await apiFetch(`/admin/users/${userId}/lock`, {
          method: 'PATCH',
          body: { reason, minutes }
        });
        showToast('Account locked successfully');
        lockModal?.classList.add('hidden');
        refresh();
      } catch (err) {
        showToast(err.message || 'Failed to lock account', 'error');
      }
    });

    tableBody?.addEventListener('click', async (event) => {
      // Direct click on row or the visibility button
      const actionButton = event.target.closest('button[data-user-action]');
      const row = event.target.closest('tr.table-row');
      
      let userId = '';
      let userAction = 'view';

      if (actionButton) {
        userId = actionButton.getAttribute('data-user-id');
        userAction = actionButton.getAttribute('data-user-action');
      } else if (row) {
        userId = row.getAttribute('data-user-id');
      }

      if (!userId) return;

      // Handle other lifecycle actions
      if (userAction === 'lock') {
        openLockModal(userId);
        return;
      }
      if (userAction === 'deactivate') {
        openConfirmModal('Deactivate Account', 'Are you sure you want to deactivate this account? The user will not be able to log in.', async () => {
          try {
            await apiFetch(`/admin/users/${userId}/deactivate`, { method: 'PATCH' });
            showToast('Account deactivated successfully');
            closeConfirmModal();
            refresh();
          } catch (err) {
            showToast(err.message || 'Failed to deactivate account', 'error');
          }
        });
        return;
      }
      if (userAction === 'reactivate') {
        openConfirmModal('Reactivate Account', 'Are you sure you want to reactivate this account? The user will regain access immediately.', async () => {
          try {
            await apiFetch(`/admin/users/${userId}/reactivate`, { method: 'PATCH' });
            showToast('Account reactivated successfully');
            closeConfirmModal();
            refresh();
          } catch (err) {
            showToast(err.message || 'Failed to reactivate account', 'error');
          }
        });
        return;
      }
      if (userAction === 'unlock') {
        openConfirmModal('Unlock Account', 'Are you sure you want to unlock this account immediately?', async () => {
          try {
            await apiFetch(`/admin/users/${userId}/unlock`, { method: 'PATCH' });
            showToast('Account unlocked successfully');
            closeConfirmModal();
            refresh();
          } catch (err) {
            showToast(err.message || 'Failed to unlock account', 'error');
          }
        });
        return;
      }

      // View action
      try {
        const response = await apiFetch(`/v1/admin/users/${userId}`);
        const user = response.data?.user;
        const timeline = response.data?.timeline || [];
        if (!user) {
          showToast('User data could not be found', 'error');
          return;
        }

        const fullName = user.profile?.fullName || user.name || user.email;
        setText('modal-user-name', fullName);
        setText('modal-avatar', initials(fullName));
        setText('modal-user-email', user.email || '—');
        setText('modal-user-phone', user.profile?.phoneNumber || '—');
        setText('modal-user-id', user.profile?.rollNumber || user.profile?.employeeId || '—');
        setText('modal-user-branch', user.profile?.branch?.name || user.profile?.department || '—');
        
        // Role Badge
        const roleBadge = byId('modal-user-role-badge');
        if (roleBadge) {
          roleBadge.textContent = user.role.toUpperCase();
          roleBadge.className = getRoleBadge(user.role);
        }

        // Academic details conditional display
        const studentInfo = byId('modal-student-info');
        const facultyInfo = byId('modal-faculty-info');

        if (user.role === 'student') {
          studentInfo?.classList.remove('hidden');
          facultyInfo?.classList.add('hidden');
          setText('modal-user-semester', user.profile?.semester ? `Semester ${user.profile.semester}` : '—');
          setText('modal-user-academic-year', user.profile?.academicYear ? `Year ${user.profile.academicYear}` : '—');
        } else if (user.role === 'faculty') {
          studentInfo?.classList.add('hidden');
          facultyInfo?.classList.remove('hidden');
          setText('modal-user-designation', user.profile?.designation || 'Faculty Member');
        } else {
          studentInfo?.classList.add('hidden');
          facultyInfo?.classList.add('hidden');
        }

        // Approval Details
        if (user.isPending) {
          setText('modal-approved-by', '—');
          setText('modal-approved-date', '—');
          byId('modal-rejection-reason-container')?.classList.add('hidden');
        } else if (user.isRejected) {
          setText('modal-approved-by', '—');
          setText('modal-approved-date', '—');
          const rejectReason = user.rejectionReason || 'No reason specified';
          setText('modal-rejection-reason', rejectReason);
          byId('modal-rejection-reason-container')?.classList.remove('hidden');
        } else {
          const approverName = user.approvedBy?.profile?.fullName || user.approvedBy?.email || 'Administrator';
          setText('modal-approved-by', approverName);
          setText('modal-approved-date', user.approvedAt ? formatDate(user.approvedAt) : '—');
          byId('modal-rejection-reason-container')?.classList.add('hidden');
        }

        // Biometrics
        const biometricsEl = byId('modal-user-face-status');
        if (biometricsEl) {
          biometricsEl.textContent = user.faceRegistered 
            ? `Registered (${formatDate(user.faceRegistrationDate || user.createdAt)})`
            : 'Not Registered';
          biometricsEl.className = user.faceRegistered ? 'text-emerald-400 font-semibold' : 'text-slate-400';
        }

        setText('modal-user-last-login', user.lastLogin ? formatDate(user.lastLogin, { dateStyle: 'medium', timeStyle: 'short' }) : 'Never');
        setText('modal-user-login-count', String(user.loginCount || 0));

        const lockEl = byId('modal-user-lock-status');
        if (lockEl) {
          const now = new Date();
          const isLocked = user.accountLockedUntil && new Date(user.accountLockedUntil) > now;
          lockEl.textContent = isLocked ? 'Locked' : 'Unlocked';
          lockEl.className = isLocked ? 'text-red-400 font-semibold' : 'text-slate-400';
        }

        // Render Timeline
        const timelineContainer = byId('modal-timeline-container');
        if (timelineContainer) {
          if (!timeline || timeline.length === 0) {
            timelineContainer.innerHTML = '<div class="text-xs text-slate-500 text-center py-2">No timeline entries yet.</div>';
          } else {
            timelineContainer.innerHTML = timeline.map(entry => {
              const config = getTimelineActionConfig(entry.action);
              const adminName = entry.performedBy?.profile?.fullName || entry.performedBy?.email || 'System';
              const dateStr = formatDate(entry.createdAt, { dateStyle: 'medium', timeStyle: 'short' });
              return `
                <div class="flex items-start gap-2.5 text-xs py-1 border-b border-slate-800/40 last:border-b-0">
                  <span class="material-icons-round ${config.color} mt-0.5" style="font-size:16px">${config.icon}</span>
                  <div class="flex-1">
                    <div class="flex justify-between items-center">
                      <span class="font-medium text-slate-300">${config.label}</span>
                      <span class="text-[10px] text-slate-500">${dateStr}</span>
                    </div>
                    <p class="text-[10px] text-slate-400 mt-0.5">By: ${escapeHtml(adminName)}${entry.reason ? ` | Reason: ${escapeHtml(entry.reason)}` : ''}</p>
                  </div>
                </div>
              `;
            }).join('');
          }
        }

        modal?.classList.remove('hidden');

      } catch (error) {
        showToast(error.message || 'Failed to fetch user details', 'error');
      }
    });

    // Column sorting handler
    const sortColumns = ['name', 'role', 'branch', 'semester', 'createdAt'];
    sortColumns.forEach((colId) => {
      const header = byId(`sort-${colId}`);
      if (header) {
        header.addEventListener('click', () => {
          if (state.sort === colId) {
            state.order = state.order === 'asc' ? 'desc' : 'asc';
          } else {
            state.sort = colId;
            state.order = 'desc';
          }

          // Clear sort icons on all columns
          sortColumns.forEach((c) => {
            const icon = byId(`icon-sort-${c}`);
            if (icon) icon.textContent = '';
          });

          // Set active sort icon
          const activeIcon = byId(`icon-sort-${colId}`);
          if (activeIcon) {
            activeIcon.textContent = state.order === 'asc' ? 'arrow_upward' : 'arrow_downward';
          }

          state.page = 1;
          refresh();
        });
      }
    });

    // Listeners for searching & filtering
    const debouncedRefresh = debounce(() => {
      state.page = 1;
      refresh();
    }, 300);

    searchInput?.addEventListener('input', (event) => {
      state.search = event.target.value;
      debouncedRefresh();
    });

    roleFilter?.addEventListener('change', (event) => {
      state.role = event.target.value;
      state.page = 1;
      refresh();
    });

    branchFilter?.addEventListener('change', (event) => {
      state.branch = event.target.value;
      state.page = 1;
      refresh();
    });

    semesterFilter?.addEventListener('change', (event) => {
      state.semester = event.target.value;
      state.page = 1;
      refresh();
    });

    approvedFilter?.addEventListener('change', (event) => {
      state.approved = event.target.value;
      state.page = 1;
      refresh();
    });

    statusFilter?.addEventListener('change', (event) => {
      state.status = event.target.value;
      state.page = 1;
      refresh();
    });

    retryBtn?.addEventListener('click', () => {
      refresh();
    });

    // Initial load
    await refresh();
  }

  async function initAddUserPage() {
    const roleCards = ['student', 'faculty', 'admin'].map((role) => byId(`card-${role}`)).filter(Boolean);
    const roleState = { value: 'faculty' };
    const emailInput = byId('add-user-email');
    const submitButton = byId('add-user-submit');
    const tempPasswordValue = byId('generated-temp-password');
    const tempPasswordCopy = byId('copy-temp-password');
    const facultyFields = byId('faculty-fields');
    const studentFields = byId('student-fields');
    const recentBody = byId('recent-whitelisted-body');
    const facultyDepartment = byId('add-user-faculty-department');
    const facultyDesignation = byId('add-user-faculty-designation');
    const studentBranch = byId('add-user-student-branch');

    const updateRoleUi = (role) => {
      roleState.value = role;
      roleCards.forEach((card) => card.classList.remove('selected-student', 'selected-faculty', 'selected-admin'));
      byId(`card-${role}`)?.classList.add(`selected-${role}`);
      facultyFields?.classList.toggle('hidden', role !== 'faculty');
      studentFields?.classList.toggle('hidden', role !== 'student');
    };

    roleCards.forEach((card) => {
      card.addEventListener('click', () => updateRoleUi(card.id.replace('card-', '')));
    });

    updateRoleUi('faculty');

    ['add-user-year-pills', 'add-user-semester-pills'].forEach((containerId) => {
      const container = byId(containerId);
      container?.querySelectorAll('.pill-btn').forEach((button) => {
        button.addEventListener('click', () => setActivePill(containerId, button));
      });
    });

    let currentPassword = generateTempPassword();
    if (tempPasswordValue) tempPasswordValue.textContent = currentPassword;

    tempPasswordCopy?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(currentPassword);
        showToast('Temporary password copied to clipboard');
      } catch (_error) {
        showToast('Clipboard access is not available in this browser context.', 'error');
      }
    });

    async function refreshRecentUsers() {
      try {
        const response = await apiFetch('/admin/users?status=pending&limit=3');
        const users = response.data?.users || [];
        if (recentBody) {
          recentBody.innerHTML = users.map((user) => {
            const fullName = user.profile?.fullName || user.name || user.email;
            return `
              <tr class="table-row border-t border-slate-800/60">
                <td class="px-4 py-3">
                  <div class="flex items-center gap-2">
                    <div class="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white" style="background: linear-gradient(135deg,#7c3aed,#4f46e5)">${escapeHtml(initials(fullName))}</div>
                    <span class="text-slate-300 text-xs">${escapeHtml(user.email || '')}</span>
                  </div>
                </td>
                <td class="px-4 py-3"><span class="${getRoleBadge(user.role)}">${escapeHtml(user.role || '')}</span></td>
                <td class="px-4 py-3 text-xs text-slate-500">${escapeHtml(formatRelative(user.createdAt))}</td>
                <td class="px-4 py-3"><span class="${user.isPending ? 'badge-amber' : 'badge-green'}">${user.isPending ? 'Pending' : 'Registered'}</span></td>
              </tr>
            `;
          }).join('');
        }
      } catch (error) {
        showToast(error.message || 'Could not refresh recent users', 'error');
      }
    }

    submitButton?.addEventListener('click', async () => {
      const email = emailInput?.value.trim().toLowerCase();
      if (!email) {
        showToast('Email address is required.', 'error');
        return;
      }

      currentPassword = generateTempPassword();
      if (tempPasswordValue) tempPasswordValue.textContent = currentPassword;
      submitButton.disabled = true;

      const payload = {
        email,
        role: roleState.value,
        password: currentPassword,
        name: email.split('@')[0]
      };

      if (roleState.value === 'student') {
        payload.department = studentBranch?.value || '';
        payload.year = parseInt(getActivePillValue('add-user-year-pills') || '1', 10) || 1;
        payload.studentId = email.split('@')[0].toUpperCase();
      } else if (roleState.value === 'faculty') {
        payload.department = facultyDepartment?.value || '';
        payload.facultyId = `FAC-${Date.now().toString().slice(-6)}`;
        payload.designation = facultyDesignation?.value || '';
      }

      try {
        const response = await apiFetch('/admin/users', {
          method: 'POST',
          body: payload
        });
        showToast(response.message || 'User added successfully');
        await refreshRecentUsers();
      } catch (error) {
        showToast(error.message || 'Failed to add user', 'error');
      } finally {
        submitButton.disabled = false;
      }
    });

    await refreshRecentUsers();
  }

  async function initSubjectsPage() {
    const tableBody = byId('subjects-table-body');
    const branchFilter = byId('subject-branch-filter');
    const searchInput = byId('subject-search');
    const nameInput = byId('subject-name');
    const codeInput = byId('subject-code');
    const branchInput = byId('subject-branch');
    const yearGroup = byId('subject-year-group');
    const semesterGroup = byId('subject-semester-group');
    const creditsInput = byId('subject-credits');
    const descriptionInput = byId('subject-description');
    const submitButton = byId('subject-submit');
    const countLabel = byId('subjects-count');

    async function loadBranches() {
      try {
        const response = await apiFetch('/admin/branches');
        const branches = response.data || [];
        const branchOptions = ['<option value="">All Branches</option>'].concat(branches.map((branch) => {
          return `<option value="${escapeHtml(branch.name)}">${escapeHtml(branch.code || branch.name)}</option>`;
        })).join('');
        if (branchFilter) branchFilter.innerHTML = branchOptions;
        if (branchInput) {
          branchInput.innerHTML = ['<option value="">Select Branch</option>'].concat(branches.map((branch) => {
            return `<option value="${escapeHtml(branch.name)}">${escapeHtml(branch.code || branch.name)}</option>`;
          })).join('');
        }
      } catch (_error) {
        if (branchInput && !branchInput.children.length) {
          branchInput.innerHTML = '<option value="">Select Branch</option><option value="Computer Science">Computer Science</option><option value="Information Technology">Information Technology</option>';
        }
      }
    }

    async function loadSubjects() {
      const query = new URLSearchParams();
      if (branchFilter?.value) query.set('branch', branchFilter.value);
      if (searchInput?.value) query.set('search', searchInput.value);

      try {
        const response = await apiFetch(`/admin/subjects${query.toString() ? `?${query.toString()}` : ''}`);
        const subjects = response.data || [];
        if (tableBody) tableBody.innerHTML = renderSubjectRows(subjects);
        if (countLabel) countLabel.textContent = `Showing ${subjects.length} subject${subjects.length === 1 ? '' : 's'}`;
      } catch (error) {
        showToast(error.message || 'Failed to load subjects', 'error');
      }
    }

    const debouncedLoadSubjects = debounce(loadSubjects, 200);
    searchInput?.addEventListener('input', debouncedLoadSubjects);
    branchFilter?.addEventListener('change', loadSubjects);

    [yearGroup, semesterGroup].forEach((group) => {
      group?.querySelectorAll('.pill-btn').forEach((button) => {
        button.addEventListener('click', () => setActivePill(group.id, button));
      });
    });

    submitButton?.addEventListener('click', async () => {
      const payload = {
        name: nameInput?.value.trim(),
        code: codeInput?.value.trim().toUpperCase(),
        branch: branchInput?.value || branchFilter?.value || '',
        year: parseInt(getActivePillValue('subject-year-group') || '0', 10),
        semester: parseInt(getActivePillValue('subject-semester-group') || '0', 10),
        credits: parseInt(creditsInput?.value || '0', 10),
        description: descriptionInput?.value.trim() || ''
      };

      if (!payload.name || !payload.code || !payload.branch || !payload.year || !payload.semester) {
        showToast('Subject name, code, branch, year, and semester are required.', 'error');
        return;
      }

      submitButton.disabled = true;

      try {
        const response = await apiFetch('/admin/subjects', {
          method: 'POST',
          body: payload
        });
        showToast(response.message || 'Subject saved successfully');
        await loadSubjects();
      } catch (error) {
        showToast(error.message || 'Failed to save subject', 'error');
      } finally {
        submitButton.disabled = false;
      }
    });

    await loadBranches();
    await loadSubjects();
  }

  async function initPendingApprovalsPage() {
    const grid = byId('pending-approvals-grid');
    const countText = byId('pending-count-text');
    const countBadge = byId('pending-count-badge');
    const searchInput = byId('pending-search-input');
    const loadingOverlay = byId('pending-loading-overlay');
    const emptyState = byId('pending-empty-state');
    const errorState = byId('pending-error-state');
    const errorMessageEl = byId('pending-error-message');
    const retryBtn = byId('pending-retry-btn');
    const prevBtn = byId('pending-prev-page-btn');
    const nextBtn = byId('pending-next-page-btn');
    const paginationInfo = byId('pending-pagination-info');

    // Sidebar selectors
    const sidebarBadge = byId('sidebar-pending-badge');
    const sidebarName = byId('admin-sidebar-name');
    const sidebarEmail = byId('admin-sidebar-email');
    const sidebarAvatar = byId('admin-sidebar-avatar');

    // Load admin profile to update sidebar details
    try {
      const profileRes = await apiFetch('/admin/profile');
      const adminUser = profileRes.data?.user || profileRes.data;
      if (adminUser) {
        const adminFullName = adminUser.profile?.fullName || adminUser.name || adminUser.email || 'Admin';
        if (sidebarName) sidebarName.textContent = adminFullName;
        if (sidebarEmail) sidebarEmail.textContent = adminUser.email || '';
        if (sidebarAvatar) sidebarAvatar.textContent = initials(adminFullName);
      }
    } catch (e) {
      console.error('Sidebar profile load error:', e);
    }

    const state = {
      page: 1,
      limit: 6,
      search: ''
    };

    function renderPendingCards(users) {
      if (!users || users.length === 0) return '';
      return users.map((user) => {
        const fullName = user.profile?.fullName || user.name || user.email;
        const initialsVal = initials(fullName);
        const roleBadge = getRoleBadge(user.role);
        const formattedDate = formatDate(user.createdAt, { dateStyle: 'medium' });
        
        const isStudent = user.role === 'student';
        const idLabel = isStudent ? 'Roll No.' : 'Emp. ID';
        const idVal = isStudent ? (user.profile?.rollNumber || '—') : (user.profile?.employeeId || '—');
        const deptLabel = isStudent ? 'Branch' : 'Department';
        const deptVal = isStudent 
          ? (user.profile?.branch?.code || user.profile?.branch?.name || '—') 
          : (user.profile?.department || '—');

        return `
          <div class="approval-card p-5 fade-in">
            <div class="flex items-center justify-between mb-4">
              <span class="${roleBadge} text-xs">${user.role.toUpperCase()}</span>
              <span class="text-xs text-slate-500 flex items-center gap-1">
                <span class="material-icons-round text-[12px]">schedule</span>
                ${formattedDate}
              </span>
            </div>

            <div class="flex flex-col items-center text-center mb-5 cursor-pointer" data-view-user-id="${escapeHtml(user._id || user.id || '')}">
              <div class="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold text-white mb-3 shadow-lg bg-gradient-to-br from-violet-600 to-indigo-600">${escapeHtml(initialsVal)}</div>
              <h3 class="text-lg font-bold text-slate-100 hover:text-violet-400 transition-colors">${escapeHtml(fullName)}</h3>
              <p class="text-sm text-slate-400 mt-0.5">${escapeHtml(user.email || '')}</p>
            </div>

            <div class="space-y-2 mb-4 p-3 rounded-xl bg-slate-950/50">
              <div class="flex justify-between items-center text-xs">
                <span class="text-slate-500 flex items-center gap-1">
                  <span class="material-icons-round text-[12px]">badge</span> ${idLabel}
                </span>
                <span class="text-slate-300 font-semibold">${escapeHtml(idVal)}</span>
              </div>
              <div class="flex justify-between items-center text-xs border-t border-slate-800/50 pt-2">
                <span class="text-slate-500 flex items-center gap-1">
                  <span class="material-icons-round text-[12px]">account_tree</span> ${deptLabel}
                </span>
                <span class="text-slate-300 font-semibold">${escapeHtml(deptVal)}</span>
              </div>
              ${isStudent ? `
              <div class="flex justify-between items-center text-xs border-t border-slate-800/50 pt-2">
                <span class="text-slate-500 flex items-center gap-1">
                  <span class="material-icons-round text-[12px]">school</span> Semester
                </span>
                <span class="text-slate-300 font-semibold">Semester ${user.profile?.semester || '—'}</span>
              </div>
              ` : ''}
            </div>

            <div class="flex items-center gap-1.5 mb-4 px-2">
              <span class="material-icons-round text-emerald-400 text-[14px]">verified</span>
              <span class="text-xs text-emerald-400 font-medium">Registered via whitelist</span>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <button class="btn-approve flex items-center justify-center gap-1.5" data-approve-user-id="${escapeHtml(user._id || user.id || '')}">
                <span class="material-icons-round text-[16px]">check_circle</span> Approve
              </button>
              <button class="btn-reject flex items-center justify-center gap-1.5" data-reject-user-id="${escapeHtml(user._id || user.id || '')}">
                <span class="material-icons-round text-[16px]">cancel</span> Reject
              </button>
            </div>
          </div>
        `;
      }).join('');
    }

    async function refresh() {
      loadingOverlay?.classList.remove('hidden');
      emptyState?.classList.add('hidden');
      errorState?.classList.add('hidden');
      if (grid) grid.innerHTML = '';

      const query = new URLSearchParams();
      query.set('page', String(state.page));
      query.set('limit', String(state.limit));
      if (state.search) query.set('search', state.search);

      try {
        const response = await apiFetch(`/v1/admin/users/pending?${query.toString()}`);
        const data = response.data || {};
        const users = data.users || [];
        const totalUsers = data.totalUsers || 0;
        const totalPages = data.totalPages || 0;
        const currentPage = data.currentPage || 1;

        loadingOverlay?.classList.add('hidden');

        if (users.length === 0) {
          emptyState?.classList.remove('hidden');
          if (countText) countText.textContent = '0 awaiting';
          countBadge?.classList.add('hidden');
          if (sidebarBadge) sidebarBadge.classList.add('hidden');
          if (paginationInfo) paginationInfo.textContent = 'Showing page 0 of 0';
          if (prevBtn) prevBtn.disabled = true;
          if (nextBtn) nextBtn.disabled = true;
          return;
        }

        if (grid) grid.innerHTML = renderPendingCards(users);

        if (countText) countText.textContent = `${totalUsers} awaiting`;
        countBadge?.classList.remove('hidden');
        if (sidebarBadge) {
          sidebarBadge.textContent = String(totalUsers);
          sidebarBadge.classList.remove('hidden');
        }

        // Pagination buttons status
        if (paginationInfo) {
          paginationInfo.textContent = `Showing page ${currentPage} of ${totalPages} (Total: ${totalUsers} pending)`;
        }
        if (prevBtn) prevBtn.disabled = currentPage === 1;
        if (nextBtn) nextBtn.disabled = currentPage === totalPages;

      } catch (error) {
        console.error(error);
        loadingOverlay?.classList.add('hidden');
        if (errorMessageEl) errorMessageEl.textContent = error.message || 'Could not fetch pending approvals from the server.';
        errorState?.classList.remove('hidden');
      }
    }

    // Modal declarations & setup
    const detailsModal = byId('user-details-modal');
    const closeDetailsBtn = byId('close-modal-btn');
    const closeDetailsBtnBottom = byId('close-modal-btn-bottom');

    const closeDetails = () => detailsModal?.classList.add('hidden');
    closeDetailsBtn?.addEventListener('click', closeDetails);
    closeDetailsBtnBottom?.addEventListener('click', closeDetails);

    const approveModal = byId('pending-approve-modal');
    const closeApproveBtn = byId('close-approve-modal-btn');
    const confirmApproveBtn = byId('confirm-approve-btn');
    let targetedApproveUserId = '';

    const closeApproveModal = () => approveModal?.classList.add('hidden');
    closeApproveBtn?.addEventListener('click', closeApproveModal);

    confirmApproveBtn?.addEventListener('click', async () => {
      if (!targetedApproveUserId) return;
      confirmApproveBtn.disabled = true;
      try {
        await apiFetch(`/admin/users/${targetedApproveUserId}/approve`, { method: 'PATCH' });
        showToast('Registration approved successfully');
        closeApproveModal();
        await refresh();
      } catch (err) {
        showToast(err.message || 'Failed to approve registration', 'error');
      } finally {
        confirmApproveBtn.disabled = false;
      }
    });

    const rejectModal = byId('pending-reject-modal');
    const closeRejectBtn = byId('close-reject-modal-btn');
    const rejectForm = byId('pending-reject-form');
    const rejectUserIdInput = byId('reject-user-id');
    const rejectReasonInput = byId('reject-reason');

    const closeRejectModal = () => rejectModal?.classList.add('hidden');
    closeRejectBtn?.addEventListener('click', closeRejectModal);

    rejectForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const userId = rejectUserIdInput.value;
      const reason = rejectReasonInput.value;

      try {
        await apiFetch(`/admin/users/${userId}/reject`, {
          method: 'PATCH',
          body: { reason }
        });
        showToast('Registration rejected successfully');
        closeRejectModal();
        await refresh();
      } catch (err) {
        showToast(err.message || 'Failed to reject registration', 'error');
      }
    });

    // Grid Actions Event Delegation
    grid?.addEventListener('click', async (event) => {
      const viewCard = event.target.closest('[data-view-user-id]');
      const approveBtn = event.target.closest('button[data-approve-user-id]');
      const rejectBtn = event.target.closest('button[data-reject-user-id]');

      if (approveBtn) {
        targetedApproveUserId = approveBtn.getAttribute('data-approve-user-id');
        approveModal?.classList.remove('hidden');
        return;
      }

      if (rejectBtn) {
        const userId = rejectBtn.getAttribute('data-reject-user-id');
        rejectUserIdInput.value = userId;
        rejectReasonInput.value = '';
        rejectModal?.classList.remove('hidden');
        return;
      }

      if (viewCard) {
        const userId = viewCard.getAttribute('data-view-user-id');
        try {
          const response = await apiFetch(`/v1/admin/users/${userId}`);
          const user = response.data?.user;
          const timeline = response.data?.timeline || [];
          if (!user) {
            showToast('User data could not be found', 'error');
            return;
          }

          const fullName = user.profile?.fullName || user.name || user.email;
          setText('modal-user-name', fullName);
          setText('modal-avatar', initials(fullName));
          setText('modal-user-email', user.email || '—');
          setText('modal-user-phone', user.profile?.phoneNumber || '—');
          setText('modal-user-id', user.profile?.rollNumber || user.profile?.employeeId || '—');
          setText('modal-user-branch', user.profile?.branch?.name || user.profile?.department || '—');
          
          // Role Badge
          const roleBadge = byId('modal-user-role-badge');
          if (roleBadge) {
            roleBadge.textContent = user.role.toUpperCase();
            roleBadge.className = getRoleBadge(user.role);
          }

          // Academic details conditional display
          const studentInfo = byId('modal-student-info');
          const facultyInfo = byId('modal-faculty-info');

          if (user.role === 'student') {
            studentInfo?.classList.remove('hidden');
            facultyInfo?.classList.add('hidden');
            setText('modal-user-semester', user.profile?.semester ? `Semester ${user.profile.semester}` : '—');
            setText('modal-user-academic-year', user.profile?.academicYear ? `Year ${user.profile.academicYear}` : '—');
          } else if (user.role === 'faculty') {
            studentInfo?.classList.add('hidden');
            facultyInfo?.classList.remove('hidden');
            setText('modal-user-designation', user.profile?.designation || 'Faculty Member');
          } else {
            studentInfo?.classList.add('hidden');
            facultyInfo?.classList.add('hidden');
          }

          // Approval Details
          if (user.isPending) {
            setText('modal-approved-by', '—');
            setText('modal-approved-date', '—');
            byId('modal-rejection-reason-container')?.classList.add('hidden');
          } else if (user.isRejected) {
            setText('modal-approved-by', '—');
            setText('modal-approved-date', '—');
            const rejectReason = user.rejectionReason || 'No reason specified';
            setText('modal-rejection-reason', rejectReason);
            byId('modal-rejection-reason-container')?.classList.remove('hidden');
          } else {
            const approverName = user.approvedBy?.profile?.fullName || user.approvedBy?.email || 'Administrator';
            setText('modal-approved-by', approverName);
            setText('modal-approved-date', user.approvedAt ? formatDate(user.approvedAt) : '—');
            byId('modal-rejection-reason-container')?.classList.add('hidden');
          }

          // Biometrics
          const biometricsEl = byId('modal-user-face-status');
          if (biometricsEl) {
            biometricsEl.textContent = user.faceRegistered 
              ? `Registered (${formatDate(user.faceRegistrationDate || user.createdAt)})`
              : 'Not Registered';
            biometricsEl.className = user.faceRegistered ? 'text-emerald-400 font-semibold' : 'text-slate-400';
          }

          setText('modal-user-last-login', user.lastLogin ? formatDate(user.lastLogin, { dateStyle: 'medium', timeStyle: 'short' }) : 'Never');
          setText('modal-user-login-count', String(user.loginCount || 0));

          const lockEl = byId('modal-user-lock-status');
          if (lockEl) {
            const now = new Date();
            const isLocked = user.accountLockedUntil && new Date(user.accountLockedUntil) > now;
            lockEl.textContent = isLocked ? 'Locked' : 'Unlocked';
            lockEl.className = isLocked ? 'text-red-400 font-semibold' : 'text-slate-400';
          }

          // Render Timeline
          const timelineContainer = byId('modal-timeline-container');
          if (timelineContainer) {
            if (!timeline || timeline.length === 0) {
              timelineContainer.innerHTML = '<div class="text-xs text-slate-500 text-center py-2">No timeline entries yet.</div>';
            } else {
              timelineContainer.innerHTML = timeline.map(entry => {
                const config = getTimelineActionConfig(entry.action);
                const adminName = entry.performedBy?.profile?.fullName || entry.performedBy?.email || 'System';
                const dateStr = formatDate(entry.createdAt, { dateStyle: 'medium', timeStyle: 'short' });
                return `
                  <div class="flex items-start gap-2.5 text-xs py-1 border-b border-slate-800/40 last:border-b-0">
                    <span class="material-icons-round ${config.color} mt-0.5" style="font-size:16px">${config.icon}</span>
                    <div class="flex-1">
                      <div class="flex justify-between items-center">
                        <span class="font-medium text-slate-300">${config.label}</span>
                        <span class="text-[10px] text-slate-500">${dateStr}</span>
                      </div>
                      <p class="text-[10px] text-slate-400 mt-0.5">By: ${escapeHtml(adminName)}${entry.reason ? ` | Reason: ${escapeHtml(entry.reason)}` : ''}</p>
                    </div>
                  </div>
                `;
              }).join('');
            }
          }

          detailsModal?.classList.remove('hidden');

        } catch (error) {
          showToast(error.message || 'Failed to fetch user details', 'error');
        }
      }
    });

    // Pagination Click Controls
    prevBtn?.addEventListener('click', () => {
      if (state.page > 1) {
        state.page--;
        refresh();
      }
    });

    nextBtn?.addEventListener('click', () => {
      state.page++;
      refresh();
    });

    // Live search debounced
    const debouncedRefresh = debounce(() => {
      state.page = 1;
      refresh();
    }, 300);

    searchInput?.addEventListener('input', (e) => {
      state.search = e.target.value;
      debouncedRefresh();
    });

    retryBtn?.addEventListener('click', () => {
      refresh();
    });

    // Initial Load
    await refresh();
  }

  async function initBranchesPage() {
    const summaryCards = Array.from(document.querySelectorAll('.grid.grid-cols-3.gap-4.mb-6 > div'));
    const branchCardGrid = document.querySelector('.grid.grid-cols-3.gap-4:not(.mb-6)');
    const addBranchCard = document.querySelector('main .w-72 .card');

    const branchNameInput = addBranchCard?.querySelector('input[type="text"]');
    const branchCodeInput = addBranchCard?.querySelectorAll('input[type="text"]')?.[1];
    const durationSelect = addBranchCard?.querySelector('select');
    const descriptionInput = addBranchCard?.querySelector('textarea');
    const statusToggle = document.getElementById('toggle-status');
    const statusLabel = document.getElementById('status-label');
    const toggleKnob = document.getElementById('toggle-knob');
    const submitButton = addBranchCard?.querySelector('button.btn-primary');

    let branchActive = true;

    function setBranchToggle(active) {
      branchActive = active;
      if (statusToggle) statusToggle.style.background = active ? '#7c3aed' : '#475569';
      if (toggleKnob) toggleKnob.style.transform = active ? 'translateX(20px)' : 'translateX(0)';
      if (statusLabel) {
        statusLabel.textContent = active ? 'Active' : 'Inactive';
        statusLabel.className = active ? 'text-xs text-emerald-400 font-medium' : 'text-xs text-red-400 font-medium';
      }
    }

    async function loadBranches() {
      try {
        const response = await apiFetch('/admin/branches');
        const branches = response.data || [];
        const activeCount = branches.filter((branch) => branch.isActive !== false).length;

        if (summaryCards?.[0]) summaryCards[0].querySelector('p.text-xl')?.replaceChildren(document.createTextNode(String(branches.length)));
        if (summaryCards?.[1]) summaryCards[1].querySelector('p.text-xl')?.replaceChildren(document.createTextNode(String(activeCount)));

        if (branchCardGrid) {
          const colors = [
            'linear-gradient(90deg,#3b82f6,#6366f1)',
            'linear-gradient(90deg,#14b8a6,#06b6d4)',
            'linear-gradient(90deg,#f59e0b,#fbbf24)',
            'linear-gradient(90deg,#f97316,#fb923c)',
            'linear-gradient(90deg,#22c55e,#16a34a)',
            'linear-gradient(90deg,#ef4444,#dc2626)'
          ];

          branchCardGrid.innerHTML = branches.map((branch, index) => {
            const isActive = branch.isActive !== false;
            const statusClass = isActive ? 'badge-green' : 'badge-red';
            const statusText = isActive ? 'Active' : 'Inactive';
            const description = branch.description || '';
            const accent = colors[index % colors.length];

            return `
              <div class="branch-card fade-in">
                <div class="h-1.5" style="background: ${accent}"></div>
                <div class="p-5">
                  <div class="flex items-start justify-between mb-3">
                    <div>
                      <h3 class="text-lg font-bold text-slate-100">${escapeHtml(branch.code || branch.name || '')}</h3>
                      <p class="text-xs text-slate-500 mt-0.5">${escapeHtml(branch.name || '')}</p>
                    </div>
                    <button class="p-1.5 rounded-lg text-slate-500 hover:text-blue-400 hover:bg-blue-400/10 transition-colors" type="button" data-branch-edit="${escapeHtml(branch.id || branch._id || '')}">
                      <span class="material-icons-round text-[18px]">edit</span>
                    </button>
                  </div>
                  <div class="space-y-2.5 mb-4">
                    <div class="flex justify-between items-center text-xs">
                      <span class="text-slate-500 flex items-center gap-1.5"><span class="material-icons-round text-[14px] text-blue-400">info</span> Description</span>
                      <span class="text-slate-200 font-semibold text-right max-w-[9rem] truncate">${escapeHtml(description || '—')}</span>
                    </div>
                    <div class="flex justify-between items-center text-xs">
                      <span class="text-slate-500 flex items-center gap-1.5"><span class="material-icons-round text-[14px] text-blue-400">event</span> Duration</span>
                      <span class="text-slate-200 font-semibold">${escapeHtml(String(branch.duration || '4'))} years</span>
                    </div>
                    <div class="flex justify-between items-center text-xs">
                      <span class="text-slate-500 flex items-center gap-1.5"><span class="material-icons-round text-[14px] text-blue-400">layers</span> Code</span>
                      <span class="text-slate-200 font-semibold">${escapeHtml(branch.code || '—')}</span>
                    </div>
                  </div>
                  <span class="${statusClass}">${statusText}</span>
                </div>
              </div>
            `;
          }).join('');
        }
      } catch (error) {
        showToast(error.message || 'Failed to load branches', 'error');
      }
    }

    statusToggle?.addEventListener('click', () => setBranchToggle(!branchActive));
    setBranchToggle(true);

    submitButton?.addEventListener('click', async (event) => {
      event.preventDefault();

      const name = branchNameInput?.value.trim();
      const code = branchCodeInput?.value.trim();
      const description = descriptionInput?.value.trim() || '';

      if (!name) {
        showToast('Branch name is required.', 'error');
        return;
      }

      submitButton.disabled = true;

      try {
        const response = await apiFetch('/admin/branches', {
          method: 'POST',
          body: { name, code, description, duration: parseInt(durationSelect?.value || '4', 10), isActive: branchActive }
        });

        showToast(response.message || 'Branch added successfully');
        branchNameInput.value = '';
        if (branchCodeInput) branchCodeInput.value = '';
        if (descriptionInput) descriptionInput.value = '';
        setBranchToggle(true);
        await loadBranches();
      } catch (error) {
        showToast(error.message || 'Failed to add branch', 'error');
      } finally {
        submitButton.disabled = false;
      }
    });

    await loadBranches();
  }

  async function initAttendanceReportsPage() {
    const searchButton = document.querySelector('#panel-search button.btn-primary') || document.querySelector('#panel-search button');
    const searchInput = document.querySelector('#panel-search input[type="email"]');
    const overviewGenerateButton = document.querySelector('#panel-overview button.btn-primary');
    const tabSearch = document.getElementById('tab-search');
    const tabOverview = document.getElementById('tab-overview');

    window.switchTab = function switchTab(tab) {
      tabSearch?.classList.remove('active');
      tabOverview?.classList.remove('active');
      document.getElementById('panel-search')?.classList.add('hidden');
      document.getElementById('panel-overview')?.classList.add('hidden');
      document.getElementById(`tab-${tab}`)?.classList.add('active');
      document.getElementById(`panel-${tab}`)?.classList.remove('hidden');
    };

    async function runStudentSearch() {
      const email = searchInput?.value.trim().toLowerCase();
      if (!email) {
        showToast('Enter a student email to search.', 'error');
        return;
      }

      try {
        const response = await apiFetch(`/admin/attendance/student/${encodeURIComponent(email)}`);
        const record = response.data || {};
        const subjectTable = document.querySelector('#panel-search table tbody');

        if (subjectTable) {
          const rows = Array.isArray(record.attendanceRecords) ? record.attendanceRecords : [];
          subjectTable.innerHTML = rows.length ? rows.map((entry) => `
            <tr class="table-row border-t border-slate-800/40 transition-colors">
              <td class="px-5 py-4"><p class="text-slate-200 font-semibold text-sm">${escapeHtml(entry.subjectName || entry.subject?.name || 'Subject')}</p><span class="text-xs text-violet-400 font-mono">${escapeHtml(entry.subjectCode || entry.subject?.code || '')}</span></td>
              <td class="px-5 py-4 text-center text-slate-300 font-semibold">${escapeHtml(String(entry.totalClasses || '—'))}</td>
              <td class="px-5 py-4 text-center text-emerald-400 font-bold">${escapeHtml(String(entry.presentCount || '—'))}</td>
              <td class="px-5 py-4 text-center text-red-400 font-semibold">${escapeHtml(String(entry.absentCount || '—'))}</td>
              <td class="px-5 py-4"><div class="flex items-center gap-3"><div class="progress-bar-track"><div class="h-full rounded-full" style="width: ${Number(entry.percentage || 0)}%; background: linear-gradient(90deg,#10b981,#34d399)"></div></div><span class="text-emerald-400 font-bold text-sm w-12 text-right">${escapeHtml(String(entry.percentage || 0))}%</span></div></td>
            </tr>
          `).join('') : '<tr><td class="px-5 py-4 text-slate-500" colspan="5">No attendance records found.</td></tr>';
        }

        showToast('Student attendance loaded');
      } catch (error) {
        showToast(error.message || 'Failed to fetch student attendance', 'error');
      }
    }

    searchButton?.addEventListener('click', runStudentSearch);
    searchInput?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        runStudentSearch();
      }
    });

    overviewGenerateButton?.addEventListener('click', async (event) => {
      event.preventDefault();
      try {
        const response = await apiFetch('/admin/attendance/general');
        const rows = response.data || [];
        const tableBody = document.querySelector('#panel-overview tbody');
        if (tableBody && Array.isArray(rows) && rows.length) {
          tableBody.innerHTML = rows.map((row) => `
            <tr class="table-row border-t border-slate-800/40">
              <td class="px-5 py-3.5">${escapeHtml(row.name || row.studentName || 'Student')}</td>
              <td class="px-5 py-3.5 text-xs text-slate-400">${escapeHtml(row.branch || '—')} / ${escapeHtml(String(row.semester || '—'))}</td>
              <td class="px-5 py-3.5 text-xs text-slate-400">${escapeHtml(row.lowSubject || '—')}</td>
              <td class="px-5 py-3.5 text-center"><span class="badge-amber">${escapeHtml(String(row.percentage || 0))}%</span></td>
            </tr>
          `).join('');
        }
        showToast('Attendance overview refreshed');
      } catch (error) {
        showToast(error.message || 'Failed to load overview', 'error');
      }
    });
  }

  function initCommonGuards() {
    const requiredRole = document.body?.dataset?.requiresRole;
    if (!requiredRole) return;

    try {
      const raw = localStorage.getItem('smart_attendance_user') || localStorage.getItem('user');
      if (!raw) return redirectToLogin();
      const user = JSON.parse(raw);
      if (user?.role !== requiredRole) redirectToLogin();
    } catch (_error) {
      redirectToLogin();
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    initCommonGuards();

    if (page === 'login') {
      initLoginPage();
    } else if (page === 'admin-dashboard') {
      await initAdminDashboardPage();
    } else if (page === 'admin-profile') {
      await initAdminProfilePage();
    } else if (page === 'admin-users') {
      await loadUsersPage();
    } else if (page === 'admin-add-user') {
      await initAddUserPage();
    } else if (page === 'admin-subjects') {
      await initSubjectsPage();
    } else if (page === 'admin-pending-approvals') {
      await initPendingApprovalsPage();
    } else if (page === 'admin-branches') {
      await initBranchesPage();
    } else if (page === 'admin-attendance-reports') {
      await initAttendanceReportsPage();
    }
  });

  window.showNotice = showToast;
})();
