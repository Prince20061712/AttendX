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

  // --- Registration Logic ---
  const regSubmitBtn = document.getElementById('reg-submit-btn');
  if (regSubmitBtn) {
    regSubmitBtn.addEventListener('click', async () => {
      const emailInput = document.getElementById('reg-email') || document.getElementById('reg-email-display');
      const fullnameInput = document.getElementById('reg-fullname');
      const empidInput = document.getElementById('reg-empid');
      const deptInput = document.getElementById('reg-department');
      const passwordInput = document.getElementById('reg-password');
      const statusMsg = document.getElementById('reg-status-message');

      const email = emailInput ? (emailInput.value || emailInput.textContent).trim() : 'faculty@example.com';
      const fullName = fullnameInput ? fullnameInput.value.trim() : 'Faculty User';
      const employeeId = empidInput ? empidInput.value.trim() : '';
      const department = deptInput ? deptInput.value : '';
      const password = passwordInput ? passwordInput.value : 'FacultyPass@123';
      
      // Defaulting role to 'faculty' as the prototype UI is geared towards it
      const role = 'faculty';

      if (!email || !password || !fullName) {
        showToast('Email, Name, and Password are required.', 'error');
        return;
      }

      regSubmitBtn.disabled = true;
      regSubmitBtn.classList.add('opacity-70');
      regSubmitBtn.innerHTML = 'Registering... <span class="material-icons-round animate-spin text-[18px]">refresh</span>';
      
      if (statusMsg) {
        statusMsg.classList.add('hidden');
      }

      try {
        const response = await apiFetch('/auth/register', {
          method: 'POST',
          body: {
            email,
            password,
            role,
            name: fullName,
            profile: {
              fullName,
              employeeId,
              department
            }
          }
        });

        // Show pending message directly in UI instead of redirecting
        if (statusMsg) {
          statusMsg.textContent = response.message || 'Registration successful! Your account is pending admin approval.';
          statusMsg.className = 'mt-4 p-4 rounded-xl text-sm font-medium text-center bg-amber-500/10 text-amber-500 border border-amber-500/20';
          statusMsg.classList.remove('hidden');
        } else {
          showToast(response.message || 'Registration successful! Pending approval.', 'success');
        }

        // Keep button disabled after success to prevent double submission
        regSubmitBtn.innerHTML = 'Registered <span class="material-icons-round text-[18px]">check</span>';
      } catch (error) {
        if (statusMsg) {
          statusMsg.textContent = error.message || 'Registration failed';
          statusMsg.className = 'mt-4 p-4 rounded-xl text-sm font-medium text-center bg-red-500/10 text-red-500 border border-red-500/20';
          statusMsg.classList.remove('hidden');
        }
        showToast(error.message || 'Registration failed', 'error');
        
        // Re-enable button on error
        regSubmitBtn.disabled = false;
        regSubmitBtn.classList.remove('opacity-70');
        regSubmitBtn.innerHTML = 'Register <span class="material-icons-round text-[18px]">how_to_reg</span>';
      }
    });
  }

  async function initAdminDashboardPage() {
    if (!getToken()) {
      redirectToLogin();
      return;
    }

    try {
      // Fetch dynamic overview stats from overview endpoint
      const response = await apiFetch('/admin/reports/overview');
      const stats = response.data?.summary || {};
      const recentActivity = response.data?.recentActivity || {};
      
      // Update sidebar count & avatar details
      setText('sidebar-pending-count', stats.pendingApprovals ?? 0);
      const sidebarPending = byId('sidebar-pending-count');
      if (sidebarPending) {
        if (stats.pendingApprovals > 0) {
          sidebarPending.textContent = stats.pendingApprovals;
          sidebarPending.classList.remove('hidden');
        } else {
          sidebarPending.classList.add('hidden');
        }
      }

      // Update counters on dashboard page
      setText('dashboard-total-users', stats.totalUsers ?? 0);
      setText('dashboard-student-count', stats.students ?? 0);
      setText('dashboard-faculty-count', stats.faculty ?? 0);
      setText('dashboard-admins-count', stats.admins ?? 0);
      setText('dashboard-pending-count', stats.pendingApprovals ?? 0);
      setText('dashboard-rejected-count', stats.rejectedAccounts ?? 0);
      setText('dashboard-locked-count', stats.lockedAccounts ?? 0);
      setText('dashboard-inactive-count', stats.inactiveAccounts ?? 0);
      setText('dashboard-depts-count', stats.departments ?? 0);
      setText('dashboard-branches-count', stats.branches ?? 0);
      setText('dashboard-subjects-count', stats.subjects ?? 0);
      setText('dashboard-assignments-count', stats.teachingAssignments ?? 0);
      setText('dashboard-ay-count', stats.academicYears ?? 0);
      setText('dashboard-last-updated', formatRelative(response.data?.serverTime));

      const raw = localStorage.getItem('smart_attendance_user') || localStorage.getItem('user');
      if (raw) {
        const u = JSON.parse(raw);
        setText('dashboard-user-name', u.profile?.fullName || u.name || 'Administrator');
        setText('sidebar-username', u.profile?.fullName || u.name || 'Administrator');
        setText('sidebar-email', u.email || 'admin@attendx.test');
        const sideAvatar = byId('sidebar-avatar') || byId('admin-avatar');
        if (sideAvatar) {
          sideAvatar.textContent = initials(u.profile?.fullName || u.name || 'Administrator');
        }
      }

      // Render Recent Registrations
      const regs = recentActivity.recentRegistrations || [];
      setHtml('dashboard-recent-activity', regs.map(row => {
        const name = row.profile?.fullName || row.email;
        const roleClass = getRoleBadge(row.role);
        return `
          <tr class="table-row border-b border-slate-800/40 transition-colors">
            <td class="py-3">
              <div class="flex items-center gap-3">
                <div class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold bg-slate-700 text-slate-200">${escapeHtml(initials(name))}</div>
                <div>
                  <div class="text-slate-200 font-medium">${escapeHtml(name)}</div>
                  <div class="text-xs text-slate-500">${escapeHtml(row.email || '')}</div>
                </div>
              </div>
            </td>
            <td class="py-3"><span class="${roleClass}">${escapeHtml(row.role || 'user')}</span></td>
            <td class="py-3 text-slate-400 text-xs">${escapeHtml(formatRelative(row.createdAt))}</td>
          </tr>
        `;
      }).join('') || '<tr><td class="py-4 text-slate-500" colspan="3">No registrations yet.</td></tr>');

      // Fetch system status report metrics
      const health = await apiFetch('/admin/reports/system');
      const healthData = health.data || {};
      setText('dashboard-db-status', healthData.database === 'connected' ? 'Connected' : 'Disconnected');
      setText('dashboard-api-status', healthData.status === 'healthy' ? 'Operational' : 'Degraded');
      setText('dashboard-uptime', `${Math.round(healthData.uptime || 0)}s`);

      const memoryUsed = healthData.memory?.used || 0;
      const memoryTotal = healthData.memory?.total || 1;
      const memoryPercent = memoryTotal > 0 ? Math.round((memoryUsed / memoryTotal) * 100) : 0;
      setText('dashboard-memory-label', `${memoryUsed}MB / ${memoryTotal}MB`);
      setProgressBar('dashboard-memory-bar', memoryPercent);

      // Load Charts data dynamically
      loadChartsData();

    } catch (error) {
      showToast(error.message || 'Failed to load dashboard data', 'error');
    }
  }

  // Load Charts helper inside attendx-prototype
  async function loadChartsData() {
    try {
      const renderBarChart = (containerId, data) => {
        const container = byId(containerId);
        if (!container) return;
        if (!data || data.length === 0) {
          container.innerHTML = '<div class="py-4 text-center text-xs text-slate-500">No chart metrics data found</div>';
          return;
        }
        const maxVal = Math.max(...data.map(item => item.value), 1);
        container.innerHTML = data.map(item => {
          const percentage = Math.round((item.value / maxVal) * 100);
          return `
            <div class="flex items-center gap-4 text-xs">
              <span class="w-32 truncate text-slate-400 font-semibold">${escapeHtml(item.name)}</span>
              <div class="flex-1 h-3 rounded-full bg-slate-800/80 overflow-hidden">
                <div class="h-full bg-gradient-to-r from-violet-500 to-indigo-500 rounded-full chart-bar-fill" style="width:${percentage}%"></div>
              </div>
              <span class="w-10 text-right text-slate-200 font-bold">${item.value}</span>
            </div>
          `;
        }).join('');
      };

      // Users distribution
      const rolesRes = await apiFetch('/admin/reports/charts/users-by-role');
      renderBarChart('chart-roles-container', rolesRes.data || []);

      // Assignments by dept
      const assignRes = await apiFetch('/admin/reports/charts/assignments-by-dept');
      renderBarChart('chart-assignments-container', assignRes.data || []);

      // Faculty by dept
      const facRes = await apiFetch('/admin/reports/charts/faculty-by-dept');
      renderBarChart('chart-faculty-container', facRes.data || []);

      // Registrations per month
      const monthRes = await apiFetch('/admin/reports/charts/registrations-per-month');
      renderBarChart('chart-lifecycle-container', monthRes.data || []);

    } catch (err) {
      console.error('Error loading analytics charts:', err);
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
    const tableBody = byId('subject-table-body');
    const searchInput = byId('subject-search-input');
    const branchFilter = byId('subject-branch-filter');
    const semFilter = byId('subject-sem-filter');
    const ayFilter = byId('subject-ay-filter');
    const statusFilter = byId('subject-status-filter');
    
    const loadingOverlay = byId('subject-loading-overlay');
    const emptyState = byId('subject-empty-state');
    const errorState = byId('subject-error-state');
    const errorMessageEl = byId('subject-error-message');
    const retryBtn = byId('subject-retry-btn');
    
    const prevBtn = byId('subject-prev-page-btn');
    const nextBtn = byId('subject-next-page-btn');
    const paginationInfo = byId('subject-pagination-info');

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
      console.error(e);
    }

    // Load pending registrations count for sidebar badge
    try {
      const pendingRes = await apiFetch('/v1/admin/users/pending?limit=1');
      const totalPending = pendingRes.data?.totalUsers || 0;
      if (sidebarBadge) {
        if (totalPending > 0) {
          sidebarBadge.textContent = String(totalPending);
          sidebarBadge.classList.remove('hidden');
        } else {
          sidebarBadge.classList.add('hidden');
        }
      }
    } catch (e) {
      console.error(e);
    }

    const state = {
      page: 1,
      limit: 10,
      search: '',
      branch: '',
      semester: '',
      academicYear: '',
      isActive: statusFilter ? statusFilter.value : 'true'
    };

    // Load Branches & Academic Years into dropdown lists
    async function loadDropdowns() {
      try {
        const [branchesRes, ayRes] = await Promise.all([
          apiFetch('/v1/admin/branches?limit=100&isActive=true'),
          apiFetch('/v1/admin/academic-years')
        ]);
        const branches = branchesRes.data?.branches || [];
        const academicYearsData = ayRes.data || {};
        const availableYears = academicYearsData.availableAcademicYears || [];

        // Branch filter and dropdown options
        const branchOpts = ['<option value="">All Branches</option>'].concat(branches.map(b => 
          `<option value="${escapeHtml(b._id || b.id)}">${escapeHtml(b.code || b.name)}</option>`
        )).join('');
        if (branchFilter) branchFilter.innerHTML = branchOpts;

        const addBranchSelect = byId('add-subject-branch');
        const editBranchSelect = byId('edit-subject-branch');
        const selectBranchOpts = ['<option value="">Select Branch</option>'].concat(branches.map(b =>
          `<option value="${escapeHtml(b._id || b.id)}">${escapeHtml(b.name)} (${escapeHtml(b.code)})</option>`
        )).join('');
        if (addBranchSelect) addBranchSelect.innerHTML = selectBranchOpts;
        if (editBranchSelect) editBranchSelect.innerHTML = selectBranchOpts;

        // Academic Year filter & dropdown options
        const ayOpts = ['<option value="">All Academic Years</option>'].concat(availableYears.map(y =>
          `<option value="${escapeHtml(y)}">${escapeHtml(y)}</option>`
        )).join('');
        if (ayFilter) ayFilter.innerHTML = ayOpts;

        const addAySelect = byId('add-subject-ay');
        const editAySelect = byId('edit-subject-ay');
        const selectAyOpts = ['<option value="">Select Academic Year</option>'].concat(availableYears.map(y =>
          `<option value="${escapeHtml(y)}" ${y === academicYearsData.currentAcademicYear ? 'selected' : ''}>${escapeHtml(y)}</option>`
        )).join('');
        if (addAySelect) addAySelect.innerHTML = selectAyOpts;
        if (editAySelect) editAySelect.innerHTML = selectAyOpts;

      } catch (error) {
        console.error('Failed to load dropdowns:', error);
      }
    }

    async function refresh() {
      loadingOverlay?.classList.remove('hidden');
      emptyState?.classList.add('hidden');
      errorState?.classList.add('hidden');
      if (tableBody) tableBody.innerHTML = '';

      const query = new URLSearchParams();
      query.set('page', String(state.page));
      query.set('limit', String(state.limit));
      if (state.search) query.set('search', state.search);
      if (state.branch) query.set('branch', state.branch);
      if (state.semester) query.set('semester', state.semester);
      if (state.academicYear) query.set('academicYear', state.academicYear);
      if (state.isActive) query.set('isActive', state.isActive);

      try {
        const response = await apiFetch(`/v1/admin/subjects?${query.toString()}`);
        const data = response.data || {};
        const subjects = data.subjects || [];
        const total = data.totalSubjects || 0;
        const totalPages = data.totalPages || 0;
        const currentPage = data.currentPage || 1;

        loadingOverlay?.classList.add('hidden');

        if (subjects.length === 0) {
          emptyState?.classList.remove('hidden');
          if (paginationInfo) paginationInfo.textContent = 'Showing page 0 of 0';
          if (prevBtn) prevBtn.disabled = true;
          if (nextBtn) nextBtn.disabled = true;
          return;
        }

        if (tableBody) {
          tableBody.innerHTML = subjects.map(sub => {
            const statusClass = sub.isActive ? 'badge-green' : 'badge-red';
            const statusText = sub.isActive ? 'Active' : 'Inactive';
            const branchName = sub.branch?.code || sub.branch?.name || '—';
            
            return `
              <tr class="table-row border-t border-slate-800/50 transition-colors">
                <td class="px-5 py-4"><span class="font-mono text-xs font-bold text-violet-400 bg-violet-400/10 px-2 py-1 rounded-md">${escapeHtml(sub.code)}</span></td>
                <td class="px-5 py-4 text-slate-200 font-medium">${escapeHtml(sub.name)}</td>
                <td class="px-5 py-4"><span class="text-xs font-semibold text-blue-400 bg-blue-400/10 px-2 py-1 rounded-md">${escapeHtml(branchName)}</span></td>
                <td class="px-5 py-4 text-center text-slate-400 text-xs">${escapeHtml(String(sub.year))}</td>
                <td class="px-5 py-4 text-center text-slate-400 text-xs">${escapeHtml(String(sub.semester))}</td>
                <td class="px-5 py-4 text-center text-slate-300 text-xs font-semibold">${escapeHtml(String(sub.credits))}</td>
                <td class="px-5 py-4 text-center text-slate-400 text-xs capitalize">${escapeHtml(sub.type || 'core')}</td>
                <td class="px-5 py-4 text-center"><span class="${statusClass}">${statusText}</span></td>
                <td class="px-5 py-4 text-center">
                  <div class="flex items-center justify-center gap-1.5">
                    <button class="p-1.5 rounded-lg text-slate-500 hover:text-blue-400 hover:bg-blue-400/10 transition-colors" data-edit-id="${escapeHtml(sub._id || sub.id)}">
                      <span class="material-icons-round text-[16px]">edit</span>
                    </button>
                    ${sub.isActive ? `
                      <button class="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-400/10 transition-colors" data-deactivate-id="${escapeHtml(sub._id || sub.id)}">
                        <span class="material-icons-round text-[16px]">block</span>
                      </button>
                    ` : `
                      <button class="p-1.5 rounded-lg text-slate-500 hover:text-emerald-400 hover:bg-emerald-400/10 transition-colors" data-reactivate-id="${escapeHtml(sub._id || sub.id)}">
                        <span class="material-icons-round text-[16px]">settings_backup_restore</span>
                      </button>
                    `}
                  </div>
                </td>
              </tr>
            `;
          }).join('');
        }

        if (paginationInfo) {
          paginationInfo.textContent = `Showing page ${currentPage} of ${totalPages} (Total: ${total} subjects)`;
        }
        if (prevBtn) prevBtn.disabled = currentPage === 1;
        if (nextBtn) nextBtn.disabled = currentPage === totalPages;

      } catch (error) {
        console.error(error);
        loadingOverlay?.classList.add('hidden');
        if (errorMessageEl) errorMessageEl.textContent = error.message || 'Error loading subjects.';
        errorState?.classList.remove('hidden');
      }
    }

    // Modal Triggers
    const addModal = byId('add-subject-modal');
    const editModal = byId('edit-subject-modal');
    const confirmModal = byId('subject-confirm-modal');
    
    const addTrigger = byId('add-subject-trigger');
    const addForm = byId('add-subject-form');
    const editForm = byId('edit-subject-form');
    
    // Close modal triggers
    byId('close-add-modal-btn')?.addEventListener('click', () => addModal?.classList.add('hidden'));
    byId('close-edit-modal-btn')?.addEventListener('click', () => editModal?.classList.add('hidden'));
    byId('close-confirm-modal-btn')?.addEventListener('click', () => confirmModal?.classList.add('hidden'));

    addTrigger?.addEventListener('click', () => {
      addForm?.reset();
      addModal?.classList.remove('hidden');
    });

    addForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: byId('add-subject-name').value.trim(),
        code: byId('add-subject-code').value.trim(),
        branch: byId('add-subject-branch').value,
        year: parseInt(byId('add-subject-year').value),
        semester: parseInt(byId('add-subject-sem').value),
        credits: parseInt(byId('add-subject-credits').value),
        type: byId('add-subject-type').value,
        academicYear: byId('add-subject-ay').value,
        description: byId('add-subject-desc').value.trim()
      };

      try {
        await apiFetch('/v1/admin/subjects', { method: 'POST', body: payload });
        showToast('Subject created successfully');
        addModal?.classList.add('hidden');
        await refresh();
      } catch (err) {
        showToast(err.message || 'Failed to create subject', 'error');
      }
    });

    editForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = byId('edit-subject-id').value;
      const payload = {
        name: byId('edit-subject-name').value.trim(),
        code: byId('edit-subject-code').value.trim(),
        branch: byId('edit-subject-branch').value,
        year: parseInt(byId('edit-subject-year').value),
        semester: parseInt(byId('edit-subject-sem').value),
        credits: parseInt(byId('edit-subject-credits').value),
        type: byId('edit-subject-type').value,
        academicYear: byId('edit-subject-ay').value,
        description: byId('edit-subject-desc').value.trim()
      };

      try {
        await apiFetch(`/v1/admin/subjects/${id}`, { method: 'PUT', body: payload });
        showToast('Subject updated successfully');
        editModal?.classList.add('hidden');
        await refresh();
      } catch (err) {
        showToast(err.message || 'Failed to update subject', 'error');
      }
    });

    // Table Actions
    tableBody?.addEventListener('click', async (e) => {
      const editBtn = e.target.closest('button[data-edit-id]');
      const deactivateBtn = e.target.closest('button[data-deactivate-id]');
      const reactivateBtn = e.target.closest('button[data-reactivate-id]');

      if (editBtn) {
        const id = editBtn.getAttribute('data-edit-id');
        try {
          const res = await apiFetch(`/v1/admin/subjects/${id}`);
          const sub = res.data?.subject || res.data;
          if (sub) {
            byId('edit-subject-id').value = id;
            byId('edit-subject-name').value = sub.name;
            byId('edit-subject-code').value = sub.code;
            byId('edit-subject-branch').value = sub.branch?._id || sub.branch || '';
            byId('edit-subject-year').value = String(sub.year);
            byId('edit-subject-sem').value = String(sub.semester);
            byId('edit-subject-credits').value = String(sub.credits);
            byId('edit-subject-type').value = sub.type || 'core';
            byId('edit-subject-ay').value = sub.academicYear || '';
            byId('edit-subject-desc').value = sub.description || '';
            editModal?.classList.remove('hidden');
          }
        } catch (err) {
          showToast(err.message || 'Failed to fetch subject details', 'error');
        }
      }

      if (deactivateBtn) {
        const id = deactivateBtn.getAttribute('data-deactivate-id');
        const confirmBtn = byId('confirm-action-btn');
        const confirmMsg = byId('subject-confirm-message');
        if (confirmMsg) confirmMsg.textContent = 'Are you sure you want to deactivate this subject?';
        
        confirmModal?.classList.remove('hidden');
        
        const handler = async () => {
          try {
            await apiFetch(`/v1/admin/subjects/${id}/deactivate`, { method: 'PATCH' });
            showToast('Subject deactivated successfully');
            confirmModal?.classList.add('hidden');
            await refresh();
          } catch (err) {
            showToast(err.message || 'Failed to deactivate subject', 'error');
          } finally {
            confirmBtn.removeEventListener('click', handler);
          }
        };
        confirmBtn.onclick = handler;
      }

      if (reactivateBtn) {
        const id = reactivateBtn.getAttribute('data-reactivate-id');
        try {
          await apiFetch(`/v1/admin/subjects/${id}/reactivate`, { method: 'PATCH' });
          showToast('Subject reactivated successfully');
          await refresh();
        } catch (err) {
          showToast(err.message || 'Failed to reactivate subject', 'error');
        }
      }
    });

    // Filtering & pagination changes
    branchFilter?.addEventListener('change', (e) => {
      state.branch = e.target.value;
      state.page = 1;
      refresh();
    });
    semFilter?.addEventListener('change', (e) => {
      state.semester = e.target.value;
      state.page = 1;
      refresh();
    });
    ayFilter?.addEventListener('change', (e) => {
      state.academicYear = e.target.value;
      state.page = 1;
      refresh();
    });
    statusFilter?.addEventListener('change', (e) => {
      state.isActive = e.target.value;
      state.page = 1;
      refresh();
    });

    // Pagination controls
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

    // Search bar input
    const debouncedRefresh = debounce(() => {
      state.page = 1;
      refresh();
    }, 300);

    searchInput?.addEventListener('input', (e) => {
      state.search = e.target.value;
      debouncedRefresh();
    });

    retryBtn?.addEventListener('click', refresh);

    await loadDropdowns();
    await refresh();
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
  async function initDepartmentsPage() {
    const tableBody = byId('dept-table-body');
    const searchInput = byId('dept-search-input');
    const statusFilter = byId('dept-status-filter');
    
    const loadingOverlay = byId('dept-loading-overlay');
    const emptyState = byId('dept-empty-state');
    const errorState = byId('dept-error-state');
    const errorMessageEl = byId('dept-error-message');
    const retryBtn = byId('dept-retry-btn');
    
    const prevBtn = byId('dept-prev-page-btn');
    const nextBtn = byId('dept-next-page-btn');
    const paginationInfo = byId('dept-pagination-info');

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
      console.error(e);
    }

    // Load pending registrations count for sidebar badge
    try {
      const pendingRes = await apiFetch('/v1/admin/users/pending?limit=1');
      const totalPending = pendingRes.data?.totalUsers || 0;
      if (sidebarBadge) {
        if (totalPending > 0) {
          sidebarBadge.textContent = String(totalPending);
          sidebarBadge.classList.remove('hidden');
        } else {
          sidebarBadge.classList.add('hidden');
        }
      }
    } catch (e) {
      console.error(e);
    }

    const state = {
      page: 1,
      limit: 10,
      search: '',
      isActive: statusFilter ? statusFilter.value : 'true'
    };

    async function refresh() {
      loadingOverlay?.classList.remove('hidden');
      emptyState?.classList.add('hidden');
      errorState?.classList.add('hidden');
      if (tableBody) tableBody.innerHTML = '';

      const query = new URLSearchParams();
      query.set('page', String(state.page));
      query.set('limit', String(state.limit));
      if (state.search) query.set('search', state.search);
      if (state.isActive) query.set('isActive', state.isActive);

      try {
        const response = await apiFetch(`/v1/admin/departments?${query.toString()}`);
        const data = response.data || {};
        const departments = data.departments || [];
        const total = data.totalDepartments || 0;
        const totalPages = data.totalPages || 0;
        const currentPage = data.currentPage || 1;

        loadingOverlay?.classList.add('hidden');

        if (departments.length === 0) {
          emptyState?.classList.remove('hidden');
          if (paginationInfo) paginationInfo.textContent = 'Showing page 0 of 0';
          if (prevBtn) prevBtn.disabled = true;
          if (nextBtn) nextBtn.disabled = true;
          return;
        }

        if (tableBody) {
          tableBody.innerHTML = departments.map(d => {
            const statusClass = d.isActive ? 'badge-green' : 'badge-red';
            const statusText = d.isActive ? 'Active' : 'Inactive';
            return `
              <tr class="table-row border-t border-slate-800/50 transition-colors">
                <td class="px-5 py-4"><span class="font-mono text-xs font-bold text-violet-400 bg-violet-400/10 px-2 py-1 rounded-md">${escapeHtml(d.code)}</span></td>
                <td class="px-5 py-4 text-slate-200 font-medium">${escapeHtml(d.name)}</td>
                <td class="px-5 py-4 text-slate-400 text-xs">${escapeHtml(d.description || '—')}</td>
                <td class="px-5 py-4 text-center"><span class="${statusClass}">${statusText}</span></td>
                <td class="px-5 py-4 text-center">
                  <div class="flex items-center justify-center gap-1.5">
                    <button class="p-1.5 rounded-lg text-slate-500 hover:text-blue-400 hover:bg-blue-400/10 transition-colors" data-edit-id="${escapeHtml(d._id || d.id)}">
                      <span class="material-icons-round text-[16px]">edit</span>
                    </button>
                    ${d.isActive ? `
                      <button class="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-400/10 transition-colors" data-deactivate-id="${escapeHtml(d._id || d.id)}">
                        <span class="material-icons-round text-[16px]">block</span>
                      </button>
                    ` : `
                      <button class="p-1.5 rounded-lg text-slate-500 hover:text-emerald-400 hover:bg-emerald-400/10 transition-colors" data-reactivate-id="${escapeHtml(d._id || d.id)}">
                        <span class="material-icons-round text-[16px]">settings_backup_restore</span>
                      </button>
                    `}
                  </div>
                </td>
              </tr>
            `;
          }).join('');
        }

        if (paginationInfo) {
          paginationInfo.textContent = `Showing page ${currentPage} of ${totalPages} (Total: ${total} departments)`;
        }
        if (prevBtn) prevBtn.disabled = currentPage === 1;
        if (nextBtn) nextBtn.disabled = currentPage === totalPages;

      } catch (error) {
        console.error(error);
        loadingOverlay?.classList.add('hidden');
        if (errorMessageEl) errorMessageEl.textContent = error.message || 'Error loading departments.';
        errorState?.classList.remove('hidden');
      }
    }

    // Modal Triggers
    const addModal = byId('add-dept-modal');
    const editModal = byId('edit-dept-modal');
    const confirmModal = byId('dept-confirm-modal');
    
    const addTrigger = byId('add-dept-trigger');
    const addForm = byId('add-dept-form');
    const editForm = byId('edit-dept-form');
    
    byId('close-add-modal-btn')?.addEventListener('click', () => addModal?.classList.add('hidden'));
    byId('close-edit-modal-btn')?.addEventListener('click', () => editModal?.classList.add('hidden'));
    byId('close-confirm-modal-btn')?.addEventListener('click', () => confirmModal?.classList.add('hidden'));

    addTrigger?.addEventListener('click', () => {
      addForm?.reset();
      addModal?.classList.remove('hidden');
    });

    addForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = byId('add-dept-name').value.trim();
      const code = byId('add-dept-code').value.trim();
      const description = byId('add-dept-desc').value.trim();

      try {
        await apiFetch('/v1/admin/departments', {
          method: 'POST',
          body: { name, code, description }
        });
        showToast('Department created successfully');
        addModal?.classList.add('hidden');
        await refresh();
      } catch (err) {
        showToast(err.message || 'Failed to create department', 'error');
      }
    });

    editForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = byId('edit-dept-id').value;
      const name = byId('edit-dept-name').value.trim();
      const code = byId('edit-dept-code').value.trim();
      const description = byId('edit-dept-desc').value.trim();

      try {
        await apiFetch(`/v1/admin/departments/${id}`, {
          method: 'PUT',
          body: { name, code, description }
        });
        showToast('Department updated successfully');
        editModal?.classList.add('hidden');
        await refresh();
      } catch (err) {
        showToast(err.message || 'Failed to update department', 'error');
      }
    });

    tableBody?.addEventListener('click', async (e) => {
      const editBtn = e.target.closest('button[data-edit-id]');
      const deactivateBtn = e.target.closest('button[data-deactivate-id]');
      const reactivateBtn = e.target.closest('button[data-reactivate-id]');

      if (editBtn) {
        const id = editBtn.getAttribute('data-edit-id');
        try {
          const res = await apiFetch(`/v1/admin/departments/${id}`);
          const dept = res.data?.department || res.data;
          if (dept) {
            byId('edit-dept-id').value = id;
            byId('edit-dept-name').value = dept.name;
            byId('edit-dept-code').value = dept.code;
            byId('edit-dept-desc').value = dept.description || '';
            editModal?.classList.remove('hidden');
          }
        } catch (err) {
          showToast(err.message || 'Failed to fetch department details', 'error');
        }
      }

      if (deactivateBtn) {
        const id = deactivateBtn.getAttribute('data-deactivate-id');
        const confirmBtn = byId('confirm-action-btn');
        confirmModal?.classList.remove('hidden');
        
        const handler = async () => {
          try {
            await apiFetch(`/v1/admin/departments/${id}/deactivate`, { method: 'PATCH' });
            showToast('Department deactivated successfully');
            confirmModal?.classList.add('hidden');
            await refresh();
          } catch (err) {
            showToast(err.message || 'Failed to deactivate department', 'error');
          } finally {
            confirmBtn.removeEventListener('click', handler);
          }
        };
        confirmBtn.onclick = handler;
      }

      if (reactivateBtn) {
        const id = reactivateBtn.getAttribute('data-reactivate-id');
        try {
          await apiFetch(`/v1/admin/departments/${id}/reactivate`, { method: 'PATCH' });
          showToast('Department reactivated successfully');
          await refresh();
        } catch (err) {
          showToast(err.message || 'Failed to reactivate department', 'error');
        }
      }
    });

    statusFilter?.addEventListener('change', (e) => {
      state.isActive = e.target.value;
      state.page = 1;
      refresh();
    });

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

    const debouncedRefresh = debounce(() => {
      state.page = 1;
      refresh();
    }, 300);

    searchInput?.addEventListener('input', (e) => {
      state.search = e.target.value;
      debouncedRefresh();
    });

    retryBtn?.addEventListener('click', refresh);

    await refresh();
  }

  async function initBranchesPage() {
    const grid = byId('branch-grid');
    const searchInput = byId('branch-search-input');
    const deptFilter = byId('branch-dept-filter');
    const statusFilter = byId('branch-status-filter');
    
    const loadingOverlay = byId('branch-loading-overlay');
    const emptyState = byId('branch-empty-state');
    const errorState = byId('branch-error-state');
    const errorMessageEl = byId('branch-error-message');
    const retryBtn = byId('branch-retry-btn');
    
    const prevBtn = byId('branch-prev-page-btn');
    const nextBtn = byId('branch-next-page-btn');
    const paginationInfo = byId('branch-pagination-info');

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
      console.error(e);
    }

    // Load pending registrations count for sidebar badge
    try {
      const pendingRes = await apiFetch('/v1/admin/users/pending?limit=1');
      const totalPending = pendingRes.data?.totalUsers || 0;
      if (sidebarBadge) {
        if (totalPending > 0) {
          sidebarBadge.textContent = String(totalPending);
          sidebarBadge.classList.remove('hidden');
        } else {
          sidebarBadge.classList.add('hidden');
        }
      }
    } catch (e) {
      console.error(e);
    }

    const state = {
      page: 1,
      limit: 6,
      search: '',
      department: '',
      isActive: statusFilter ? statusFilter.value : 'true'
    };

    // Load active departments list to populate filtering and creation select options
    async function loadDepartments() {
      try {
        const res = await apiFetch('/v1/admin/departments?limit=100&isActive=true');
        const depts = res.data?.departments || [];
        
        // Populate Filter list
        const filterOpts = ['<option value="">All Departments</option>'].concat(depts.map(d =>
          `<option value="${escapeHtml(d._id || d.id)}">${escapeHtml(d.name)}</option>`
        )).join('');
        if (deptFilter) deptFilter.innerHTML = filterOpts;

        // Populate Add and Edit selects
        const addSelect = byId('add-branch-dept');
        const editSelect = byId('edit-branch-dept');
        const selectOpts = ['<option value="">Select Department</option>'].concat(depts.map(d =>
          `<option value="${escapeHtml(d._id || d.id)}">${escapeHtml(d.name)}</option>`
        )).join('');
        if (addSelect) addSelect.innerHTML = selectOpts;
        if (editSelect) editSelect.innerHTML = selectOpts;

      } catch (error) {
        console.error('Failed to load departments options:', error);
      }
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
      if (state.department) query.set('department', state.department);
      if (state.isActive) query.set('isActive', state.isActive);

      try {
        const response = await apiFetch(`/v1/admin/branches?${query.toString()}`);
        const data = response.data || {};
        const branches = data.branches || [];
        const total = data.totalBranches || 0;
        const totalPages = data.totalPages || 0;
        const currentPage = data.currentPage || 1;

        loadingOverlay?.classList.add('hidden');

        if (branches.length === 0) {
          emptyState?.classList.remove('hidden');
          if (paginationInfo) paginationInfo.textContent = 'Showing page 0 of 0';
          if (prevBtn) prevBtn.disabled = true;
          if (nextBtn) nextBtn.disabled = true;
          return;
        }

        const colors = [
          'linear-gradient(90deg,#3b82f6,#6366f1)',
          'linear-gradient(90deg,#14b8a6,#06b6d4)',
          'linear-gradient(90deg,#f59e0b,#fbbf24)',
          'linear-gradient(90deg,#f97316,#fb923c)',
          'linear-gradient(90deg,#22c55e,#16a34a)',
          'linear-gradient(90deg,#ef4444,#dc2626)'
        ];

        if (grid) {
          grid.innerHTML = branches.map((branch, index) => {
            const accent = colors[index % colors.length];
            const statusClass = branch.isActive ? 'badge-green' : 'badge-red';
            const statusText = branch.isActive ? 'Active' : 'Inactive';
            const deptName = branch.department?.name || '—';

            return `
              <div class="branch-card fade-in">
                <div class="h-1.5" style="background: ${accent}"></div>
                <div class="p-5">
                  <div class="flex items-start justify-between mb-3">
                    <div>
                      <h3 class="text-lg font-bold text-slate-100">${escapeHtml(branch.code)}</h3>
                      <p class="text-xs text-slate-500 mt-0.5">${escapeHtml(branch.name)}</p>
                    </div>
                    <div class="flex gap-1">
                      <button class="p-1.5 rounded-lg text-slate-500 hover:text-blue-400 hover:bg-blue-400/10 transition-colors" data-edit-id="${escapeHtml(branch._id || branch.id)}">
                        <span class="material-icons-round text-[18px]">edit</span>
                      </button>
                      ${branch.isActive ? `
                        <button class="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-400/10 transition-colors" data-deactivate-id="${escapeHtml(branch._id || branch.id)}">
                          <span class="material-icons-round text-[18px]">block</span>
                        </button>
                      ` : `
                        <button class="p-1.5 rounded-lg text-slate-500 hover:text-emerald-400 hover:bg-emerald-400/10 transition-colors" data-reactivate-id="${escapeHtml(branch._id || branch.id)}">
                          <span class="material-icons-round text-[18px]">settings_backup_restore</span>
                        </button>
                      `}
                    </div>
                  </div>
                  <div class="space-y-2.5 mb-4">
                    <div class="flex justify-between items-center text-xs">
                      <span class="text-slate-500 flex items-center gap-1.5"><span class="material-icons-round text-[14px] text-blue-400">lan</span> Department</span>
                      <span class="text-slate-200 font-semibold truncate max-w-[10rem]">${escapeHtml(deptName)}</span>
                    </div>
                    <div class="flex justify-between items-center text-xs">
                      <span class="text-slate-500 flex items-center gap-1.5"><span class="material-icons-round text-[14px] text-blue-400">schedule</span> Duration</span>
                      <span class="text-slate-200 font-semibold">${escapeHtml(String(branch.duration || '4'))} Years</span>
                    </div>
                    <div class="flex justify-between items-center text-xs">
                      <span class="text-slate-500 flex items-center gap-1.5"><span class="material-icons-round text-[14px] text-blue-400">info</span> Description</span>
                      <span class="text-slate-200 font-semibold truncate max-w-[10rem]">${escapeHtml(branch.description || '—')}</span>
                    </div>
                  </div>
                  <span class="${statusClass}">${statusText}</span>
                </div>
              </div>
            `;
          }).join('');
        }

        if (paginationInfo) {
          paginationInfo.textContent = `Showing page ${currentPage} of ${totalPages} (Total: ${total} branches)`;
        }
        if (prevBtn) prevBtn.disabled = currentPage === 1;
        if (nextBtn) nextBtn.disabled = currentPage === totalPages;

      } catch (error) {
        console.error(error);
        loadingOverlay?.classList.add('hidden');
        if (errorMessageEl) errorMessageEl.textContent = error.message || 'Error loading branches.';
        errorState?.classList.remove('hidden');
      }
    }

    // Modals & Action Forms
    const addModal = byId('add-branch-modal');
    const editModal = byId('edit-branch-modal');
    const confirmModal = byId('branch-confirm-modal');
    
    const addTrigger = byId('add-branch-trigger');
    const addForm = byId('add-branch-form');
    const editForm = byId('edit-branch-form');

    byId('close-add-modal-btn')?.addEventListener('click', () => addModal?.classList.add('hidden'));
    byId('close-edit-modal-btn')?.addEventListener('click', () => editModal?.classList.add('hidden'));
    byId('close-confirm-modal-btn')?.addEventListener('click', () => confirmModal?.classList.add('hidden'));

    addTrigger?.addEventListener('click', () => {
      addForm?.reset();
      addModal?.classList.remove('hidden');
    });

    addForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: byId('add-branch-name').value.trim(),
        code: byId('add-branch-code').value.trim(),
        department: byId('add-branch-dept').value,
        duration: parseInt(byId('add-branch-duration').value || '4'),
        description: byId('add-branch-desc').value.trim()
      };

      try {
        await apiFetch('/v1/admin/branches', { method: 'POST', body: payload });
        showToast('Branch created successfully');
        addModal?.classList.add('hidden');
        await refresh();
      } catch (err) {
        showToast(err.message || 'Failed to create branch', 'error');
      }
    });

    editForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = byId('edit-branch-id').value;
      const payload = {
        name: byId('edit-branch-name').value.trim(),
        code: byId('edit-branch-code').value.trim(),
        department: byId('edit-branch-dept').value,
        duration: parseInt(byId('edit-branch-duration').value),
        description: byId('edit-branch-desc').value.trim()
      };

      try {
        await apiFetch(`/v1/admin/branches/${id}`, { method: 'PUT', body: payload });
        showToast('Branch updated successfully');
        editModal?.classList.add('hidden');
        await refresh();
      } catch (err) {
        showToast(err.message || 'Failed to update branch', 'error');
      }
    });

    // Grid Actions
    grid?.addEventListener('click', async (e) => {
      const editBtn = e.target.closest('button[data-edit-id]');
      const deactivateBtn = e.target.closest('button[data-deactivate-id]');
      const reactivateBtn = e.target.closest('button[data-reactivate-id]');

      if (editBtn) {
        const id = editBtn.getAttribute('data-edit-id');
        try {
          const res = await apiFetch(`/v1/admin/branches/${id}`);
          const b = res.data?.branch || res.data;
          if (b) {
            byId('edit-branch-id').value = id;
            byId('edit-branch-name').value = b.name;
            byId('edit-branch-code').value = b.code;
            byId('edit-branch-dept').value = b.department?._id || b.department || '';
            byId('edit-branch-duration').value = String(b.duration || 4);
            byId('edit-branch-desc').value = b.description || '';
            editModal?.classList.remove('hidden');
          }
        } catch (err) {
          showToast(err.message || 'Failed to fetch branch details', 'error');
        }
      }

      if (deactivateBtn) {
        const id = deactivateBtn.getAttribute('data-deactivate-id');
        const confirmBtn = byId('confirm-action-btn');
        confirmModal?.classList.remove('hidden');
        
        const handler = async () => {
          try {
            await apiFetch(`/v1/admin/branches/${id}/deactivate`, { method: 'PATCH' });
            showToast('Branch deactivated successfully');
            confirmModal?.classList.add('hidden');
            await refresh();
          } catch (err) {
            showToast(err.message || 'Failed to deactivate branch', 'error');
          } finally {
            confirmBtn.removeEventListener('click', handler);
          }
        };
        confirmBtn.onclick = handler;
      }

      if (reactivateBtn) {
        const id = reactivateBtn.getAttribute('data-reactivate-id');
        try {
          await apiFetch(`/v1/admin/branches/${id}/reactivate`, { method: 'PATCH' });
          showToast('Branch reactivated successfully');
          await refresh();
        } catch (err) {
          showToast(err.message || 'Failed to reactivate branch', 'error');
        }
      }
    });

    deptFilter?.addEventListener('change', (e) => {
      state.department = e.target.value;
      state.page = 1;
      refresh();
    });
    statusFilter?.addEventListener('change', (e) => {
      state.isActive = e.target.value;
      state.page = 1;
      refresh();
    });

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

    const debouncedRefresh = debounce(() => {
      state.page = 1;
      refresh();
    }, 300);

    searchInput?.addEventListener('input', (e) => {
      state.search = e.target.value;
      debouncedRefresh();
    });

    retryBtn?.addEventListener('click', refresh);

    await loadDepartments();
    await refresh();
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

  async function initAssignmentsPage() {
    let assignments = [];
    let currentPage = 1;
    let limit = 10;
    
    // Dropdown list caches
    let facultiesList = [];
    let departmentsList = [];
    let branchesList = [];
    let subjectsList = [];
    let academicYearsList = [];

    // Helper functions
    function getHeaders() {
      const token = localStorage.getItem('smart_attendance_token') || localStorage.getItem('token');
      return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      };
    }

    async function loadDropdownsData() {
      try {
        // Fetch academic years
        const ayRes = await fetch(`${API_BASE_URL}/v1/admin/academic-years`, { headers: getHeaders() });
        const ayData = await ayRes.json();
        if (ayData.success) {
          academicYearsList = ayData.data.availableAcademicYears || [];
          
          // Populate search/filter AY dropdown
          const filterAySelect = byId('assignment-ay-filter');
          if (filterAySelect) {
            filterAySelect.innerHTML = '<option value="">All Sessions</option>';
            academicYearsList.forEach(ay => {
              filterAySelect.innerHTML += `<option value="${escapeHtml(ay)}">${escapeHtml(ay)}</option>`;
            });
          }

          // Populate modal AY dropdowns
          ['add-assignment-ay', 'edit-assignment-ay'].forEach(id => {
            const el = byId(id);
            if (el) {
              el.innerHTML = '<option value="">Select Session</option>';
              academicYearsList.forEach(ay => {
                el.innerHTML += `<option value="${escapeHtml(ay)}">${escapeHtml(ay)}</option>`;
              });
            }
          });
        }

        // Fetch departments
        const deptRes = await fetch(`${API_BASE_URL}/v1/admin/departments?limit=1000&isActive=true`, { headers: getHeaders() });
        const deptData = await deptRes.json();
        if (deptData.success) {
          departmentsList = deptData.data.departments || [];
          
          // Populate search filter
          const filterDeptSelect = byId('assignment-dept-filter');
          if (filterDeptSelect) {
            filterDeptSelect.innerHTML = '<option value="">All Depts</option>';
            departmentsList.forEach(d => {
              filterDeptSelect.innerHTML += `<option value="${d.id}">${escapeHtml(d.name)}</option>`;
            });
          }

          // Populate add/edit dropdowns
          ['add-assignment-dept', 'edit-assignment-dept'].forEach(id => {
            const el = byId(id);
            if (el) {
              el.innerHTML = '<option value="">Select Department</option>';
              departmentsList.forEach(d => {
                el.innerHTML += `<option value="${d.id}">${escapeHtml(d.name)}</option>`;
              });
            }
          });
        }

        // Fetch faculties
        const facRes = await fetch(`${API_BASE_URL}/admin/users?role=faculty&limit=1000`, { headers: getHeaders() });
        const facData = await facRes.json();
        if (facData.success) {
          facultiesList = facData.data.users || [];
          // Populate filter dropdown
          const filterFacSelect = byId('assignment-faculty-filter');
          if (filterFacSelect) {
            filterFacSelect.innerHTML = '<option value="">All Faculty</option>';
            facultiesList.forEach(u => {
              const fullName = u.profile?.fullName || u.name || 'Faculty Member';
              filterFacSelect.innerHTML += `<option value="${u.id}">${escapeHtml(fullName)} (${escapeHtml(u.email)})</option>`;
            });
          }

          // Populate modal dropdowns
          ['add-assignment-faculty', 'edit-assignment-faculty'].forEach(id => {
            const el = byId(id);
            if (el) {
              el.innerHTML = '<option value="">Choose faculty...</option>';
              facultiesList.forEach(u => {
                const fullName = u.profile?.fullName || u.name || 'Faculty Member';
                el.innerHTML += `<option value="${u.id}">${escapeHtml(fullName)} (${escapeHtml(u.email)})</option>`;
              });
            }
          });
        }

        // Fetch branches cache
        const brRes = await fetch(`${API_BASE_URL}/v1/admin/branches?limit=1000&isActive=true`, { headers: getHeaders() });
        const brData = await brRes.json();
        if (brData.success) {
          branchesList = brData.data.branches || [];
          // Populate filter dropdown
          const filterBrSelect = byId('assignment-branch-filter');
          if (filterBrSelect) {
            filterBrSelect.innerHTML = '<option value="">All Branches</option>';
            branchesList.forEach(b => {
              filterBrSelect.innerHTML += `<option value="${b.id}">${escapeHtml(b.code)}</option>`;
            });
          }
        }

        // Fetch subjects cache
        const subRes = await fetch(`${API_BASE_URL}/v1/admin/subjects?limit=1000&isActive=true`, { headers: getHeaders() });
        const subData = await subRes.json();
        if (subData.success) {
          subjectsList = subData.data.subjects || [];
        }
      } catch (err) {
        console.error('Error loading dropdown choices:', err);
      }
    }

    // Modal select dependency updates
    function handleDeptChange(deptSelectId, branchSelectId, subjectSelectId) {
      const deptVal = byId(deptSelectId).value;
      const branchSelect = byId(branchSelectId);
      const subjectSelect = byId(subjectSelectId);
      
      branchSelect.innerHTML = '<option value="">Select Branch</option>';
      branchSelect.disabled = !deptVal;
      
      subjectSelect.innerHTML = '<option value="">Select Subject</option>';
      subjectSelect.disabled = true;

      if (deptVal) {
        const filteredBranches = branchesList.filter(b => b.department?.id === deptVal || b.department === deptVal);
        filteredBranches.forEach(b => {
          branchSelect.innerHTML += `<option value="${b.id}">${escapeHtml(b.name)} (${escapeHtml(b.code)})</option>`;
        });
      }
    }

    function handleBranchChange(branchSelectId, subjectSelectId) {
      const branchVal = byId(branchSelectId).value;
      const subjectSelect = byId(subjectSelectId);
      
      subjectSelect.innerHTML = '<option value="">Select Subject</option>';
      subjectSelect.disabled = !branchVal;

      if (branchVal) {
        const filteredSubjects = subjectsList.filter(s => s.branch?.id === branchVal || s.branch === branchVal);
        filteredSubjects.forEach(s => {
          subjectSelect.innerHTML += `<option value="${s.id}" data-semester="${s.semester}" data-ay="${s.academicYear}">${escapeHtml(s.name)} (${escapeHtml(s.code)})</option>`;
        });
      }
    }

    function handleSubjectChange(subjectSelectId, semesterSelectId, aySelectId) {
      const subjectSelect = byId(subjectSelectId);
      const selectedOption = subjectSelect.options[subjectSelect.selectedIndex];
      const semesterSelect = byId(semesterSelectId);
      const aySelect = byId(aySelectId);

      if (selectedOption && selectedOption.value) {
        const semester = selectedOption.getAttribute('data-semester');
        const ay = selectedOption.getAttribute('data-ay');

        if (semester) {
          semesterSelect.value = semester;
          semesterSelect.disabled = false;
        }
        if (ay) {
          aySelect.value = ay;
          aySelect.disabled = false;
        }
      } else {
        semesterSelect.value = "";
        aySelect.value = "";
      }
    }

    async function loadAssignments() {
      // Toggle states
      byId('assignment-loading-overlay').classList.remove('hidden');
      byId('assignment-empty-state').classList.add('hidden');
      byId('assignment-error-state').classList.add('hidden');
      byId('assignment-table-container').classList.add('hidden');
      byId('assignment-pagination-container').classList.add('hidden');

      try {
        const search = byId('assignment-search-input').value.trim();
        const faculty = byId('assignment-faculty-filter').value;
        const department = byId('assignment-dept-filter').value;
        const branch = byId('assignment-branch-filter').value;
        const semester = byId('assignment-semester-filter').value;
        const academicYear = byId('assignment-ay-filter').value;
        const status = byId('assignment-status-filter').value;

        const params = new URLSearchParams();
        params.append('page', currentPage);
        params.append('limit', limit);
        if (search) params.append('search', search);
        if (faculty) params.append('faculty', faculty);
        if (department) params.append('department', department);
        if (branch) params.append('branch', branch);
        if (semester) params.append('semester', semester);
        if (academicYear) params.append('academicYear', academicYear);
        if (status) params.append('status', status);

        const res = await fetch(`${API_BASE_URL}/v1/admin/assignments?${params.toString()}`, { headers: getHeaders() });
        const json = await res.json();

        byId('assignment-loading-overlay').classList.add('hidden');

        if (!json.success) {
          throw new Error(json.message || 'Failed to fetch assignments');
        }

        assignments = json.data.assignments || [];
        const pagination = json.data.pagination || { page: 1, pages: 1, total: 0 };

        // Update statistics counter from database counts
        const statsRes = await fetch(`${API_BASE_URL}/v1/admin/assignments?limit=10000`, { headers: getHeaders() });
        const statsJson = await statsRes.json();
        if (statsJson.success) {
          const all = statsJson.data.assignments || [];
          const activeCount = all.filter(a => a.isActive).length;
          const inactiveCount = all.filter(a => !a.isActive).length;
          
          setText('stat-total-assignments', all.length);
          setText('stat-active-assignments', activeCount);
          setText('stat-inactive-assignments', inactiveCount);
        }

        if (assignments.length === 0) {
          byId('assignment-empty-state').classList.remove('hidden');
          return;
        }

        renderTable(assignments);

        // Update pagination UI
        byId('assignment-table-container').classList.remove('hidden');
        byId('assignment-pagination-container').classList.remove('hidden');
        setText('assignment-pagination-info', `Showing page ${pagination.page} of ${pagination.pages} (Total: ${pagination.total})`);
        
        byId('assignment-prev-page-btn').disabled = pagination.page <= 1;
        byId('assignment-next-page-btn').disabled = pagination.page >= pagination.pages;

      } catch (err) {
        console.error('Error fetching assignments:', err);
        byId('assignment-loading-overlay').classList.add('hidden');
        byId('assignment-error-message').textContent = err.message || 'Could not fetch assignments database records.';
        byId('assignment-error-state').classList.remove('hidden');
      }
    }

    function renderTable(list) {
      const tbody = byId('assignment-table-body');
      tbody.innerHTML = list.map(item => {
        const facultyName = item.faculty?.profile?.fullName || item.faculty?.name || 'Unknown Faculty';
        const facultyEmail = item.faculty?.email || '—';
        
        const deptName = item.department?.name || '—';
        const branchCode = item.branch?.code || '—';
        
        const subjectName = item.subject?.name || '—';
        const subjectCode = item.subject?.code || '—';
        
        const yearSem = `Y${item.year} / S${item.semester}`;
        const activeStatus = item.isActive;
        const initialsVal = initials(facultyName);

        const statusBadge = activeStatus 
          ? `<span class="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Active</span>`
          : `<span class="px-2 py-0.5 rounded text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">Inactive</span>`;

        const actionButtons = activeStatus
          ? `<button class="edit-btn p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-violet-400 transition-colors mr-1" data-id="${item.id}"><span class="material-icons-round text-sm">edit</span></button>
             <button class="deactivate-btn p-1.5 rounded hover:bg-red-500/10 text-slate-500 hover:text-red-400 transition-colors" data-id="${item.id}"><span class="material-icons-round text-sm">delete_outline</span></button>`
          : `<button class="reactivate-btn p-1.5 rounded hover:bg-emerald-500/10 text-slate-500 hover:text-emerald-400 transition-colors" data-id="${item.id}"><span class="material-icons-round text-sm">check_circle</span></button>`;

        return `
          <tr class="table-row border-t border-slate-800/40 transition-colors">
            <td class="px-5 py-3.5">
              <div class="flex items-center gap-3">
                <div class="faculty-avatar" style="background: linear-gradient(135deg,#7c3aed,#4f46e5)">${escapeHtml(initialsVal)}</div>
                <div>
                  <p class="text-slate-200 font-semibold text-sm">${escapeHtml(facultyName)}</p>
                  <p class="text-xs text-slate-500">${escapeHtml(facultyEmail)}</p>
                </div>
              </div>
            </td>
            <td class="px-5 py-3.5 text-slate-300">${escapeHtml(deptName)}</td>
            <td class="px-5 py-3.5 text-slate-300 font-semibold">${escapeHtml(branchCode)}</td>
            <td class="px-5 py-3.5">
              <p class="text-slate-200 font-medium text-sm">${escapeHtml(subjectName)}</p>
              <span class="text-xs font-mono text-violet-400 bg-violet-400/10 px-1.5 py-0.5 rounded">${escapeHtml(subjectCode)}</span>
            </td>
            <td class="px-5 py-3.5 text-center"><span class="text-xs font-semibold text-slate-300 bg-slate-700/50 px-2.5 py-1 rounded-lg">${escapeHtml(yearSem)}</span></td>
            <td class="px-5 py-3.5 text-center text-slate-400 text-xs">${escapeHtml(item.academicYear)}</td>
            <td class="px-5 py-3.5 text-center">${statusBadge}</td>
            <td class="px-5 py-3.5 text-center">${actionButtons}</td>
          </tr>
        `;
      }).join('');

      // Wire action buttons
      document.querySelectorAll('.edit-btn').forEach(btn => {
        btn.addEventListener('click', () => openEditModal(btn.getAttribute('data-id')));
      });

      document.querySelectorAll('.deactivate-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          byId('deactivate-assignment-id').value = btn.getAttribute('data-id');
          byId('deactivate-assignment-modal').classList.remove('hidden');
        });
      });

      document.querySelectorAll('.reactivate-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          byId('reactivate-assignment-id').value = btn.getAttribute('data-id');
          byId('reactivate-assignment-modal').classList.remove('hidden');
        });
      });
    }

    async function openEditModal(id) {
      try {
        const res = await fetch(`${API_BASE_URL}/v1/admin/assignments/${id}`, { headers: getHeaders() });
        const json = await res.json();
        if (!json.success) throw new Error(json.message);
        
        const assignment = json.data.assignment;
        
        byId('edit-assignment-id').value = assignment.id;
        byId('edit-assignment-faculty').value = assignment.faculty?.id || assignment.faculty || '';
        byId('edit-assignment-dept').value = assignment.department?.id || assignment.department || '';
        
        // Populate branches for department
        const deptVal = assignment.department?.id || assignment.department || '';
        const branchSelect = byId('edit-assignment-branch');
        branchSelect.innerHTML = '<option value="">Select Branch</option>';
        if (deptVal) {
          const filteredBranches = branchesList.filter(b => b.department?.id === deptVal || b.department === deptVal);
          filteredBranches.forEach(b => {
            branchSelect.innerHTML += `<option value="${b.id}">${escapeHtml(b.name)} (${escapeHtml(b.code)})</option>`;
          });
        }
        branchSelect.value = assignment.branch?.id || assignment.branch || '';

        // Populate subjects for branch
        const branchVal = assignment.branch?.id || assignment.branch || '';
        const subjectSelect = byId('edit-assignment-subject');
        subjectSelect.innerHTML = '<option value="">Select Subject</option>';
        if (branchVal) {
          const filteredSubjects = subjectsList.filter(s => s.branch?.id === branchVal || s.branch === branchVal);
          filteredSubjects.forEach(s => {
            subjectSelect.innerHTML += `<option value="${s.id}" data-semester="${s.semester}" data-ay="${s.academicYear}">${escapeHtml(s.name)} (${escapeHtml(s.code)})</option>`;
          });
        }
        subjectSelect.value = assignment.subject?.id || assignment.subject || '';

        byId('edit-assignment-year').value = assignment.year;
        byId('edit-assignment-semester').value = assignment.semester;
        byId('edit-assignment-ay').value = assignment.academicYear;
        byId('edit-assignment-division').value = assignment.division || '';
        byId('edit-assignment-batch').value = assignment.batch || '';
        byId('edit-assignment-room').value = assignment.room || '';
        byId('edit-assignment-override').checked = false;

        byId('edit-assignment-modal').classList.remove('hidden');
      } catch (err) {
        showToast(err.message || 'Error loading assignment details', 'error');
      }
    }

    // Modal trigger handlers
    byId('add-assignment-trigger').addEventListener('click', () => {
      byId('add-assignment-form').reset();
      
      // Reset dependent select fields
      byId('add-assignment-branch').innerHTML = '<option value="">Select Branch</option>';
      byId('add-assignment-branch').disabled = true;
      
      byId('add-assignment-subject').innerHTML = '<option value="">Select Subject</option>';
      byId('add-assignment-subject').disabled = true;

      byId('add-assignment-semester').disabled = true;
      byId('add-assignment-ay').disabled = true;

      byId('add-assignment-modal').classList.remove('hidden');
    });

    // Close Modals
    byId('close-add-modal-btn').addEventListener('click', () => byId('add-assignment-modal').classList.add('hidden'));
    byId('close-edit-modal-btn').addEventListener('click', () => byId('edit-assignment-modal').classList.add('hidden'));
    byId('close-deactivate-modal-btn').addEventListener('click', () => byId('deactivate-assignment-modal').classList.add('hidden'));
    byId('close-reactivate-modal-btn').addEventListener('click', () => byId('reactivate-assignment-modal').classList.add('hidden'));

    // Dynamic Select Linkages Wire
    byId('add-assignment-dept').addEventListener('change', () => handleDeptChange('add-assignment-dept', 'add-assignment-branch', 'add-assignment-subject'));
    byId('edit-assignment-dept').addEventListener('change', () => handleDeptChange('edit-assignment-dept', 'edit-assignment-branch', 'edit-assignment-subject'));

    byId('add-assignment-branch').addEventListener('change', () => handleBranchChange('add-assignment-branch', 'add-assignment-subject'));
    byId('edit-assignment-branch').addEventListener('change', () => handleBranchChange('edit-assignment-branch', 'edit-assignment-subject'));

    byId('add-assignment-subject').addEventListener('change', () => handleSubjectChange('add-assignment-subject', 'add-assignment-semester', 'add-assignment-ay'));
    byId('edit-assignment-subject').addEventListener('change', () => handleSubjectChange('edit-assignment-subject', 'edit-assignment-semester', 'edit-assignment-ay'));

    // Submit Create Form
    byId('add-assignment-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const payload = {
          faculty: byId('add-assignment-faculty').value,
          department: byId('add-assignment-dept').value,
          branch: byId('add-assignment-branch').value,
          subject: byId('add-assignment-subject').value,
          year: parseInt(byId('add-assignment-year').value),
          semester: parseInt(byId('add-assignment-semester').value),
          academicYear: byId('add-assignment-ay').value,
          division: byId('add-assignment-division').value || null,
          batch: byId('add-assignment-batch').value || null,
          room: byId('add-assignment-room').value || null,
          allowOutsideDepartment: byId('add-assignment-override').checked
        };

        const res = await fetch(`${API_BASE_URL}/v1/admin/assignments`, {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify(payload)
        });
        const json = await res.json();
        
        if (!json.success) throw new Error(json.message);

        showToast('Assignment created successfully!');
        byId('add-assignment-modal').classList.add('hidden');
        loadAssignments();
      } catch (err) {
        showToast(err.message || 'Error creating assignment', 'error');
      }
    });

    // Submit Edit Form
    byId('edit-assignment-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const id = byId('edit-assignment-id').value;
        const payload = {
          faculty: byId('edit-assignment-faculty').value,
          department: byId('edit-assignment-dept').value,
          branch: byId('edit-assignment-branch').value,
          subject: byId('edit-assignment-subject').value,
          year: parseInt(byId('edit-assignment-year').value),
          semester: parseInt(byId('edit-assignment-semester').value),
          academicYear: byId('edit-assignment-ay').value,
          division: byId('edit-assignment-division').value || null,
          batch: byId('edit-assignment-batch').value || null,
          room: byId('edit-assignment-room').value || null,
          allowOutsideDepartment: byId('edit-assignment-override').checked
        };

        const res = await fetch(`${API_BASE_URL}/v1/admin/assignments/${id}`, {
          method: 'PUT',
          headers: getHeaders(),
          body: JSON.stringify(payload)
        });
        const json = await res.json();

        if (!json.success) throw new Error(json.message);

        showToast('Assignment updated successfully!');
        byId('edit-assignment-modal').classList.add('hidden');
        loadAssignments();
      } catch (err) {
        showToast(err.message || 'Error updating assignment', 'error');
      }
    });

    // Submit Deactivate Form
    byId('deactivate-assignment-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const id = byId('deactivate-assignment-id').value;
        const res = await fetch(`${API_BASE_URL}/v1/admin/assignments/${id}/deactivate`, {
          method: 'PATCH',
          headers: getHeaders()
        });
        const json = await res.json();
        
        if (!json.success) throw new Error(json.message);

        showToast('Assignment deactivated.');
        byId('deactivate-assignment-modal').classList.add('hidden');
        loadAssignments();
      } catch (err) {
        showToast(err.message || 'Error deactivating assignment', 'error');
      }
    });

    // Submit Reactivate Form
    byId('reactivate-assignment-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const id = byId('reactivate-assignment-id').value;
        const res = await fetch(`${API_BASE_URL}/v1/admin/assignments/${id}/reactivate`, {
          method: 'PATCH',
          headers: getHeaders()
        });
        const json = await res.json();
        
        if (!json.success) throw new Error(json.message);

        showToast('Assignment reactivated.');
        byId('reactivate-assignment-modal').classList.add('hidden');
        loadAssignments();
      } catch (err) {
        showToast(err.message || 'Error reactivating assignment', 'error');
      }
    });

    // Search and Filter Events
    let searchDebounceTimeout;
    byId('assignment-search-input').addEventListener('input', () => {
      clearTimeout(searchDebounceTimeout);
      searchDebounceTimeout = setTimeout(() => {
        currentPage = 1;
        loadAssignments();
      }, 300);
    });

    ['assignment-faculty-filter', 'assignment-dept-filter', 'assignment-branch-filter', 'assignment-semester-filter', 'assignment-ay-filter', 'assignment-status-filter'].forEach(id => {
      const el = byId(id);
      if (el) {
        el.addEventListener('change', () => {
          currentPage = 1;
          loadAssignments();
        });
      }
    });

    byId('assignment-clear-filters').addEventListener('click', () => {
      byId('assignment-search-input').value = "";
      byId('assignment-faculty-filter').value = "";
      byId('assignment-dept-filter').value = "";
      byId('assignment-branch-filter').value = "";
      byId('assignment-semester-filter').value = "";
      byId('assignment-ay-filter').value = "";
      byId('assignment-status-filter').value = "active";
      currentPage = 1;
      loadAssignments();
    });

    // Pagination Click events
    byId('assignment-prev-page-btn').addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        loadAssignments();
      }
    });

    byId('assignment-next-page-btn').addEventListener('click', () => {
      currentPage++;
      loadAssignments();
    });

    byId('assignment-retry-btn').addEventListener('click', () => {
      loadAssignments();
    });

    // Initial load sequence
    try {
      const pendingRes = await fetch(`${API_BASE_URL}/v1/admin/users/pending`, { headers: getHeaders() });
      const pendingJson = await pendingRes.json();
      if (pendingJson.success && pendingJson.data?.pagination?.total > 0) {
        const pBadge = byId('sidebar-pending-count');
        if (pBadge) {
          pBadge.textContent = pendingJson.data.pagination.total;
          pBadge.classList.remove('hidden');
        }
      }
    } catch (_err) {}

    const adminFullName = personalInfo?.profile?.fullName || personalInfo?.name || 'Administrator';
    if (byId('sidebar-avatar')) byId('sidebar-avatar').textContent = initials(adminFullName);
    setText('sidebar-username', adminFullName);
    setText('sidebar-email', personalInfo?.email || 'admin@attendx.test');

    await loadDropdownsData();
    await loadAssignments();
  }

  async function initReportsPage() {
    let currentTab = 'users';
    let currentPage = 1;
    let limit = 10;

    let departmentsList = [];
    let branchesList = [];
    let academicYearsList = [];

    // Helper functions
    function getHeaders() {
      const token = localStorage.getItem('smart_attendance_token') || localStorage.getItem('token');
      return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      };
    }

    async function loadDropdownsData() {
      try {
        // Fetch departments
        const deptRes = await fetch(`${API_BASE_URL}/v1/admin/departments?limit=1000&isActive=true`, { headers: getHeaders() });
        const deptData = await deptRes.json();
        if (deptData.success) {
          departmentsList = deptData.data.departments || [];
          const filterDeptSelect = byId('report-dept-filter');
          if (filterDeptSelect) {
            filterDeptSelect.innerHTML = '<option value="">All Departments</option>';
            departmentsList.forEach(d => {
              filterDeptSelect.innerHTML += `<option value="${d.id}">${escapeHtml(d.name)}</option>`;
            });
          }
        }

        // Fetch branches
        const brRes = await fetch(`${API_BASE_URL}/v1/admin/branches?limit=1000&isActive=true`, { headers: getHeaders() });
        const brData = await brRes.json();
        if (brData.success) {
          branchesList = brData.data.branches || [];
          const filterBrSelect = byId('report-branch-filter');
          if (filterBrSelect) {
            filterBrSelect.innerHTML = '<option value="">All Branches</option>';
            branchesList.forEach(b => {
              filterBrSelect.innerHTML += `<option value="${b.id}">${escapeHtml(b.code)}</option>`;
            });
          }
        }

        // Fetch academic years
        const ayRes = await fetch(`${API_BASE_URL}/v1/admin/academic-years`, { headers: getHeaders() });
        const ayData = await ayRes.json();
        if (ayData.success) {
          academicYearsList = ayData.data.availableAcademicYears || [];
          const filterAySelect = byId('report-ay-filter');
          if (filterAySelect) {
            filterAySelect.innerHTML = '<option value="">All Academic Years</option>';
            academicYearsList.forEach(ay => {
              filterAySelect.innerHTML += `<option value="${escapeHtml(ay)}">${escapeHtml(ay)}</option>`;
            });
          }
        }
      } catch (err) {
        console.error('Error loading dropdown choices:', err);
      }
    }

    function toggleFiltersVisibility() {
      // Hide all dynamic filter elements first
      document.querySelectorAll('.filter-elem').forEach(el => el.classList.add('hidden'));

      // Show elements matching active tab class
      document.querySelectorAll(`.tab-${currentTab}`).forEach(el => el.classList.remove('hidden'));

      // Show/hide search container
      const searchContainer = byId('filter-search-container');
      if (searchContainer) {
        if (currentTab === 'users' || currentTab === 'academic') {
          searchContainer.classList.remove('hidden');
        } else {
          searchContainer.classList.add('hidden');
        }
      }

      // Modify report status filter dropdown items for users vs catalog
      const statusFilter = byId('report-status-filter');
      if (statusFilter) {
        if (currentTab === 'users') {
          document.querySelectorAll('.tab-users-only').forEach(el => el.classList.remove('hidden'));
        } else {
          document.querySelectorAll('.tab-users-only').forEach(el => el.classList.add('hidden'));
          if (statusFilter.value === 'pending' || statusFilter.value === 'rejected' || statusFilter.value === 'locked') {
            statusFilter.value = '';
          }
        }
      }
    }

    async function loadReport() {
      // Show loader overlay
      byId('report-loading-overlay').classList.remove('hidden');
      byId('report-empty-state').classList.add('hidden');
      byId('report-error-state').classList.add('hidden');
      byId('report-table-container').classList.add('hidden');
      byId('report-pagination-container').classList.add('hidden');
      byId('system-report-panel').classList.add('hidden');

      try {
        const search = byId('report-search-input')?.value.trim() || '';
        const role = byId('report-role-filter')?.value || '';
        const department = byId('report-dept-filter')?.value || '';
        const branch = byId('report-branch-filter')?.value || '';
        const semester = byId('report-semester-filter')?.value || '';
        const academicYear = byId('report-ay-filter')?.value || '';
        const status = byId('report-status-filter')?.value || '';
        const action = byId('report-action-filter')?.value || '';
        const startDate = byId('report-start-date')?.value || '';
        const endDate = byId('report-end-date')?.value || '';

        const params = new URLSearchParams();
        params.append('page', currentPage);
        params.append('limit', limit);

        if (currentTab === 'users') {
          if (search) params.append('search', search);
          if (role) params.append('role', role);
          if (department) params.append('department', department);
          if (branch) params.append('branch', branch);
          if (semester) params.append('semester', semester);
          if (status) params.append('status', status);
          if (startDate) params.append('startDate', startDate);
          if (endDate) params.append('endDate', endDate);
        } else if (currentTab === 'academic') {
          if (search) params.append('search', search);
          if (department) params.append('department', department);
          if (branch) params.append('branch', branch);
          if (semester) params.append('semester', semester);
          if (status) {
            params.append('status', status === 'active' ? 'true' : 'false');
          }
        } else if (currentTab === 'assignments') {
          if (department) params.append('department', department);
          if (branch) params.append('branch', branch);
          if (semester) params.append('semester', semester);
          if (academicYear) params.append('academicYear', academicYear);
          if (status) params.append('status', status);
        } else if (currentTab === 'lifecycle') {
          if (action) params.append('action', action);
          if (startDate) params.append('startDate', startDate);
          if (endDate) params.append('endDate', endDate);
        }

        const res = await fetch(`${API_BASE_URL}/v1/admin/reports/${currentTab}?${params.toString()}`, { headers: getHeaders() });
        const json = await res.json();

        byId('report-loading-overlay').classList.add('hidden');

        if (!json.success) {
          throw new Error(json.message || 'Failed to fetch report.');
        }

        if (currentTab === 'system') {
          renderSystemStats(json.data);
          return;
        }

        const items = json.data.users || json.data.subjects || json.data.assignments || json.data.logs || [];
        const pagination = json.data.pagination || { page: 1, pages: 1, total: 0 };

        if (items.length === 0) {
          byId('report-empty-state').classList.remove('hidden');
          return;
        }

        renderHeaders();
        renderRows(items);

        byId('report-table-container').classList.remove('hidden');
        byId('report-pagination-container').classList.remove('hidden');
        setText('report-pagination-info', `Showing page ${pagination.page} of ${pagination.pages} (Total: ${pagination.total})`);

        byId('report-prev-page-btn').disabled = pagination.page <= 1;
        byId('report-next-page-btn').disabled = pagination.page >= pagination.pages;

      } catch (err) {
        console.error('Error generating report:', err);
        byId('report-loading-overlay').classList.add('hidden');
        byId('report-error-message').textContent = err.message || 'Could not compile report data.';
        byId('report-error-state').classList.remove('hidden');
      }
    }

    function renderHeaders() {
      const thead = byId('report-table-header');
      if (currentTab === 'users') {
        thead.innerHTML = `
          <tr style="background: rgba(15,23,42,0.6); border-bottom: 1px solid rgba(148,163,184,0.08)">
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">User</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Role</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Department / Branch</th>
            <th class="text-center px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Year/Sem</th>
            <th class="text-center px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Created At</th>
          </tr>
        `;
      } else if (currentTab === 'academic') {
        thead.innerHTML = `
          <tr style="background: rgba(15,23,42,0.6); border-bottom: 1px solid rgba(148,163,184,0.08)">
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Subject Name</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Subject Code</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Branch / Department</th>
            <th class="text-center px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Year / Semester</th>
            <th class="text-center px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Credits</th>
            <th class="text-center px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
          </tr>
        `;
      } else if (currentTab === 'assignments') {
        thead.innerHTML = `
          <tr style="background: rgba(15,23,42,0.6); border-bottom: 1px solid rgba(148,163,184,0.08)">
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Faculty</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Department</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Branch / Program</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Subject Mapping</th>
            <th class="text-center px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Year/Sem</th>
            <th class="text-center px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
          </tr>
        `;
      } else if (currentTab === 'lifecycle') {
        thead.innerHTML = `
          <tr style="background: rgba(15,23,42,0.6); border-bottom: 1px solid rgba(148,163,184,0.08)">
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Event Action</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Admin Executor</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Target User</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Details/Reason</th>
            <th class="text-center px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Timestamp</th>
            <th class="text-center px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">IP Address</th>
          </tr>
        `;
      }
    }

    function renderRows(list) {
      const tbody = byId('report-table-body');
      if (currentTab === 'users') {
        tbody.innerHTML = list.map(u => {
          const name = u.profile?.fullName || '—';
          const roleClass = getRoleBadge(u.role);
          const dept = u.profile?.department || u.profile?.branch?.name || 'General';
          const branchCode = u.profile?.branch?.code || '';
          const displayDept = branchCode ? `${dept} (${branchCode})` : dept;

          let statusBadge = `<span class="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Active</span>`;
          if (u.isPending) {
            statusBadge = `<span class="px-2 py-0.5 rounded text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">Pending</span>`;
          } else if (u.isRejected) {
            statusBadge = `<span class="px-2 py-0.5 rounded text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">Rejected</span>`;
          } else if (u.accountLockedUntil && new Date(u.accountLockedUntil) > new Date()) {
            statusBadge = `<span class="px-2 py-0.5 rounded text-xs font-semibold bg-orange-500/10 text-orange-400 border border-orange-500/20">Locked</span>`;
          } else if (!u.isActive) {
            statusBadge = `<span class="px-2 py-0.5 rounded text-xs font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/20">Inactive</span>`;
          }

          const year = u.academicInfo?.year ? `Y${u.academicInfo.year}` : '—';
          const sem = u.profile?.semester ? `S${u.profile.semester}` : '—';

          return `
            <tr class="table-row border-t border-slate-800/40 transition-colors">
              <td class="px-5 py-3.5">
                <div class="font-semibold text-slate-200">${escapeHtml(name)}</div>
                <div class="text-xs text-slate-500">${escapeHtml(u.email)}</div>
              </td>
              <td class="px-5 py-3.5"><span class="${roleClass}">${escapeHtml(u.role)}</span></td>
              <td class="px-5 py-3.5 text-slate-300 text-xs">${escapeHtml(displayDept)}</td>
              <td class="px-5 py-3.5 text-center text-xs text-slate-400 font-semibold">${escapeHtml(year)} / ${escapeHtml(sem)}</td>
              <td class="px-5 py-3.5 text-center">${statusBadge}</td>
              <td class="px-5 py-3.5 text-slate-400 text-xs">${escapeHtml(formatRelative(u.createdAt))}</td>
            </tr>
          `;
        }).join('');
      } else if (currentTab === 'academic') {
        tbody.innerHTML = list.map(s => {
          const branchCode = s.branch?.code || '—';
          const deptName = s.branch?.department?.name || '—';
          const statusBadge = s.isActive
            ? `<span class="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Active</span>`
            : `<span class="px-2 py-0.5 rounded text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">Inactive</span>`;

          return `
            <tr class="table-row border-t border-slate-800/40 transition-colors">
              <td class="px-5 py-3.5 text-slate-200 font-semibold">${escapeHtml(s.name)}</td>
              <td class="px-5 py-3.5 text-xs font-mono text-violet-400 bg-violet-400/5 px-1.5 py-0.5 rounded">${escapeHtml(s.code)}</td>
              <td class="px-5 py-3.5 text-xs text-slate-300">${escapeHtml(branchCode)} / <span class="text-slate-500">${escapeHtml(deptName)}</span></td>
              <td class="px-5 py-3.5 text-center text-xs text-slate-400 font-semibold">Year ${escapeHtml(String(s.year))} / Sem ${escapeHtml(String(s.semester))}</td>
              <td class="px-5 py-3.5 text-center text-slate-300 font-semibold">${escapeHtml(String(s.credits))}</td>
              <td class="px-5 py-3.5 text-center">${statusBadge}</td>
            </tr>
          `;
        }).join('');
      } else if (currentTab === 'assignments') {
        tbody.innerHTML = list.map(a => {
          const facultyName = a.faculty?.profile?.fullName || '—';
          const facultyEmail = a.faculty?.email || '';
          const dept = a.department?.name || '—';
          const branch = a.branch?.code || '—';
          const subject = a.subject ? `${a.subject.name} (${a.subject.code})` : '—';
          const yearSem = `Y${a.year} / S${a.semester}`;
          const statusBadge = a.isActive
            ? `<span class="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Active</span>`
            : `<span class="px-2 py-0.5 rounded text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">Inactive</span>`;

          return `
            <tr class="table-row border-t border-slate-800/40 transition-colors">
              <td class="px-5 py-3.5">
                <div class="font-semibold text-slate-200">${escapeHtml(facultyName)}</div>
                <div class="text-xs text-slate-500">${escapeHtml(facultyEmail)}</div>
              </td>
              <td class="px-5 py-3.5 text-slate-300 text-xs">${escapeHtml(dept)}</td>
              <td class="px-5 py-3.5 text-slate-300 font-semibold text-xs">${escapeHtml(branch)}</td>
              <td class="px-5 py-3.5 text-slate-200 text-xs font-medium">${escapeHtml(subject)}</td>
              <td class="px-5 py-3.5 text-center text-xs text-slate-400 font-semibold">${escapeHtml(yearSem)}</td>
              <td class="px-5 py-3.5 text-center">${statusBadge}</td>
            </tr>
          `;
        }).join('');
      } else if (currentTab === 'lifecycle') {
        tbody.innerHTML = list.map(l => {
          const adminName = l.performedBy?.profile?.fullName || l.performedBy?.email || 'System';
          const targetName = l.targetUser?.profile?.fullName || l.targetUser?.email || '—';
          
          let actionClass = 'badge-blue';
          if (l.action === 'reject' || l.action === 'deactivate' || l.action === 'lock') actionClass = 'badge-red';
          else if (l.action === 'approve' || l.action === 'reactivate' || l.action === 'unlock') actionClass = 'badge-green';

          return `
            <tr class="table-row border-t border-slate-800/40 transition-colors">
              <td class="px-5 py-3.5"><span class="${actionClass}">${escapeHtml(l.action)}</span></td>
              <td class="px-5 py-3.5">
                <div class="font-semibold text-slate-200">${escapeHtml(adminName)}</div>
                <div class="text-[10px] text-slate-500">${escapeHtml(l.performedBy?.email || '')}</div>
              </td>
              <td class="px-5 py-3.5">
                <div class="font-semibold text-slate-200">${escapeHtml(targetName)}</div>
                <div class="text-[10px] text-slate-500">${escapeHtml(l.targetUser?.email || '')}</div>
              </td>
              <td class="px-5 py-3.5 text-slate-300 text-xs max-w-xs truncate" title="${escapeHtml(l.reason || '')}">${escapeHtml(l.reason || '—')}</td>
              <td class="px-5 py-3.5 text-center text-slate-400 text-xs">${escapeHtml(formatRelative(l.createdAt))}</td>
              <td class="px-5 py-3.5 text-center text-slate-500 text-xs font-mono">${escapeHtml(l.ipAddress || '—')}</td>
            </tr>
          `;
        }).join('');
      }
    }

    function renderSystemStats(data) {
      // Show the system panel container, hide pagination
      byId('system-report-panel').classList.remove('hidden');

      setText('sys-users-count', data.collections?.users ?? 0);
      setText('sys-depts-count', data.collections?.departments ?? 0);
      setText('sys-branches-count', data.collections?.branches ?? 0);
      setText('sys-subjects-count', data.collections?.subjects ?? 0);
      setText('sys-assignments-count', data.collections?.teachingAssignments ?? 0);
      setText('sys-logs-count', data.collections?.auditLogs ?? 0);

      setText('sys-uptime', `${Math.round(data.uptime || 0)}s`);
      setText('sys-db-status', data.database === 'connected' ? 'Connected' : 'Disconnected');
      const dbStatusEl = byId('sys-db-status');
      if (dbStatusEl) {
        if (data.database === 'connected') {
          dbStatusEl.className = 'font-bold text-emerald-400';
        } else {
          dbStatusEl.className = 'font-bold text-red-400';
        }
      }

      const memoryPercent = data.memory?.total > 0 ? Math.round((data.memory.used / data.memory.total) * 100) : 0;
      setText('sys-memory-label', `${data.memory?.used || 0}MB / ${data.memory?.total || 1}MB`);
      const memoryBar = byId('sys-memory-bar');
      if (memoryBar) {
        memoryBar.style.width = `${memoryPercent}%`;
      }
    }

    // Set up tabs event bindings
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        currentTab = btn.getAttribute('data-tab');
        currentPage = 1;

        // Show/hide filter parameters based on tab selection
        toggleFiltersVisibility();

        // Load correct table metrics
        loadReport();
      });
    });

    // Pagination binds
    byId('report-prev-page-btn').addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        loadReport();
      }
    });

    byId('report-next-page-btn').addEventListener('click', () => {
      currentPage++;
      loadReport();
    });

    byId('report-retry-btn').addEventListener('click', () => {
      loadReport();
    });

    // Form inputs change/input list reload binds
    let searchDebounceTimeout;
    const searchInput = byId('report-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        clearTimeout(searchDebounceTimeout);
        searchDebounceTimeout = setTimeout(() => {
          currentPage = 1;
          loadReport();
        }, 300);
      });
    }

    document.querySelectorAll('.filter-elem').forEach(el => {
      el.addEventListener('change', () => {
        currentPage = 1;
        loadReport();
      });
    });

    // Clear filters button trigger
    byId('report-clear-filters').addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      const roleFilter = byId('report-role-filter');
      if (roleFilter) roleFilter.value = '';
      const deptFilter = byId('report-dept-filter');
      if (deptFilter) deptFilter.value = '';
      const branchFilter = byId('report-branch-filter');
      if (branchFilter) branchFilter.value = '';
      const semFilter = byId('report-semester-filter');
      if (semFilter) semFilter.value = '';
      const ayFilter = byId('report-ay-filter');
      if (ayFilter) ayFilter.value = '';
      const statusFilter = byId('report-status-filter');
      if (statusFilter) statusFilter.value = '';
      const actionFilter = byId('report-action-filter');
      if (actionFilter) actionFilter.value = '';
      const startDateInput = byId('report-start-date');
      if (startDateInput) startDateInput.value = '';
      const endDateInput = byId('report-end-date');
      if (endDateInput) endDateInput.value = '';

      currentPage = 1;
      loadReport();
    });

    // CSV Download export event
    byId('export-csv-btn').addEventListener('click', () => {
      const search = byId('report-search-input')?.value.trim() || '';
      const role = byId('report-role-filter')?.value || '';
      const department = byId('report-dept-filter')?.value || '';
      const branch = byId('report-branch-filter')?.value || '';
      const semester = byId('report-semester-filter')?.value || '';
      const academicYear = byId('report-ay-filter')?.value || '';
      const status = byId('report-status-filter')?.value || '';
      const action = byId('report-action-filter')?.value || '';
      const startDate = byId('report-start-date')?.value || '';
      const endDate = byId('report-end-date')?.value || '';

      const params = new URLSearchParams();
      params.append('format', 'csv');

      if (currentTab === 'users') {
        if (search) params.append('search', search);
        if (role) params.append('role', role);
        if (department) params.append('department', department);
        if (branch) params.append('branch', branch);
        if (semester) params.append('semester', semester);
        if (status) params.append('status', status);
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
      } else if (currentTab === 'academic') {
        if (search) params.append('search', search);
        if (department) params.append('department', department);
        if (branch) params.append('branch', branch);
        if (semester) params.append('semester', semester);
        if (status) {
          params.append('status', status === 'active' ? 'true' : 'false');
        }
      } else if (currentTab === 'assignments') {
        if (department) params.append('department', department);
        if (branch) params.append('branch', branch);
        if (semester) params.append('semester', semester);
        if (academicYear) params.append('academicYear', academicYear);
        if (status) params.append('status', status);
      } else if (currentTab === 'lifecycle') {
        if (action) params.append('action', action);
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
      }

      const token = localStorage.getItem('smart_attendance_token') || localStorage.getItem('token');
      // Trigger browser download by redirecting to CSV URL with bearer auth key
      window.open(`${API_BASE_URL}/v1/admin/reports/${currentTab}?${params.toString()}&token=${encodeURIComponent(token)}`, '_blank');
    });

    // Populate sidebar counts
    try {
      const pendingRes = await fetch(`${API_BASE_URL}/v1/admin/users/pending`, { headers: getHeaders() });
      const pendingJson = await pendingRes.json();
      if (pendingJson.success && pendingJson.data?.pagination?.total > 0) {
        const pBadge = byId('sidebar-pending-count');
        if (pBadge) {
          pBadge.textContent = pendingJson.data.pagination.total;
          pBadge.classList.remove('hidden');
        }
      }
    } catch (_err) {}

    const adminFullName = personalInfo?.profile?.fullName || personalInfo?.name || 'Administrator';
    if (byId('sidebar-avatar')) byId('sidebar-avatar').textContent = initials(adminFullName);
    setText('sidebar-username', adminFullName);
    setText('sidebar-email', personalInfo?.email || 'admin@attendx.test');

    toggleFiltersVisibility();
    await loadDropdownsData();
    await loadReport();
  }

  // ==================== STUDENT PORTAL SPRINT 2.2 ====================
  async function initStudentDashboard() {
    try {
      const res = await fetch(`${API_BASE_URL}/v1/student/dashboard`, { headers: getHeaders() });
      const json = await res.json();
      if (!json.success) {
        showToast(json.message || 'Failed to load dashboard', 'error');
        return;
      }
      const { student, statistics } = json.data;

      setText('sidebar-name', student.name);
      setText('sidebar-role', `Student — ${student.branch}`);
      setText('greeting-title', `Hello, ${student.name.split(' ')[0]} 👋`);
      
      const dateOpts = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
      setText('greeting-date', `${new Date().toLocaleDateString('en-US', dateOpts)} — Here's what's happening today.`);

      setText('stat-subjects', statistics.enrolledSubjects);
      setText('stat-faculty', statistics.assignedFaculty);
      setText('stat-attendance', `${statistics.attendancePercentage}%`);
      
      const lastAtt = statistics.lastAttendance ? new Date(statistics.lastAttendance) : null;
      if (lastAtt) {
         setText('stat-last-attendance', `Last: ${lastAtt.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} (${statistics.lastAttendanceStatus})`);
      } else {
         setText('stat-last-attendance', 'No records yet');
      }

      setText('stat-lectures', statistics.todaysLectures);

      setText('info-department', student.department || '-');
      setText('info-branch', student.branch || '-');
      setText('info-semester', `Semester ${student.semester || '-'}`);
      setText('info-batch', student.batch || '-');
    } catch (err) {
      console.error(err);
      showToast('Error connecting to server', 'error');
    }
  }

  async function initStudentProfile() {
    try {
      const res = await fetch(`${API_BASE_URL}/v1/student/profile`, { headers: getHeaders() });
      const json = await res.json();
      if (!json.success) return showToast(json.message || 'Failed to load profile', 'error');
      
      const p = json.data;
      setText('sidebar-name', p.name);
      setText('sidebar-role', `Student — ${p.branch}`);
      setText('profile-name', p.name);
      setText('profile-dept', p.department || 'General');
      setText('profile-branch', p.branch || '-');
      
      if (byId('profile-avatar-text')) {
        byId('profile-avatar-text').textContent = initials(p.name);
      }

      setText('detail-name', p.name);
      setText('detail-email', p.email);
      setText('detail-phone', p.phone || '-');
      setText('detail-roll', p.rollNumber || '-');
      setText('detail-semester', `Semester ${p.semester || '-'}`);
      setText('detail-batch', p.batch || '-');
      
      if (p.lastLogin) {
        setText('detail-lastlogin', new Date(p.lastLogin).toLocaleString());
      }

      // Handle Edit Profile
      const editForm = byId('edit-profile-form');
      if (editForm) {
        byId('edit-name').value = p.name;
        byId('edit-phone').value = p.phone || '';
        
        editForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = byId('edit-profile-submit');
          const ogText = btn.innerHTML;
          btn.innerHTML = 'Saving...';
          btn.disabled = true;

          try {
            const upRes = await fetch(`${API_BASE_URL}/v1/student/profile`, {
              method: 'PUT',
              headers: getHeaders(),
              body: JSON.stringify({
                name: byId('edit-name').value,
                phone: byId('edit-phone').value
              })
            });
            const upJson = await upRes.json();
            if (upJson.success) {
              showToast('Profile updated successfully', 'success');
              document.getElementById('edit-profile-modal').classList.remove('active');
              setTimeout(() => location.reload(), 1000);
            } else {
              showToast(upJson.message || 'Update failed', 'error');
            }
          } catch (err) {
            showToast('Server error', 'error');
          } finally {
            btn.innerHTML = ogText;
            btn.disabled = false;
          }
        });
      }

      // Handle Password Change
      const passForm = byId('change-password-form');
      if (passForm) {
        passForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = byId('change-password-submit');
          const ogText = btn.innerHTML;
          btn.innerHTML = 'Updating...';
          btn.disabled = true;

          try {
            const upRes = await fetch(`${API_BASE_URL}/v1/student/password`, {
              method: 'PUT',
              headers: getHeaders(),
              body: JSON.stringify({
                currentPassword: byId('current-password').value,
                newPassword: byId('new-password').value,
                confirmPassword: byId('confirm-password').value
              })
            });
            const upJson = await upRes.json();
            if (upJson.success) {
              showToast('Password updated successfully', 'success');
              document.getElementById('change-password-modal').classList.remove('active');
              passForm.reset();
            } else {
              showToast(upJson.message || 'Update failed', 'error');
            }
          } catch (err) {
            showToast('Server error', 'error');
          } finally {
            btn.innerHTML = ogText;
            btn.disabled = false;
          }
        });
      }
    } catch (err) {
      console.error(err);
      showToast('Error connecting to server', 'error');
    }
  }

  async function initStudentSubjects() {
    let currentPage = 1;

    async function loadSubjects() {
      try {
        const status = byId('subject-status-filter')?.value || 'active';
        const search = byId('subject-search')?.value || '';
        
        const res = await fetch(`${API_BASE_URL}/v1/student/subjects?page=${currentPage}&limit=10&status=${status}&search=${search}`, { headers: getHeaders() });
        const json = await res.json();
        
        const tbody = byId('subjects-tbody');
        if (!tbody) return;

        if (json.success && json.data.length > 0) {
          tbody.innerHTML = json.data.map(sub => `
            <tr class="table-row">
              <td class="py-3 px-5 border-b border-slate-800/60">
                <p class="font-medium text-slate-200">${sub.subjectName}</p>
                <p class="text-xs text-slate-500">${sub.subjectCode}</p>
              </td>
              <td class="py-3 px-5 border-b border-slate-800/60">
                <p class="text-slate-300 text-sm">${sub.facultyName}</p>
              </td>
              <td class="py-3 px-5 border-b border-slate-800/60">
                <p class="text-slate-300 text-sm">${sub.branch}</p>
                <p class="text-xs text-slate-500">Semester ${sub.semester}</p>
              </td>
              <td class="py-3 px-5 border-b border-slate-800/60">
                <p class="text-slate-300 text-sm">${sub.academicSession}</p>
              </td>
              <td class="py-3 px-5 border-b border-slate-800/60">
                <span class="badge-${sub.status === 'Active' ? 'green' : 'red'}">${sub.status}</span>
              </td>
            </tr>
          `).join('');

          setText('subjects-page-info', `Showing page ${json.pagination.page} of ${json.pagination.totalPages}`);
          
          const prevBtn = byId('subjects-prev-btn');
          const nextBtn = byId('subjects-next-btn');
          if (prevBtn) prevBtn.disabled = json.pagination.page <= 1;
          if (nextBtn) nextBtn.disabled = json.pagination.page >= json.pagination.totalPages;
        } else {
          tbody.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-slate-500">No subjects found</td></tr>`;
          setText('subjects-page-info', 'Showing 0 results');
        }
      } catch (err) {
        console.error(err);
      }
    }

    let searchTimeout;
    byId('subject-search')?.addEventListener('input', () => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        currentPage = 1;
        loadSubjects();
      }, 300);
    });

    byId('subject-status-filter')?.addEventListener('change', () => {
      currentPage = 1;
      loadSubjects();
    });

    byId('subjects-prev-btn')?.addEventListener('click', () => {
      if (currentPage > 1) { currentPage--; loadSubjects(); }
    });
    
    byId('subjects-next-btn')?.addEventListener('click', () => {
      currentPage++; loadSubjects();
    });

    loadSubjects();
  }

  async function initStudentFaculty() {
    let currentPage = 1;

    async function loadFaculty() {
      try {
        const search = byId('faculty-search')?.value || '';
        const res = await fetch(`${API_BASE_URL}/v1/student/faculty?page=${currentPage}&limit=12&search=${search}`, { headers: getHeaders() });
        const json = await res.json();
        
        const grid = byId('faculty-grid');
        if (!grid) return;

        if (json.success && json.data.length > 0) {
          grid.innerHTML = json.data.map(fac => `
            <div class="card p-5">
              <div class="flex items-start gap-4">
                <div class="w-12 h-12 rounded-xl flex flex-shrink-0 items-center justify-center font-bold text-white shadow-lg" style="background:linear-gradient(135deg,#7c3aed,#4f46e5)">
                  ${initials(fac.name)}
                </div>
                <div class="flex-1 min-w-0">
                  <h3 class="text-sm font-semibold text-white truncate">${fac.name}</h3>
                  <p class="text-xs text-slate-400 truncate mb-1">${fac.designation}</p>
                  <p class="text-[11px] text-slate-500 truncate">${fac.department || 'General'}</p>
                </div>
              </div>
              <div class="mt-4 pt-4 border-t border-slate-800/60">
                <p class="text-xs text-slate-400 mb-2">Teaching you:</p>
                <div class="flex flex-wrap gap-1.5">
                  ${fac.subjectsTaught.map(s => `<span class="badge-violet">${s}</span>`).join('')}
                </div>
              </div>
            </div>
          `).join('');

          setText('faculty-page-info', `Showing page ${json.pagination.page} of ${json.pagination.totalPages}`);
          
          const prevBtn = byId('faculty-prev-btn');
          const nextBtn = byId('faculty-next-btn');
          if (prevBtn) prevBtn.disabled = json.pagination.page <= 1;
          if (nextBtn) nextBtn.disabled = json.pagination.page >= json.pagination.totalPages;
        } else {
          grid.innerHTML = `<div class="col-span-full py-12 text-center text-slate-500">No faculty members found</div>`;
          setText('faculty-page-info', 'Showing 0 results');
        }
      } catch (err) {
        console.error(err);
      }
    }

    let searchTimeout;
    byId('faculty-search')?.addEventListener('input', () => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        currentPage = 1;
        loadFaculty();
      }, 300);
    });

    byId('faculty-prev-btn')?.addEventListener('click', () => {
      if (currentPage > 1) { currentPage--; loadFaculty(); }
    });
    
    byId('faculty-next-btn')?.addEventListener('click', () => {
      currentPage++; loadFaculty();
    });

    loadFaculty();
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

  async function initFacultyAttendance() {
    if (!getToken()) return redirectToLogin();
    
    // Check if there is an active session
    try {
      const activeResponse = await apiFetch('/faculty/attendance/sessions/current');
      if (activeResponse.data) {
        const banner = byId('active-session-banner');
        if (banner) {
          banner.classList.remove('hidden');
        }
        const resumeBtn = byId('btn-resume-session');
        if (resumeBtn) {
          resumeBtn.addEventListener('click', () => {
            window.location.href = resolvePath('attendance-session.html');
          });
        }
      }
    } catch (e) {
      // Ignored, usually 404 which means no active session
    }

    try {
      const response = await apiFetch('/faculty/attendance/assignments');
      const assignments = response.data || [];
      const container = byId('assignments-container');
      
      if (!container) return;
      
      if (assignments.length === 0) {
        container.innerHTML = '<div class="col-span-3 py-10 text-center text-slate-500">You have no active teaching assignments.</div>';
        return;
      }

      container.innerHTML = assignments.map(a => `
        <div class="card p-5 hover:border-violet-500/30 transition-colors">
          <div class="flex items-start justify-between mb-2">
            <div>
              <h3 class="text-sm font-semibold text-slate-100">${escapeHtml(a.subject?.name || 'Unknown')}</h3>
              <span class="badge-violet text-[11px] mt-1 inline-block">${escapeHtml(a.subject?.code || '')}</span>
            </div>
          </div>
          <p class="text-xs text-slate-500 mb-3">${escapeHtml(a.branch?.code || a.branch?.name || 'General')} — Sem ${escapeHtml(a.semester)} ${a.division ? `— Div ${escapeHtml(a.division)}` : ''}</p>
          <button class="w-full text-xs font-medium text-violet-300 border border-violet-500/30 rounded-lg py-2 hover:bg-violet-500/10 transition-colors flex items-center justify-center gap-1.5 btn-start-attendance" data-id="${escapeHtml(a._id)}">
            <span class="material-icons-round text-[14px]">play_circle</span> Start Attendance
          </button>
        </div>
      `).join('');

      // Add event listeners to the buttons
      document.querySelectorAll('.btn-start-attendance').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const assignmentId = e.currentTarget.dataset.id;
          btn.disabled = true;
          btn.classList.add('opacity-50');
          try {
            await apiFetch('/faculty/attendance/sessions', {
              method: 'POST',
              body: { teachingAssignmentId: assignmentId }
            });
            window.location.href = resolvePath('attendance-session.html');
          } catch (err) {
            showToast(err.message || 'Failed to start session', 'error');
            btn.disabled = false;
            btn.classList.remove('opacity-50');
          }
        });
      });

    } catch (error) {
      showToast(error.message || 'Failed to load assignments', 'error');
    }
  }

  async function initFacultyAttendanceSession() {
    if (!getToken()) return redirectToLogin();

    let sessionId = null;
    let startedAt = null;
    let pollingInterval = null;
    let timerInterval = null;

    // UI element references
    const $ = (id) => document.getElementById(id);

    try {
      const response = await apiFetch('/faculty/attendance/sessions/current');
      const session = response.data;
      if (!session) {
        showToast('No active session found. Redirecting...', 'error');
        setTimeout(() => { window.location.href = resolvePath('attendance.html'); }, 1500);
        return;
      }

      sessionId = session._id;
      startedAt = new Date(session.startedAt).getTime();

      setText('session-title', session.subject?.name || 'Unknown Subject');
      setText('session-meta', `${session.branch?.code || 'General'} • Semester ${session.semester} ${session.division ? `• Div ${session.division}` : ''}`);
      setText('session-started-at', formatDate(session.startedAt, { timeStyle: 'short' }));

    } catch (error) {
      showToast(error.message || 'Failed to load session details', 'error');
      setTimeout(() => { window.location.href = resolvePath('attendance.html'); }, 1500);
      return;
    }

    // QR Generation Logic
    let qrPollingInterval = null;

    async function initQRRotation() {
      try {
        // Start QR Rotation
        await apiFetch(`/faculty/attendance/sessions/${sessionId}/qr/start`, { method: 'POST' });
        
        byId('qr-loading').classList.add('hidden');
        byId('qr-active').classList.remove('hidden');
        byId('qr-active').classList.add('flex');
        
        // Initial fetch
        await fetchCurrentQR();

        // Start polling (every 1 second)
        qrPollingInterval = setInterval(fetchCurrentQR, 1000);
      } catch (err) {
        showToast(err.message || 'Failed to start QR generation', 'error');
        byId('qr-loading').classList.add('hidden');
        byId('qr-stopped').classList.remove('hidden');
      }
    }

    async function fetchCurrentQR() {
      try {
        const res = await apiFetch(`/faculty/attendance/sessions/${sessionId}/qr/current`);
        if (res.success && res.data) {
          const qrData = res.data.token;
          const expiresIn = res.data.expiresIn;
          
          // Generate new image if payload changed
          const imgEl = byId('qr-code-image');
          const currentUrl = imgEl.src;
          const newUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(qrData)}`;
          
          if (currentUrl !== newUrl) {
            imgEl.src = newUrl;
            // Add a brief scale animation on rotation
            const wrapper = byId('qr-image-wrapper');
            wrapper.classList.add('scale-105');
            setTimeout(() => wrapper.classList.remove('scale-105'), 200);
          }

          // Update countdown directly since we are polling every second
          byId('qr-countdown').textContent = expiresIn;
        }
      } catch (err) {
        console.error('QR Fetch Error:', err);
      }
    }

    // Start the QR engine
    initQRRotation();

    // ---------- Monitoring Functions ----------
    let currentPage = 1;
    let currentSearch = '';
    let currentFilter = 'ALL';
    let totalPages = 1;

    async function fetchSummary() {
      try {
        const res = await apiFetch(`/faculty/attendance/sessions/${sessionId}/monitor`);
        if (res.success && res.data) {
          const { summary, session } = res.data;
          setText('stat-expected', summary.expected);
          setText('stat-present', summary.present);
          setText('stat-absent', summary.absent);
          setText('stat-percentage', summary.attendancePercentage + '%');
          setText('progress-label', `${summary.present} / ${summary.expected}`);
          document.getElementById('progress-bar').style.width = `${summary.attendancePercentage}%`;
          // Update session status badge
          const badge = document.getElementById('session-status-badge');
          if (session.status === 'ACTIVE') {
            badge.textContent = 'ACTIVE';
            badge.className = 'badge-amber';
          } else {
            badge.textContent = 'ENDED';
            badge.className = 'badge-red';
          }
        }
      } catch (err) {
        console.error('Summary fetch error:', err);
      }
    }

    async function fetchStudents(page = 1) {
      const params = new URLSearchParams({
        page,
        limit: 20,
        search: currentSearch,
        status: currentFilter,
        sortBy: 'rollNumber',
        sortOrder: 'asc',
      });
      try {
        const res = await apiFetch(`/faculty/attendance/sessions/${sessionId}/students?${params.toString()}`);
        if (res.success && res.data) {
          const { students, pagination } = res.data;
          const tbody = document.getElementById('student-table-body');
          if (!students || students.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="py-6 text-center text-slate-500">No students found</td></tr>';
          } else {
            tbody.innerHTML = students.map(s => `
              <tr class="border-b border-slate-800/40 hover:bg-slate-800/20 transition-colors">
                <td class="py-2.5 text-slate-300">${escapeHtml(s.rollNumber || '--')}</td>
                <td class="py-2.5 text-slate-200 font-medium">${escapeHtml(s.fullName)}</td>
                <td class="py-2.5 text-center">
                  ${s.status === 'PRESENT'
                    ? `<span class="badge-green">Present</span>`
                    : `<span class="badge-red">Absent</span>`}
                </td>
                <td class="py-2.5 text-right text-xs text-slate-500">
                  ${s.markedAt ? formatRelative(s.markedAt) : '—'}
                </td>
              </tr>
            `).join('');
          }
          // Update pagination info
          document.getElementById('student-pagination-info').textContent =
            `Page ${pagination.page} of ${pagination.pages || 1}`;
          document.getElementById('student-prev-btn').disabled = pagination.page <= 1;
          document.getElementById('student-next-btn').disabled = pagination.page >= pagination.pages;
          totalPages = pagination.pages;
          currentPage = pagination.page;
        }
      } catch (err) {
        console.error('Student list fetch error:', err);
      }
    }

    async function fetchFeed() {
      try {
        const res = await apiFetch(`/faculty/attendance/sessions/${sessionId}/feed`);
        if (res.success && res.data) {
          const feed = res.data;
          const container = document.getElementById('recent-feed');
          if (!feed || feed.length === 0) {
            container.innerHTML = '<p class="text-xs text-slate-500 text-center">No recent activity</p>';
            return;
          }
          container.innerHTML = feed.map(ev => `
            <div class="flex items-center justify-between text-xs border-b border-slate-800/40 py-2 last:border-0">
              <div>
                <span class="font-medium text-slate-200">${escapeHtml(ev.student)}</span>
                <span class="text-slate-500 block">${escapeHtml(ev.rollNumber)}</span>
              </div>
              <div class="flex items-center gap-2">
                <span class="badge-green">Present</span>
                <span class="text-slate-500">${formatRelative(ev.markedAt)}</span>
              </div>
            </div>
          `).join('');
        }
      } catch (err) {
        console.error('Feed fetch error:', err);
      }
    }

    // Polling function: fetch all three in parallel
    async function pollMonitoring() {
      await Promise.all([fetchSummary(), fetchStudents(currentPage), fetchFeed()]);
    }

    // Debounced search/filter to avoid flooding API
    let searchTimeout = null;
    function onSearchOrFilterChange() {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        currentPage = 1;
        fetchStudents(currentPage);
      }, 300);
    }

    // Set up event listeners for search and filter
    const searchInput = document.getElementById('student-search');
    const filterSelect = document.getElementById('status-filter');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        currentSearch = e.target.value.trim();
        onSearchOrFilterChange();
      });
    }
    if (filterSelect) {
      filterSelect.addEventListener('change', (e) => {
        currentFilter = e.target.value;
        onSearchOrFilterChange();
      });
    }

    // Pagination buttons
    const prevBtn = document.getElementById('student-prev-btn');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (currentPage > 1) {
          currentPage--;
          fetchStudents(currentPage);
        }
      });
    }
    const nextBtn = document.getElementById('student-next-btn');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (currentPage < totalPages) {
          currentPage++;
          fetchStudents(currentPage);
        }
      });
    }

    // Start polling every 5 seconds
    await pollMonitoring(); // initial load
    pollingInterval = setInterval(pollMonitoring, 5000);

    // Session timer (local)
    const timerEl = document.getElementById('session-timer');
    function updateTimer() {
      if (!startedAt) return;
      const diff = Math.floor((Date.now() - startedAt) / 1000);
      const h = String(Math.floor(diff / 3600)).padStart(2, '0');
      const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
      const s = String(diff % 60).padStart(2, '0');
      if (timerEl) timerEl.textContent = `${h}:${m}:${s}`;
    }
    updateTimer();
    timerInterval = setInterval(updateTimer, 1000);

    // ---------- End Session ----------
    const endBtn = document.getElementById('btn-end-session');
    if (endBtn) {
      endBtn.addEventListener('click', async () => {
        if (!confirm('Are you sure you want to end this attendance session?')) return;
        endBtn.disabled = true;
        endBtn.innerHTML = '<span class="material-icons-round animate-spin">refresh</span> Ending...';

        try {
          await apiFetch(`/faculty/attendance/sessions/${sessionId}/end`, { method: 'PATCH' });
          // Stop polling and timer
          clearInterval(pollingInterval);
          clearInterval(timerInterval);
          if (qrPollingInterval) clearInterval(qrPollingInterval);
          await apiFetch(`/faculty/attendance/sessions/${sessionId}/qr/stop`, { method: 'POST' }).catch(() => {});
          
          byId('qr-active').classList.add('hidden');
          byId('qr-active').classList.remove('flex');
          byId('qr-stopped').classList.remove('hidden');

          // Force one final summary fetch
          await fetchSummary();
          showToast('Session ended successfully', 'success');
          setTimeout(() => { window.location.href = resolvePath('attendance-history.html'); }, 2000);
        } catch (err) {
          showToast(err.message || 'Failed to end session', 'error');
          endBtn.disabled = false;
          endBtn.innerHTML = '<span class="material-icons-round">stop_circle</span> End Session';
        }
      });
    }

    // Cleanup on page unload
    window.addEventListener('beforeunload', () => {
      if (pollingInterval) clearInterval(pollingInterval);
      if (timerInterval) clearInterval(timerInterval);
      if (qrPollingInterval) clearInterval(qrPollingInterval);
    });
  }

  async function initFacultyAttendanceHistory() {
    if (!getToken()) return redirectToLogin();
    
    try {
      const response = await apiFetch('/faculty/attendance/sessions/history');
      const sessions = response.data || [];
      const tbody = byId('history-table-body');
      
      if (!tbody) return;
      
      if (sessions.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="px-6 py-10 text-center text-slate-500">No session history found.</td></tr>';
        return;
      }
      
      tbody.innerHTML = sessions.map(session => `
        <tr class="table-row border-b border-slate-800/40 transition-colors">
          <td class="px-6 py-4 text-slate-300 text-sm">${escapeHtml(formatDate(session.startedAt))}</td>
          <td class="px-6 py-4 text-slate-300 font-medium">${escapeHtml(session.subject?.name || 'Unknown')}</td>
          <td class="px-6 py-4 text-slate-400 text-sm">${escapeHtml(session.branch?.code || 'General')}</td>
          <td class="px-6 py-4 text-slate-400 text-sm">${escapeHtml(session.duration || 0)} mins</td>
          <td class="px-6 py-4 text-slate-400 text-sm">0 <span class="text-xs text-slate-600">(Not implemented)</span></td>
          <td class="px-6 py-4"><span class="${session.status === 'ACTIVE' ? 'badge-amber' : 'badge-green'}">${escapeHtml(session.status)}</span></td>
        </tr>
      `).join('');
      
    } catch (error) {
      showToast(error.message || 'Failed to load session history', 'error');
    }
  }
  // ==========================================
  // Student Enrollment Controller (Sprint 2.4)
  // ==========================================
  async function initStudentEnrollmentPage() {
    try {
      const response = await apiFetch('/student/enrollment');
      if (response.success && response.data) {
        const e = response.data;
        setText('enrollment-academic-year', e.academicYear);
        setText('enrollment-department', e.department?.name || e.department?.code || '--');
        setText('enrollment-branch', e.branch?.name || e.branch?.code || '--');
        setText('enrollment-semester', `Semester ${e.semester}`);
        setText('enrollment-division', e.division || '--');
        setText('enrollment-batch', e.batch || '--');
        setText('enrollment-date', new Date(e.enrolledAt).toLocaleDateString());
        
        const statusEl = byId('enrollment-status');
        if (statusEl) {
          statusEl.textContent = e.status;
          statusEl.className = e.status === 'ACTIVE' ? 'badge-green' : 'badge-red';
        }
      } else {
        showToast(response.message || 'Failed to load enrollment', 'error');
      }
    } catch (error) {
      console.error('Error fetching student enrollment:', error);
      showToast('Error fetching enrollment', 'error');
    }
  }

  // ==========================================
  // Admin Enrollments Controller (Sprint 2.4)
  // ==========================================
  async function initAdminEnrollmentsPage() {
    let currentPage = 1;
    const limit = 10;

    async function loadBranches() {
      try {
        const res = await apiFetch('/admin/branches');
        if (res.success) {
          const select = byId('enrollment-branch-filter');
          if (select) {
            res.data.forEach(b => {
              const opt = document.createElement('option');
              opt.value = b.id || b._id;
              opt.textContent = b.name;
              select.appendChild(opt);
            });
          }
        }
      } catch (err) {
        console.error('Failed to load branches', err);
      }
    }

    async function fetchEnrollments() {
      const tbody = byId('enrollments-table-body');
      if (!tbody) return;
      
      tbody.innerHTML = '<tr><td colspan="7" class="px-6 py-10 text-center text-slate-500">Loading...</td></tr>';
      
      try {
        const search = byId('enrollment-search')?.value || '';
        const branch = byId('enrollment-branch-filter')?.value || '';
        const semester = byId('enrollment-semester-filter')?.value || '';
        const status = byId('enrollment-status-filter')?.value || '';

        let url = `/admin/enrollments?page=${currentPage}&limit=${limit}`;
        if (search) url += `&search=${encodeURIComponent(search)}`;
        if (branch) url += `&branch=${branch}`;
        if (semester) url += `&semester=${semester}`;
        if (status) url += `&status=${status}`;

        const res = await apiFetch(url);
        if (res.success) {
          renderEnrollments(res.data);
          updatePagination(res.pagination);
        } else {
          tbody.innerHTML = `<tr><td colspan="7" class="px-6 py-10 text-center text-red-400">Failed to load</td></tr>`;
        }
      } catch (err) {
        console.error(err);
        tbody.innerHTML = `<tr><td colspan="7" class="px-6 py-10 text-center text-red-400">Error loading data</td></tr>`;
      }
    }

    function renderEnrollments(data) {
      const tbody = byId('enrollments-table-body');
      if (!tbody) return;
      
      if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="px-6 py-10 text-center text-slate-500">No enrollments found.</td></tr>';
        return;
      }

      tbody.innerHTML = data.map(e => `
        <tr class="hover:bg-slate-800/30 transition-colors">
          <td class="px-6 py-4">
            <div class="font-medium text-slate-200">${escapeHtml(e.student?.profile?.fullName || '--')}</div>
            <div class="text-xs text-slate-500">${escapeHtml(e.student?.email || '--')}</div>
          </td>
          <td class="px-6 py-4 text-slate-300">${escapeHtml(e.branch?.code || '--')}</td>
          <td class="px-6 py-4 text-slate-300">Sem ${e.semester}</td>
          <td class="px-6 py-4 text-slate-300">${escapeHtml(e.division || '--')} / ${escapeHtml(e.batch || '--')}</td>
          <td class="px-6 py-4 text-slate-300">${escapeHtml(e.academicYear || '--')}</td>
          <td class="px-6 py-4">
            <span class="${e.status === 'ACTIVE' ? 'badge-green' : 'badge-red'}">${e.status}</span>
          </td>
          <td class="px-6 py-4">
            <button class="text-slate-400 hover:text-violet-400 toggle-status-btn" data-id="${e._id}" data-status="${e.status}">
              ${e.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
            </button>
          </td>
        </tr>
      `).join('');

      tbody.querySelectorAll('.toggle-status-btn').forEach(btn => {
        btn.addEventListener('click', async (ev) => {
          const id = ev.target.dataset.id;
          const status = ev.target.dataset.status;
          const action = status === 'ACTIVE' ? 'deactivate' : 'reactivate';
          
          if (!confirm(`Are you sure you want to ${action} this enrollment?`)) return;
          
          try {
            const res = await apiFetch(`/admin/enrollments/${id}/${action}`, { method: 'PATCH' });
            if (res.success) {
              showToast(`Enrollment ${action}d successfully`);
              fetchEnrollments();
            } else {
              showToast(res.message, 'error');
            }
          } catch (err) {
            showToast('Action failed', 'error');
          }
        });
      });
    }

    function updatePagination(pagination) {
      if (!pagination) return;
      const { page, totalPages } = pagination;
      currentPage = page;
      
      setText('page-indicator', `Page ${page} of ${totalPages || 1}`);
      const btnPrev = byId('btn-prev');
      const btnNext = byId('btn-next');
      if (btnPrev) btnPrev.disabled = page <= 1;
      if (btnNext) btnNext.disabled = page >= totalPages;
    }

    // Event listeners
    ['enrollment-search', 'enrollment-branch-filter', 'enrollment-semester-filter', 'enrollment-status-filter'].forEach(id => {
      const el = byId(id);
      if (el) {
        if (el.tagName === 'SELECT') {
          el.addEventListener('change', () => { currentPage = 1; fetchEnrollments(); });
        } else {
          el.addEventListener('input', () => { currentPage = 1; fetchEnrollments(); });
        }
      }
    });

    byId('btn-prev')?.addEventListener('click', () => { if (currentPage > 1) { currentPage--; fetchEnrollments(); } });
    byId('btn-next')?.addEventListener('click', () => { currentPage++; fetchEnrollments(); });

    await loadBranches();
    await fetchEnrollments();
  }


  document.addEventListener('DOMContentLoaded', async () => {
    initCommonGuards();

    if (page === 'login') {
      initLoginPage();
    } else if (page === 'student-dashboard') {
      await initStudentDashboard();
    } else if (page === 'student-profile') {
      await initStudentProfile();
    } else if (page === 'student-subjects') {
      await initStudentSubjects();
    } else if (page === 'student-faculty') {
      await initStudentFaculty();
    } else if (page === 'faculty-dashboard') {
      await initFacultyDashboard();
    } else if (page === 'faculty-profile') {
      await initFacultyProfile();
    } else if (page === 'faculty-assignments') {
      await initFacultyAssignments();
    } else if (page === 'faculty-attendance') {
      await initFacultyAttendance();
    } else if (page === 'faculty-attendance-session') {
      await initFacultyAttendanceSession();
    } else if (page === 'faculty-attendance-history') {
      await initFacultyAttendanceHistory();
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
    } else if (page === 'admin-departments') {
      await initDepartmentsPage();
    } else if (page === 'admin-faculty-assignments') {
      await initAssignmentsPage();
    } else if (page === 'admin-attendance-reports') {
      await initAttendanceReportsPage();
    } else if (page === 'admin-reports') {
      await initReportsPage();
    } else if (page === 'admin-enrollments') {
      await initAdminEnrollmentsPage();
    } else if (page === 'student-enrollment') {
      await initStudentEnrollmentPage();
    }
  });

  window.showNotice = showToast;
})();
