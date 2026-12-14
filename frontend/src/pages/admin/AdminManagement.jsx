import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Download, RefreshCw, ShieldCheck, UserPlus } from 'lucide-react';
import { ChassisLayout } from '../../components/common/ChassisLayout';
import { api } from '../../services/api';

const SECTIONS = [
  ['users', 'Users & whitelist'],
  ['academic', 'Academic structure'],
  ['assignments', 'Teaching assignments'],
  ['enrollments', 'Student enrollments'],
  ['reports', 'Defaulters & reports'],
  ['security', 'Security & audit']
];

const currentAcademicYear = () => {
  const now = new Date();
  const start = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}-${start + 1}`;
};

const listFrom = (response, key) => {
  const data = response?.data;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

const optionId = value => String(value?._id || value || '');

function FormField({ label, children }) {
  return (
    <label className="block space-y-1.5 text-xs font-semibold text-primary">
      {label}
      {children}
    </label>
  );
}

function TextInput({ value, onChange, type = 'text', required = false, min, max, placeholder }) {
  return (
    <input
      value={value}
      onChange={event => onChange(event.target.value)}
      type={type}
      required={required}
      min={min}
      max={max}
      placeholder={placeholder}
      className="w-full rounded-xl border border-surface-container-high bg-surface-container-low px-3 py-2.5 text-sm text-on-surface"
    />
  );
}

function SelectInput({ value, onChange, children, required = false }) {
  return (
    <select
      value={value}
      onChange={event => onChange(event.target.value)}
      required={required}
      className="w-full rounded-xl border border-surface-container-high bg-surface-container-low px-3 py-2.5 text-sm text-on-surface"
    >
      {children}
    </select>
  );
}

export function AdminManagement({ section }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [branches, setBranches] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [students, setStudents] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [defaulters, setDefaulters] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [devices, setDevices] = useState([]);
  const [academicYear, setAcademicYear] = useState(currentAcademicYear());
  const [academicTab, setAcademicTab] = useState('departments');
  const [editing, setEditing] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [bulkResult, setBulkResult] = useState('');
  const [threshold, setThreshold] = useState('75');
  const [actionFilter, setActionFilter] = useState('');
  const [userForm, setUserForm] = useState({ email: '', name: '', role: 'student', department: '' });
  const [bulkForm, setBulkForm] = useState({ emails: '', role: 'student' });
  const [academicForm, setAcademicForm] = useState({});
  const [assignmentForm, setAssignmentForm] = useState({
    faculty: '', department: '', branch: '', subject: '', year: '1', semester: '1',
    academicYear: currentAcademicYear(), division: '', batch: '', room: '', allowOutsideDepartment: false
  });
  const [enrollmentForm, setEnrollmentForm] = useState({
    student: '', department: '', branch: '', semester: '1',
    academicYear: currentAcademicYear(), division: 'A', batch: 'B1'
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (section === 'users') {
        const [response, departmentResponse] = await Promise.all([
          api.get(`/admin/users?limit=100${userSearch ? `&search=${encodeURIComponent(userSearch)}` : ''}`),
          api.get('/admin/departments?limit=100&isActive=true')
        ]);
        if (!response.success || !departmentResponse.success) {
          throw new Error(response.message || departmentResponse.message || 'Unable to load users.');
        }
        setUsers(listFrom(response, 'users'));
        setDepartments(listFrom(departmentResponse, 'departments'));
      } else if (section === 'academic') {
        const [departmentResponse, branchResponse, subjectResponse, yearResponse] = await Promise.all([
          api.get('/admin/departments?limit=100'),
          api.get('/admin/branches?limit=100'),
          api.get('/admin/subjects?limit=100'),
          api.get('/admin/academic-years')
        ]);
        if (![departmentResponse, branchResponse, subjectResponse, yearResponse].every(response => response.success)) {
          throw new Error('Unable to load academic structure.');
        }
        setDepartments(listFrom(departmentResponse, 'departments'));
        setBranches(listFrom(branchResponse, 'branches'));
        setSubjects(listFrom(subjectResponse, 'subjects'));
        const years = yearResponse.data?.availableAcademicYears || [];
        if (years.length) setAcademicYear(yearResponse.data.currentAcademicYear || years[0]);
      } else if (section === 'assignments') {
        const [assignmentResponse, departmentResponse, branchResponse, subjectResponse, facultyResponse] = await Promise.all([
          api.get('/admin/assignments?limit=100'),
          api.get('/admin/departments?limit=100&isActive=true'),
          api.get('/admin/branches?limit=100&isActive=true'),
          api.get('/admin/subjects?limit=100&isActive=true'),
          api.get('/admin/users?role=faculty&status=active&limit=100')
        ]);
        if (![assignmentResponse, departmentResponse, branchResponse, subjectResponse, facultyResponse].every(response => response.success)) {
          throw new Error('Unable to load assignment options.');
        }
        setAssignments(listFrom(assignmentResponse, 'assignments'));
        setDepartments(listFrom(departmentResponse, 'departments'));
        setBranches(listFrom(branchResponse, 'branches'));
        setSubjects(listFrom(subjectResponse, 'subjects'));
        setFaculty(listFrom(facultyResponse, 'users'));
      } else if (section === 'enrollments') {
        const [enrollmentResponse, departmentResponse, branchResponse, studentResponse] = await Promise.all([
          api.get('/admin/enrollments?limit=100'),
          api.get('/admin/departments?limit=100&isActive=true'),
          api.get('/admin/branches?limit=100&isActive=true'),
          api.get('/admin/users?role=student&status=active&limit=100')
        ]);
        if (![enrollmentResponse, departmentResponse, branchResponse, studentResponse].every(response => response.success)) {
          throw new Error('Unable to load enrollment options.');
        }
        setEnrollments(listFrom(enrollmentResponse, 'enrollments'));
        setDepartments(listFrom(departmentResponse, 'departments'));
        setBranches(listFrom(branchResponse, 'branches'));
        setStudents(listFrom(studentResponse, 'users'));
      } else if (section === 'reports') {
        const response = await api.get(`/reports/defaulters?threshold=${encodeURIComponent(threshold)}`);
        if (!response.success) throw new Error(response.message || 'Unable to load the defaulters report.');
        setDefaulters(listFrom(response, 'defaulters'));
      } else if (section === 'security') {
        const [logsResponse, devicesResponse] = await Promise.all([
          api.get(`/admin/audit-logs?limit=100${actionFilter ? `&action=${encodeURIComponent(actionFilter)}` : ''}`),
          api.get('/admin/trusted-devices')
        ]);
        if (!logsResponse.success || !devicesResponse.success) {
          throw new Error(logsResponse.message || devicesResponse.message || 'Unable to load security data.');
        }
        setAuditLogs(listFrom(logsResponse, 'auditLogs'));
        setDevices(listFrom(devicesResponse, 'devices'));
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to load this administration section.');
    } finally {
      setLoading(false);
    }
  }, [actionFilter, section, threshold, userSearch]);

  useEffect(() => {
    load();
  }, [load]);

  const runAction = async (action, successMessage) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(successMessage);
      setEditing('');
      await load();
    } catch (requestError) {
      setError(requestError.message || 'The requested change could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const saveUser = event => {
    event.preventDefault();
    runAction(async () => {
      const payload = {
        email: userForm.email.trim(),
        name: userForm.name.trim(),
        role: userForm.role
      };
      if (userForm.role === 'faculty' && userForm.department) payload.department = userForm.department;
      const response = await api.post('/admin/users', payload);
      if (!response.success) throw new Error(response.message || 'Unable to whitelist user.');
      setUserForm({ email: '', name: '', role: 'student', department: '' });
    }, 'User added to the whitelist. They must complete registration before approval.');
  };

  const importUsers = event => {
    event.preventDefault();
    const emails = [...new Set(bulkForm.emails.split(/[\s,;]+/).map(email => email.trim()).filter(Boolean))];
    if (!emails.length) {
      setError('Enter at least one email address to import.');
      return;
    }
    runAction(async () => {
      const results = await Promise.allSettled(emails.map(async email => {
        const created = await api.post('/admin/users', { email, role: bulkForm.role });
        if (!created.success) throw new Error(created.message || 'Whitelist failed');
        const userId = created.data?.id || created.data?.user?.id;
        if (!userId) throw new Error('Account added, but the server did not return its identifier for invitation.');
        const invited = await api.post(`/admin/users/${userId}/invite`, {});
        if (!invited.success) throw new Error(`Account added, but invitation failed: ${invited.message || 'email request failed'}`);
      }));
      const failures = results.flatMap((result, index) => (
        result.status === 'rejected' || !result.value.success
          ? [`${emails[index]}: ${result.reason?.message || result.value?.message || 'Import failed'}`]
          : []
      ));
      setBulkResult(`${emails.length - failures.length} invited; ${failures.length} need attention.${failures.length ? ` ${failures.join(' · ')}` : ''}`);
      if (failures.length === emails.length) throw new Error(failures.join(' · '));
      setBulkForm({ ...bulkForm, emails: '' });
    }, 'Bulk whitelist import completed.');
  };

  const approveUser = user => runAction(async () => {
    const response = await api.patch(`/admin/users/${user._id}/approve`, {});
    if (!response.success) throw new Error(response.message || 'Unable to approve user.');
  }, `${user.email} approved.`);

  const toggleUser = user => runAction(async () => {
    const response = await api.patch(`/admin/users/${user._id}/status`, { isActive: !user.isActive });
    if (!response.success) throw new Error(response.message || 'Unable to update user status.');
  }, `User ${user.isActive ? 'deactivated' : 'activated'}.`);

  const sendInvite = user => runAction(async () => {
    const response = await api.post(`/admin/users/${user._id}/invite`, {});
    if (!response.success) throw new Error(response.message || 'Unable to send the registration invitation.');
  }, `Registration invitation sent to ${user.email}.`);

  const setAcademicField = (field, value) => setAcademicForm(current => ({ ...current, [field]: value }));

  const startAcademicEdit = item => {
    setEditing(item._id);
    if (academicTab === 'departments') {
      setAcademicForm({ name: item.name, code: item.code, description: item.description || '' });
    } else if (academicTab === 'branches') {
      setAcademicForm({
        name: item.name, code: item.code, description: item.description || '',
        department: optionId(item.department), duration: String(item.duration || 4)
      });
    } else {
      setAcademicForm({
        name: item.name, code: item.code, description: item.description || '',
        branch: optionId(item.branch), year: String(item.year || 1), semester: String(item.semester || 1),
        credits: String(item.credits || 3), type: item.type || 'core',
        academicYear: item.academicYear || academicYear
      });
    }
  };

  const saveAcademic = event => {
    event.preventDefault();
    const kind = academicTab;
    runAction(async () => {
      const paths = { departments: 'departments', branches: 'branches', subjects: 'subjects' };
      const path = `/admin/${paths[kind]}${editing ? `/${editing}` : ''}`;
      const payload = { ...academicForm };
      if (kind === 'branches') payload.duration = Number(payload.duration);
      if (kind === 'subjects') {
        payload.year = Number(payload.year || 1);
        payload.semester = Number(payload.semester || 1);
        payload.credits = Number(payload.credits || 3);
        payload.type = payload.type || 'core';
        payload.academicYear = payload.academicYear || academicYear;
      }
      const response = editing ? await api.put(path, payload) : await api.post(path, payload);
      if (!response.success) throw new Error(response.message || `Unable to save ${kind.slice(0, -1)}.`);
      setAcademicForm({});
    }, `${kind.slice(0, -1)} ${editing ? 'updated' : 'created'} successfully.`);
  };

  const toggleAcademic = item => {
    const path = `/admin/${academicTab}/${item._id}/${item.isActive ? 'deactivate' : 'reactivate'}`;
    runAction(async () => {
      const response = await api.patch(path, {});
      if (!response.success) throw new Error(response.message || 'Unable to update academic record.');
    }, `${academicTab.slice(0, -1)} ${item.isActive ? 'deactivated' : 'reactivated'}.`);
  };

  const saveAssignment = event => {
    event.preventDefault();
    runAction(async () => {
      const payload = {
        ...assignmentForm,
        year: Number(assignmentForm.year),
        semester: Number(assignmentForm.semester),
        division: assignmentForm.division || null,
        batch: assignmentForm.batch || null,
        room: assignmentForm.room || null
      };
      const response = editing
        ? await api.put(`/admin/assignments/${editing}`, payload)
        : await api.post('/admin/assignments', payload);
      if (!response.success) throw new Error(response.message || 'Unable to save teaching assignment.');
      setAssignmentForm({
        faculty: '', department: '', branch: '', subject: '', year: '1', semester: '1',
        academicYear, division: '', batch: '', room: '', allowOutsideDepartment: false
      });
    }, `Teaching assignment ${editing ? 'updated' : 'created'}.`);
  };

  const startAssignmentEdit = item => {
    setEditing(item._id);
    setAssignmentForm({
      faculty: optionId(item.faculty), department: optionId(item.department), branch: optionId(item.branch),
      subject: optionId(item.subject), year: String(item.year || 1), semester: String(item.semester || 1),
      academicYear: item.academicYear || academicYear, division: item.division || '', batch: item.batch || '',
      room: item.room || '', allowOutsideDepartment: true
    });
  };

  const toggleAssignment = item => runAction(async () => {
    const action = item.isActive ? 'deactivate' : 'reactivate';
    const response = await api.patch(`/admin/assignments/${item._id}/${action}`, {});
    if (!response.success) throw new Error(response.message || `Unable to ${action} assignment.`);
  }, `Assignment ${item.isActive ? 'deactivated' : 'reactivated'}.`);

  const saveEnrollment = event => {
    event.preventDefault();
    runAction(async () => {
      const payload = { ...enrollmentForm, semester: Number(enrollmentForm.semester) };
      const response = editing
        ? await api.patch(`/admin/enrollments/${editing}`, payload)
        : await api.post('/admin/enrollments', payload);
      if (!response.success) throw new Error(response.message || 'Unable to save student enrollment.');
      setEnrollmentForm({
        student: '', department: '', branch: '', semester: '1',
        academicYear, division: 'A', batch: 'B1'
      });
    }, `Student enrollment ${editing ? 'updated' : 'created'}.`);
  };

  const startEnrollmentEdit = item => {
    setEditing(item._id);
    setEnrollmentForm({
      student: optionId(item.student), department: optionId(item.department), branch: optionId(item.branch),
      semester: String(item.semester), academicYear: item.academicYear,
      division: item.division || '', batch: item.batch || ''
    });
  };

  const toggleEnrollment = item => runAction(async () => {
    const action = item.status === 'ACTIVE' ? 'deactivate' : 'reactivate';
    const response = await api.patch(`/admin/enrollments/${item._id}/${action}`, {});
    if (!response.success) throw new Error(response.message || `Unable to ${action} enrollment.`);
  }, `Enrollment ${item.status === 'ACTIVE' ? 'deactivated' : 'reactivated'}.`);

  const loadDefaulters = event => {
    event?.preventDefault();
    load();
  };

  const dispatchWarnings = () => runAction(async () => {
    const response = await api.post('/reports/defaulters/send-warnings', { threshold: Number(threshold) });
    if (!response.success) throw new Error(response.message || 'Unable to send warning emails.');
    setNotice(response.message || 'Warning emails dispatched.');
  }, 'Warning dispatch completed.');

  const exportDefaulters = () => {
    const rows = [
      ['Name', 'Email', 'Roll number', 'Attendance %', 'Present', 'Absent', 'Total sessions', 'Severity'],
      ...defaulters.map(item => [
        item.student?.name, item.student?.email, item.student?.rollNumber,
        item.stats?.percentage, item.stats?.presentCount, item.stats?.absentCount,
        item.stats?.totalSessions, item.severity
      ])
    ];
    const csvCell = value => {
      const text = value == null ? '' : String(value);
      return `"${(/^[\s]*[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
    };
    const blob = new Blob([rows.map(row => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'attendance-defaulters.csv';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const toggleDevice = device => runAction(async () => {
    const response = await api.patch(`/admin/trusted-devices/${device.userId}/${device.deviceId}`, {
      isApproved: !device.isApproved
    });
    if (!response.success) throw new Error(response.message || 'Unable to update device approval.');
  }, `Device ${device.isApproved ? 'revoked' : 'approved'}.`);

  const title = SECTIONS.find(([key]) => key === section)?.[1] || 'Administration';

  return (
    <ChassisLayout
      title={title}
      subtitle="Manage institutional access, academic structure, and attendance governance."
      actions={
        <button type="button" onClick={load} disabled={loading} className="btn-secondary inline-flex items-center gap-2 text-xs disabled:opacity-60">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      }
    >
      <div className="space-y-5">
        <nav className="flex flex-wrap gap-2" aria-label="Administration sections">
          {SECTIONS.map(([key, label]) => (
            <Link
              key={key}
              to={`/admin/${key}`}
              className={`rounded-full px-4 py-2 text-xs font-bold ${section === key ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-primary hover:bg-surface-container-high'}`}
            >
              {label}
            </Link>
          ))}
        </nav>

        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-error-container p-4 text-sm text-on-error-container">
            <span className="inline-flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
            <button type="button" onClick={load} className="font-bold underline">Retry</button>
          </div>
        )}
        {notice && <p role="status" className="rounded-2xl bg-secondary-container p-4 text-sm text-on-surface">{notice}</p>}
        {loading ? (
          <p role="status" className="card-white p-8 text-center text-sm text-on-surface-variant">Loading {title.toLowerCase()}…</p>
        ) : (
          <>
            {section === 'users' && (
              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <section className="card-white space-y-4 p-5 shadow-card">
                  <h2 className="font-bold text-primary">Whitelist an account</h2>
                  <form onSubmit={saveUser} className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Email">
                      <TextInput value={userForm.email} onChange={value => setUserForm({ ...userForm, email: value })} type="email" required placeholder="person@institution.edu" />
                    </FormField>
                    <FormField label="Full name">
                      <TextInput value={userForm.name} onChange={value => setUserForm({ ...userForm, name: value })} placeholder="Full name" />
                    </FormField>
                    <FormField label="Account role">
                      <SelectInput value={userForm.role} onChange={value => setUserForm({ ...userForm, role: value })} required>
                        <option value="student">Student</option><option value="faculty">Faculty</option>
                      </SelectInput>
                    </FormField>
                    {userForm.role === 'faculty' && (
                      <FormField label="Department">
                        <SelectInput value={userForm.department} onChange={value => setUserForm({ ...userForm, department: value })}>
                          <option value="">Select department</option>
                          {departments.map(item => <option key={item._id} value={item.name}>{item.name} ({item.code})</option>)}
                        </SelectInput>
                      </FormField>
                    )}
                    <button disabled={saving} className="btn-primary inline-flex items-center justify-center gap-2 text-xs disabled:opacity-60 sm:col-span-2">
                      <UserPlus className="h-4 w-4" /> Add to whitelist
                    </button>
                  </form>

                  <form onSubmit={importUsers} className="space-y-3 border-t border-surface-container-high pt-4">
                    <h3 className="text-sm font-bold text-primary">Bulk invite</h3>
                    <FormField label="Role">
                      <SelectInput value={bulkForm.role} onChange={value => setBulkForm({ ...bulkForm, role: value })}>
                        <option value="student">Students</option><option value="faculty">Faculty</option>
                      </SelectInput>
                    </FormField>
                    <FormField label="Email addresses (comma, space, or line separated)">
                      <textarea rows={4} value={bulkForm.emails} onChange={event => setBulkForm({ ...bulkForm, emails: event.target.value })} className="w-full rounded-xl border border-surface-container-high bg-surface-container-low p-3 text-sm" placeholder={'student1@institution.edu\nstudent2@institution.edu'} />
                    </FormField>
                    <button disabled={saving} className="btn-secondary text-xs disabled:opacity-60">Import & send invites</button>
                    {bulkResult && <p role="status" className="text-xs text-on-surface-variant">{bulkResult}</p>}
                  </form>
                </section>

                <section className="card-white space-y-4 p-5 shadow-card">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-bold text-primary">Whitelisted accounts</h2>
                    <input value={userSearch} onChange={event => setUserSearch(event.target.value)} placeholder="Search users" className="rounded-xl border border-surface-container-high bg-surface-container-low px-3 py-2 text-xs" />
                  </div>
                  {users.length ? (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[560px] text-left text-xs">
                        <thead><tr className="border-b text-outline"><th className="py-2">Name / email</th><th>Role</th><th>State</th><th>Action</th></tr></thead>
                        <tbody className="divide-y divide-surface-container-high">
                          {users.map(user => (
                            <tr key={user._id}>
                              <td className="py-3"><strong>{user.profile?.fullName || user.email}</strong><span className="block text-on-surface-variant">{user.email}</span></td>
                              <td className="capitalize">{user.role}</td>
                              <td>{user.isPending ? 'Pending approval' : user.isActive ? 'Active' : 'Inactive'}</td>
                              <td>
                                {user.isPending ? (
                                  user.metadata?.registrationCompleted ? (
                                    <button type="button" onClick={() => approveUser(user)} disabled={saving} className="font-bold text-primary underline">Approve</button>
                                  ) : (
                                    <button type="button" onClick={() => sendInvite(user)} disabled={saving} className="font-bold text-primary underline">Send invite</button>
                                  )
                                ) : (
                                  <button type="button" onClick={() => toggleUser(user)} disabled={saving} className="font-bold text-primary underline">
                                    {user.isActive ? 'Deactivate' : 'Activate'}
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <p className="rounded-xl bg-surface-container-low p-5 text-sm text-on-surface-variant">No whitelisted accounts match.</p>}
                </section>
              </div>
            )}

            {section === 'academic' && (
              <section className="card-white space-y-5 p-5 shadow-card">
                <div className="flex flex-wrap gap-2">
                  {['departments', 'branches', 'subjects'].map(tab => (
                    <button key={tab} type="button" onClick={() => { setAcademicTab(tab); setEditing(''); setAcademicForm({}); }} className={`rounded-full px-4 py-2 text-xs font-bold capitalize ${academicTab === tab ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-primary'}`}>{tab}</button>
                  ))}
                </div>
                <div className="grid gap-5 xl:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.2fr)]">
                  <form onSubmit={saveAcademic} className="space-y-3 rounded-2xl bg-surface-container-low p-4">
                    <h2 className="font-bold capitalize text-primary">{editing ? 'Edit' : 'Create'} {academicTab.slice(0, -1)}</h2>
                    <FormField label="Name"><TextInput value={academicForm.name || ''} onChange={value => setAcademicField('name', value)} required /></FormField>
                    <FormField label="Code"><TextInput value={academicForm.code || ''} onChange={value => setAcademicField('code', value)} required /></FormField>
                    <FormField label="Description"><TextInput value={academicForm.description || ''} onChange={value => setAcademicField('description', value)} /></FormField>
                    {academicTab === 'branches' && <>
                      <FormField label="Department"><SelectInput value={academicForm.department || ''} onChange={value => setAcademicField('department', value)} required><option value="">Select department</option>{departments.filter(item => item.isActive).map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</SelectInput></FormField>
                      <FormField label="Program duration (years)"><TextInput value={academicForm.duration || '4'} onChange={value => setAcademicField('duration', value)} type="number" min="1" required /></FormField>
                    </>}
                    {academicTab === 'subjects' && <>
                      <FormField label="Branch"><SelectInput value={academicForm.branch || ''} onChange={value => setAcademicField('branch', value)} required><option value="">Select branch</option>{branches.filter(item => item.isActive).map(item => <option key={item._id} value={item._id}>{item.name} ({item.code})</option>)}</SelectInput></FormField>
                      <div className="grid grid-cols-2 gap-3">
                        <FormField label="Year"><TextInput value={academicForm.year || '1'} onChange={value => setAcademicField('year', value)} type="number" min="1" required /></FormField>
                        <FormField label="Semester"><TextInput value={academicForm.semester || '1'} onChange={value => setAcademicField('semester', value)} type="number" min="1" max="8" required /></FormField>
                        <FormField label="Credits"><TextInput value={academicForm.credits || '3'} onChange={value => setAcademicField('credits', value)} type="number" min="1" max="10" required /></FormField>
                        <FormField label="Type"><SelectInput value={academicForm.type || 'core'} onChange={value => setAcademicField('type', value)}><option value="core">Core</option><option value="elective">Elective</option></SelectInput></FormField>
                      </div>
                      <FormField label="Academic year"><TextInput value={academicForm.academicYear || academicYear} onChange={value => setAcademicField('academicYear', value)} required placeholder="2026-2027" /></FormField>
                    </>}
                    <div className="flex gap-2">
                      <button disabled={saving} className="btn-primary text-xs disabled:opacity-60">{editing ? 'Save changes' : `Create ${academicTab.slice(0, -1)}`}</button>
                      {editing && <button type="button" onClick={() => { setEditing(''); setAcademicForm({}); }} className="btn-ghost text-xs">Cancel</button>}
                    </div>
                  </form>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[460px] text-left text-xs">
                      <thead><tr className="border-b text-outline"><th className="py-2">Name</th><th>Code</th><th>Parent / details</th><th>Status</th><th>Actions</th></tr></thead>
                      <tbody className="divide-y divide-surface-container-high">
                        {(academicTab === 'departments' ? departments : academicTab === 'branches' ? branches : subjects).map(item => (
                          <tr key={item._id}>
                            <td className="py-3 font-semibold">{item.name}</td><td>{item.code}</td>
                            <td>{academicTab === 'branches' ? item.department?.name || '—' : academicTab === 'subjects' ? `${item.branch?.name || '—'} · Sem ${item.semester}` : item.description || '—'}</td>
                            <td>{item.isActive ? 'Active' : 'Inactive'}</td>
                            <td className="whitespace-nowrap">
                              <button type="button" onClick={() => startAcademicEdit(item)} className="mr-3 font-bold text-primary underline">Edit</button>
                              <button type="button" onClick={() => toggleAcademic(item)} className="font-bold text-primary underline">{item.isActive ? 'Deactivate' : 'Reactivate'}</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!(academicTab === 'departments' ? departments : academicTab === 'branches' ? branches : subjects).length && <p className="mt-4 text-sm text-on-surface-variant">No {academicTab} have been created yet.</p>}
                  </div>
                </div>
              </section>
            )}

            {section === 'assignments' && (
              <section className="card-white space-y-5 p-5 shadow-card">
                <form onSubmit={saveAssignment} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <h2 className="font-bold text-primary sm:col-span-2 xl:col-span-4">{editing ? 'Edit teaching assignment' : 'Assign teaching responsibility'}</h2>
                  <FormField label="Faculty"><SelectInput value={assignmentForm.faculty} onChange={value => setAssignmentForm({ ...assignmentForm, faculty: value })} required><option value="">Select faculty</option>{faculty.map(item => <option key={item._id} value={item._id}>{item.profile?.fullName || item.email}</option>)}</SelectInput></FormField>
                  <FormField label="Department"><SelectInput value={assignmentForm.department} onChange={value => setAssignmentForm({ ...assignmentForm, department: value, branch: '', subject: '' })} required><option value="">Select department</option>{departments.map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</SelectInput></FormField>
                  <FormField label="Branch"><SelectInput value={assignmentForm.branch} onChange={value => setAssignmentForm({ ...assignmentForm, branch: value, subject: '' })} required><option value="">Select branch</option>{branches.filter(item => optionId(item.department) === assignmentForm.department).map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</SelectInput></FormField>
                  <FormField label="Subject"><SelectInput value={assignmentForm.subject} onChange={value => {
                    const subject = subjects.find(item => item._id === value);
                    setAssignmentForm({ ...assignmentForm, subject: value, semester: String(subject?.semester || assignmentForm.semester), year: String(subject?.year || assignmentForm.year), academicYear: subject?.academicYear || assignmentForm.academicYear });
                  }} required><option value="">Select subject</option>{subjects.filter(item => optionId(item.branch) === assignmentForm.branch).map(item => <option key={item._id} value={item._id}>{item.name} ({item.code})</option>)}</SelectInput></FormField>
                  <FormField label="Academic year"><TextInput value={assignmentForm.academicYear} onChange={value => setAssignmentForm({ ...assignmentForm, academicYear: value })} required /></FormField>
                  <FormField label="Year"><TextInput value={assignmentForm.year} onChange={value => setAssignmentForm({ ...assignmentForm, year: value })} type="number" min="1" max="4" required /></FormField>
                  <FormField label="Semester"><TextInput value={assignmentForm.semester} onChange={value => setAssignmentForm({ ...assignmentForm, semester: value })} type="number" min="1" max="8" required /></FormField>
                  <FormField label="Division"><TextInput value={assignmentForm.division} onChange={value => setAssignmentForm({ ...assignmentForm, division: value })} placeholder="Optional" /></FormField>
                  <FormField label="Batch"><TextInput value={assignmentForm.batch} onChange={value => setAssignmentForm({ ...assignmentForm, batch: value })} placeholder="Optional" /></FormField>
                  <FormField label="Room"><TextInput value={assignmentForm.room} onChange={value => setAssignmentForm({ ...assignmentForm, room: value })} placeholder="Optional" /></FormField>
                  <label className="flex items-center gap-2 self-end pb-2 text-xs text-on-surface-variant"><input type="checkbox" checked={assignmentForm.allowOutsideDepartment} onChange={event => setAssignmentForm({ ...assignmentForm, allowOutsideDepartment: event.target.checked })} />Allow faculty outside department</label>
                  <button disabled={saving} className="btn-primary text-xs disabled:opacity-60">{editing ? 'Save assignment' : 'Create assignment'}</button>
                  {editing && <button type="button" onClick={() => { setEditing(''); setAssignmentForm({ ...assignmentForm, faculty: '', department: '', branch: '', subject: '' }); }} className="btn-ghost text-xs">Cancel edit</button>}
                </form>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead><tr className="border-b text-outline"><th className="py-2">Faculty</th><th>Subject</th><th>Branch</th><th>Semester / year</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody className="divide-y divide-surface-container-high">
                      {assignments.map(item => <tr key={item._id}><td className="py-3">{item.faculty?.profile?.fullName || item.faculty?.email || '—'}</td><td>{item.subject?.name || '—'} ({item.subject?.code || '—'})</td><td>{item.branch?.name || '—'}</td><td>{item.semester} · {item.academicYear}</td><td>{item.isActive ? 'Active' : 'Inactive'}</td><td><button type="button" onClick={() => startAssignmentEdit(item)} className="mr-3 font-bold text-primary underline">Edit</button><button type="button" onClick={() => toggleAssignment(item)} className="font-bold text-primary underline">{item.isActive ? 'Deactivate' : 'Reactivate'}</button></td></tr>)}
                    </tbody>
                  </table>
                  {!assignments.length && <p className="mt-4 text-sm text-on-surface-variant">No teaching assignments yet.</p>}
                </div>
              </section>
            )}

            {section === 'enrollments' && (
              <section className="card-white space-y-5 p-5 shadow-card">
                <form onSubmit={saveEnrollment} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <h2 className="font-bold text-primary sm:col-span-2 xl:col-span-4">{editing ? 'Edit student enrollment' : 'Enroll a student'}</h2>
                  <FormField label="Student"><SelectInput value={enrollmentForm.student} onChange={value => setEnrollmentForm({ ...enrollmentForm, student: value })} required disabled={Boolean(editing)}><option value="">Select student</option>{students.map(item => <option key={item._id} value={item._id}>{item.profile?.fullName || item.email} · {item.email}</option>)}</SelectInput></FormField>
                  <FormField label="Department"><SelectInput value={enrollmentForm.department} onChange={value => setEnrollmentForm({ ...enrollmentForm, department: value, branch: '' })} required><option value="">Select department</option>{departments.map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</SelectInput></FormField>
                  <FormField label="Branch"><SelectInput value={enrollmentForm.branch} onChange={value => setEnrollmentForm({ ...enrollmentForm, branch: value })} required><option value="">Select branch</option>{branches.filter(item => optionId(item.department) === enrollmentForm.department).map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</SelectInput></FormField>
                  <FormField label="Semester"><TextInput value={enrollmentForm.semester} onChange={value => setEnrollmentForm({ ...enrollmentForm, semester: value })} type="number" min="1" max="8" required /></FormField>
                  <FormField label="Academic year"><TextInput value={enrollmentForm.academicYear} onChange={value => setEnrollmentForm({ ...enrollmentForm, academicYear: value })} required /></FormField>
                  <FormField label="Division"><TextInput value={enrollmentForm.division} onChange={value => setEnrollmentForm({ ...enrollmentForm, division: value })} /></FormField>
                  <FormField label="Batch"><TextInput value={enrollmentForm.batch} onChange={value => setEnrollmentForm({ ...enrollmentForm, batch: value })} /></FormField>
                  <button disabled={saving} className="btn-primary self-end text-xs disabled:opacity-60">{editing ? 'Save enrollment' : 'Create enrollment'}</button>
                </form>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead><tr className="border-b text-outline"><th className="py-2">Student</th><th>Department / branch</th><th>Semester</th><th>Academic year</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody className="divide-y divide-surface-container-high">
                      {enrollments.map(item => <tr key={item._id}><td className="py-3">{item.student?.profile?.fullName || item.student?.email || '—'}<span className="block text-on-surface-variant">{item.student?.profile?.rollNumber || ''}</span></td><td>{item.department?.name || '—'} / {item.branch?.name || '—'}</td><td>{item.semester} · {item.division || '—'} / {item.batch || '—'}</td><td>{item.academicYear}</td><td>{item.status}</td><td><button type="button" onClick={() => startEnrollmentEdit(item)} className="mr-3 font-bold text-primary underline">Edit</button><button type="button" onClick={() => toggleEnrollment(item)} className="font-bold text-primary underline">{item.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}</button></td></tr>)}
                    </tbody>
                  </table>
                  {!enrollments.length && <p className="mt-4 text-sm text-on-surface-variant">No student enrollments yet.</p>}
                </div>
              </section>
            )}

            {section === 'reports' && (
              <section className="card-white space-y-5 p-5 shadow-card">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <form onSubmit={loadDefaulters} className="flex flex-wrap items-end gap-3">
                    <FormField label="Attendance threshold (%)"><TextInput value={threshold} onChange={setThreshold} type="number" min="1" max="100" required /></FormField>
                    <button className="btn-secondary text-xs">Apply threshold</button>
                  </form>
                  <div className="flex gap-2">
                    <button type="button" onClick={exportDefaulters} disabled={!defaulters.length} className="btn-secondary inline-flex items-center gap-2 text-xs disabled:opacity-50"><Download className="h-4 w-4" />Export CSV</button>
                    <button type="button" onClick={dispatchWarnings} disabled={saving || !defaulters.length} className="btn-primary text-xs disabled:opacity-50">Send warning emails</button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-xs">
                    <thead><tr className="border-b text-outline"><th className="py-2">Student</th><th>Attendance</th><th>Present / absent</th><th>Sessions</th><th>Severity</th></tr></thead>
                    <tbody className="divide-y divide-surface-container-high">
                      {defaulters.map(item => <tr key={item.student?._id}><td className="py-3">{item.student?.name}<span className="block text-on-surface-variant">{item.student?.email} · {item.student?.rollNumber}</span></td><td>{item.stats?.percentage}%</td><td>{item.stats?.presentCount} / {item.stats?.absentCount}</td><td>{item.stats?.totalSessions}</td><td>{item.severity}</td></tr>)}
                    </tbody>
                  </table>
                  {!defaulters.length && <p className="mt-4 rounded-xl bg-surface-container-low p-5 text-sm text-on-surface-variant">No students are below the selected attendance threshold.</p>}
                </div>
              </section>
            )}

            {section === 'security' && (
              <div className="space-y-5">
                <section className="card-white space-y-4 p-5 shadow-card">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" /><h2 className="font-bold text-primary">Trusted student devices</h2></div>
                    <span className="text-xs text-on-surface-variant">Fingerprints are never shown in full.</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] text-left text-xs">
                      <thead><tr className="border-b text-outline"><th className="py-2">Student</th><th>Device</th><th>Fingerprint suffix</th><th>Last used</th><th>Status</th><th>Action</th></tr></thead>
                      <tbody className="divide-y divide-surface-container-high">
                        {devices.map(device => <tr key={device.deviceId}><td className="py-3">{device.userName}<span className="block text-on-surface-variant">{device.email}</span></td><td>{device.deviceName}</td><td>···{device.fingerprintSuffix || '—'}</td><td>{device.lastUsedAt ? new Date(device.lastUsedAt).toLocaleString() : '—'}</td><td>{device.isApproved ? 'Approved' : 'Revoked'}</td><td><button type="button" onClick={() => toggleDevice(device)} disabled={saving} className="font-bold text-primary underline">{device.isApproved ? 'Revoke' : 'Approve'}</button></td></tr>)}
                      </tbody>
                    </table>
                    {!devices.length && <p className="mt-4 text-sm text-on-surface-variant">No trusted devices are registered.</p>}
                  </div>
                </section>
                <section className="card-white space-y-4 p-5 shadow-card">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-bold text-primary">Audit ledger</h2>
                    <input value={actionFilter} onChange={event => setActionFilter(event.target.value)} placeholder="Filter exact action name" className="rounded-xl border border-surface-container-high bg-surface-container-low px-3 py-2 text-xs" />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[700px] text-left text-xs">
                      <thead><tr className="border-b text-outline"><th className="py-2">Time</th><th>Action</th><th>Actor</th><th>Target</th><th>Reason / details</th></tr></thead>
                      <tbody className="divide-y divide-surface-container-high">
                        {auditLogs.map(log => <tr key={log._id}><td className="py-3">{new Date(log.createdAt).toLocaleString()}</td><td>{log.action}</td><td>{log.performedBy?.profile?.fullName || log.performedBy?.email || 'System'}</td><td>{log.targetUser?.profile?.fullName || log.targetUser?.email || log.entityType || '—'}</td><td className="max-w-sm truncate">{log.reason || log.details?.message || JSON.stringify(log.details || log.metadata || {})}</td></tr>)}
                      </tbody>
                    </table>
                    {!auditLogs.length && <p className="mt-4 text-sm text-on-surface-variant">No audit records match this filter.</p>}
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </div>
    </ChassisLayout>
  );
}

export default AdminManagement;
