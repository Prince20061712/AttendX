import React, { useState, useEffect } from 'react';
import { apiFetch } from '../../services/api';

const AdminSubjects = () => {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('');

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    branch: '',
    year: '1',
    semester: '1',
    credits: '3',
    description: ''
  });
  const [formLoading, setFormLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    // We would fetch subjects here
    // For now using placeholder data matching the backend model if it exists
    // The backend might not have this endpoint yet, but let's wire it up
    fetchSubjects();
  }, []);

  const fetchSubjects = async () => {
    setLoading(true);
    try {
      // Assuming a backend endpoint exists or will exist
      const response = await apiFetch('/api/admin/subjects');
      if (response.data && Array.isArray(response.data)) {
        setSubjects(response.data);
      } else {
        setSubjects([]);
      }
    } catch (err) {
      console.warn('Failed to fetch subjects', err);
      setSubjects([]);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handlePillClick = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.code || !formData.branch) {
      setError('Please fill in all required fields');
      return;
    }
    
    setFormLoading(true);
    setError('');
    
    try {
      await apiFetch('/api/admin/subjects', {
        method: 'POST',
        body: {
          ...formData,
          year: parseInt(formData.year, 10),
          semester: parseInt(formData.semester, 10),
          credits: parseInt(formData.credits, 10)
        }
      });
      setSuccess('Subject added successfully');
      setFormData({ name: '', code: '', branch: '', year: '1', semester: '1', credits: '3', description: '' });
      fetchSubjects();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      // Note: If backend doesn't exist, this will throw
      console.error(err);
      setError(err.message || 'Failed to add subject');
    } finally {
      setFormLoading(false);
    }
  };

  const filteredSubjects = subjects.filter(s => {
    const matchSearch = s.name.toLowerCase().includes(search.toLowerCase()) || s.code.toLowerCase().includes(search.toLowerCase());
    const matchBranch = branchFilter ? s.branch === branchFilter : true;
    return matchSearch && matchBranch;
  });

  return (
    <div>
      {/* Toast Messages */}
      {success && (
        <div className="fixed top-5 right-5 z-50 toast-in">
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl" style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.97), rgba(5,150,105,0.97))', border: '1px solid rgba(52,211,153,0.4)' }}>
            <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
              <span className="material-icons-round text-white text-base">check</span>
            </div>
            <p className="text-white text-sm font-semibold">{success}</p>
            <button onClick={() => setSuccess('')} className="ml-3 text-white/70 hover:text-white"><span className="material-icons-round text-base">close</span></button>
          </div>
        </div>
      )}
      {error && (
        <div className="fixed top-5 right-5 z-50 toast-in">
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl bg-red-600 border border-red-400">
            <span className="material-icons-round text-white text-base">error</span>
            <p className="text-white text-sm font-semibold">{error}</p>
            <button onClick={() => setError('')} className="ml-3 text-white/70 hover:text-white"><span className="material-icons-round text-base">close</span></button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-7 fade-in">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
            <span>Admin</span><span className="material-icons-round text-[12px]">chevron_right</span><span className="text-slate-400">Subjects</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Subject Management</h1>
          <p className="text-slate-400 text-sm mt-1">Manage all subjects across branches and semesters</p>
        </div>
      </div>

      <div className="flex gap-6">
        {/* Left: Table (60%) */}
        <div className="flex-1 fade-in">
          {/* Filters */}
          <div className="flex items-center gap-3 mb-4">
            <div className="relative flex-1">
              <span className="material-icons-round absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-[18px]">search</span>
              <input 
                type="text" 
                className="input-field pl-9" 
                placeholder="Search subjects..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select className="input-field w-36" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
              <option value="">All Branches</option>
              <option value="CSE">CSE</option>
              <option value="IT">IT</option>
              <option value="ECE">ECE</option>
              <option value="ME">ME</option>
            </select>
          </div>

          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-800/60 border-b border-slate-700/50">
                  <th className="text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Code</th>
                  <th className="text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Subject Name</th>
                  <th className="text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Branch</th>
                  <th className="text-center px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Year</th>
                  <th className="text-center px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Sem</th>
                  <th className="text-center px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Credits</th>
                  <th className="text-center px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="text-center px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="8" className="px-4 py-8 text-center text-slate-500">Loading...</td></tr>
                ) : filteredSubjects.length === 0 ? (
                  <tr><td colSpan="8" className="px-4 py-8 text-center text-slate-500">No subjects found.</td></tr>
                ) : (
                  filteredSubjects.map(sub => (
                    <tr key={sub._id} className="table-row border-t border-slate-800/50 transition-colors">
                      <td className="px-4 py-3.5"><span className="font-mono text-xs font-bold text-violet-400 bg-violet-400/10 px-2 py-1 rounded-md">{sub.code}</span></td>
                      <td className="px-4 py-3.5 text-slate-200 font-medium">{sub.name}</td>
                      <td className="px-4 py-3.5"><span className="text-xs font-semibold text-blue-400 bg-blue-400/10 px-2 py-1 rounded-md">{sub.branch}</span></td>
                      <td className="px-4 py-3.5 text-center text-slate-400 text-xs">{sub.year}</td>
                      <td className="px-4 py-3.5 text-center text-slate-400 text-xs">{sub.semester}</td>
                      <td className="px-4 py-3.5 text-center text-slate-300 text-xs font-semibold">{sub.credits}</td>
                      <td className="px-4 py-3.5 text-center"><span className="badge-green">{sub.status || 'Active'}</span></td>
                      <td className="px-4 py-3.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button className="p-1.5 rounded-lg text-slate-500 hover:text-blue-400 hover:bg-blue-400/10 transition-colors"><span className="material-icons-round text-[16px]">edit</span></button>
                          <button className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-400/10 transition-colors"><span className="material-icons-round text-[16px]">delete</span></button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <div className="px-4 py-3 flex items-center justify-between border-t border-slate-800/50 bg-slate-900/40">
              <span className="text-xs text-slate-500">Showing {filteredSubjects.length} subjects</span>
            </div>
          </div>
        </div>

        {/* Right: Add Subject Panel (40%) */}
        <div className="w-80 flex-shrink-0 fade-in">
          <form onSubmit={handleSubmit} className="card p-5 sticky top-7">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-base font-bold text-slate-100">Add New Subject</h3>
                <p className="text-xs text-slate-500 mt-0.5">Fill in the details below</p>
              </div>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-violet-500/15">
                <span className="material-icons-round text-violet-400 text-[18px]">menu_book</span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">Subject Name <span className="text-red-400">*</span></label>
                <input required name="name" value={formData.name} onChange={handleInputChange} type="text" className="input-field" placeholder="e.g. Machine Learning" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">Subject Code <span className="text-red-400">*</span></label>
                <input required name="code" value={formData.code} onChange={handleInputChange} type="text" className="input-field" placeholder="e.g. CS301" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">Branch <span className="text-red-400">*</span></label>
                <select required name="branch" value={formData.branch} onChange={handleInputChange} className="input-field">
                  <option value="">Select Branch</option>
                  <option>CSE</option>
                  <option>IT</option>
                  <option>ECE</option>
                  <option>ME</option>
                  <option>CIVIL</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-2">Year <span className="text-red-400">*</span></label>
                <div className="flex gap-2">
                  {['1','2','3','4'].map(y => (
                    <button key={y} type="button" onClick={() => handlePillClick('year', y)} className={`pill-btn ${formData.year === y ? 'active' : ''}`}>{y}</button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-2">Semester <span className="text-red-400">*</span></label>
                <div className="flex flex-wrap gap-2">
                  {['1','2','3','4','5','6','7','8'].map(s => (
                    <button key={s} type="button" onClick={() => handlePillClick('semester', s)} className={`pill-btn ${formData.semester === s ? 'active' : ''}`}>{s}</button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">Credits</label>
                <input name="credits" value={formData.credits} onChange={handleInputChange} type="number" className="input-field" placeholder="e.g. 4" min="1" max="6" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">Description</label>
                <textarea name="description" value={formData.description} onChange={handleInputChange} className="input-field resize-none h-20" placeholder="Brief description of the subject..."></textarea>
              </div>
              <div className="flex gap-2 pt-1">
                <button type="submit" disabled={formLoading} className="btn-primary flex-1 py-2.5 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-70">
                  {formLoading ? <span className="material-icons-round text-[16px] animate-spin">refresh</span> : <span className="material-icons-round text-[16px]">save</span>}
                  Save Subject
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AdminSubjects;
