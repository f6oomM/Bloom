import { useEffect, useRef, useState } from 'react'

import StudentNavbar from './components/student/StudentNavbar'
import AuthPage from './pages/student/AuthPage'
import OpportunitiesPage from './pages/student/OpportunitiesPage'
import OpportunityDetailsPage from './pages/student/OpportunityDetailsPage'
import MyApplicationsPage from './pages/student/MyApplicationsPage'
import CalendarPage from './pages/student/CalendarPage'
import TeamsPage from './pages/student/TeamsPage'
import NotificationsPage from './pages/student/NotificationsPage'
import StudentProfile from './pages/student/StudentProfile'
import { apiRequest, isDemoToken, restoreAuthSession, endAuthSession, setAuthSession, accountRequest, assertActiveSession, imageSrc, uploadImage } from './services/api'

const API = import.meta.env.VITE_API_URL || '/api'
const titleCase = value => String(value || '').replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase())
const emptyForm = () => ({ title: '', category: 'internship', description: '', deadline: '', city: '', start_date: '', end_date: '', is_online: false, requires_application: true, max_team_size: '', image_url: '', skill_ids: [], interest_ids: [] })
const date = value => value ? value.slice(0, 10) : ''
async function request(path, token, method = 'GET', body) {
  const response = await fetch(API + path, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : data?.detail ? JSON.stringify(data.detail) : `Request failed (${response.status})`)
  return data
}
function OrganizationProfilePage({ session, approvalStatus }) {
  const [profile, setProfile] = useState(null)
  const [draft, setDraft] = useState(null)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const token = session.access_token
  const fieldClass = 'mt-2 w-full rounded-lg border border-gray-200 p-3 disabled:bg-gray-50 disabled:text-gray-600'
  const primary = 'rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50'
  const secondary = 'rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50'
  const toDraft = p => ({ name: p.name || '', industry: p.industry || '', contact_email: p.contact_email || p.email || '', description: p.description || '', website: p.website || '', city: p.city || '', logo_url: p.logo_url || '' })

  useEffect(() => {
    let active = true
    setBusy(true)
    request('/organizations/me/profile', token)
      .then(p => { if (active) { setProfile(p); setDraft(toDraft(p)); setError('') } })
      .catch(e => { if (active) setError(e.message) })
      .finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [token, approvalStatus])

  const approved = approvalStatus === 'approved' && profile?.approval_status === 'approved'
  const canEdit = approved && editing && !busy
  const change = (key, value) => setDraft(d => ({ ...d, [key]: value }))

  async function save(e) {
    e.preventDefault()
    if (!canEdit) return
    setError(''); setSuccess('')
    if (draft.name.trim().length < 2) { setError('Organization name must contain at least 2 characters.'); return }
    setBusy(true)
    try {
      const body = { name: draft.name.trim(), industry: draft.industry.trim() || null, contact_email: draft.contact_email.trim(), description: draft.description.trim() || null, website: draft.website.trim() || null, city: draft.city.trim() || null, logo_url: draft.logo_url || null }
      const updated = await request('/organizations/me/profile', token, 'PUT', body)
      setProfile(updated); setDraft(toDraft(updated)); setEditing(false); setSuccess('Organization profile updated successfully.')
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  async function pickLogo(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !canEdit) return
    setBusy(true); setError(''); setSuccess('')
    try { change('logo_url', await uploadImage(file, token)) }
    catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <section className="max-w-2xl rounded-xl bg-white p-6 shadow-sm">
      <h2 className="mb-5 text-xl font-bold">Organization Profile</h2>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {success && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{success}</p>}
      {!profile && busy && <p className="text-gray-500">Loading profile...</p>}
      {!profile && !busy && <button className={secondary} onClick={async () => {
        setBusy(true); setError('')
        try { const p = await request('/organizations/me/profile', token); setProfile(p); setDraft(toDraft(p)) }
        catch (e) { setError(e.message) } finally { setBusy(false) }
      }}>Retry loading profile</button>}
      {profile && draft && (
        <form onSubmit={save} className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              {draft.logo_url ? <img src={imageSrc(draft.logo_url)} alt="Organization logo" className="h-20 w-20 rounded-xl border border-gray-100 object-contain" /> : <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-emerald-100 text-2xl font-bold text-emerald-800">{profile.name?.charAt(0)?.toUpperCase() || 'O'}</div>}
              <div><p className="font-semibold text-gray-800">{profile.name}</p><p className="text-sm text-gray-500">Approval status: {titleCase(profile.approval_status)}</p></div>
            </div>
            {approved && !editing && <button type="button" className={primary} disabled={busy} onClick={() => { setEditing(true); setError(''); setSuccess('') }}>Edit Profile</button>}
          </div>
          {!approved && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Your organization must be approved before you can edit its profile.</p>}
          {editing && approved && <div>
            <label className="block font-medium" htmlFor="org-logo">Organization Logo</label>
            <div className="mt-2 flex flex-wrap items-center gap-3"><input id="org-logo" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={pickLogo} className="text-sm" />
            {draft.logo_url && <button type="button" disabled={busy} onClick={() => change('logo_url', '')} className="text-sm underline">Remove</button>}</div>
            <p className="mt-1 text-xs text-gray-500">JPG, PNG or WEBP, up to 2 MB.</p>
          </div>}
          <label className="block font-medium">Organization Name<input className={fieldClass} value={draft.name} onChange={e => change('name', e.target.value)} required minLength={2} maxLength={150} disabled={!canEdit} /></label>
          <label className="block font-medium">Account Email<input className={fieldClass} type="email" value={profile.email || session.email || ''} readOnly disabled /><span className="mt-1 block text-xs font-normal text-gray-500">The account email is used to sign in and cannot be changed here.</span></label>
          <label className="block font-medium">Industry<input className={fieldClass} value={draft.industry} maxLength={100} onChange={e => change('industry', e.target.value)} disabled={!canEdit} /></label>
          <label className="block font-medium">Contact Email<input className={fieldClass} type="email" required value={draft.contact_email} maxLength={255} onChange={e => change('contact_email', e.target.value)} disabled={!canEdit} /><span className="mt-1 block text-xs font-normal text-gray-500">Changing this address does not change your login email.</span></label>
          <label className="block font-medium">City<input className={fieldClass} value={draft.city} maxLength={100} onChange={e => change('city', e.target.value)} disabled={!canEdit} /></label>
          <label className="block font-medium">Website<input className={fieldClass} type="url" placeholder="https://example.com" value={draft.website} maxLength={255} onChange={e => change('website', e.target.value)} disabled={!canEdit} /></label>
          <label className="block font-medium">Description<textarea className={fieldClass} rows={4} value={draft.description} onChange={e => change('description', e.target.value)} disabled={!canEdit} /></label>
          {editing && approved && <div className="flex flex-wrap gap-3">
            <button type="submit" className={primary} disabled={busy}>{busy ? 'Saving...' : 'Save Changes'}</button>
            <button type="button" className={secondary} disabled={busy} onClick={() => { setDraft(toDraft(profile)); setEditing(false); setError(''); setSuccess('') }}>Cancel</button>
          </div>}
        </form>
      )}
    </section>
  )
}

function App() {
  const [session, setSession] = useState(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const role = titleCase(session?.role)
  const [page, setPage] = useState('Dashboard')
  const [organizations, setOrganizations] = useState([])
  const [opportunities, setOpportunities] = useState([])
  const [users, setUsers] = useState([])
  const [userRoleFilter, setUserRoleFilter] = useState('All')
  const [applications, setApplications] = useState([])
  const [notifications, setNotifications] = useState([])
  const staffUnreadCount = notifications.filter(n => !n.is_read).length
  const [selected, setSelected] = useState(null)
  useEffect(() => {
    if (!selected) return
    const panel = document.getElementById('admin-review-details')
    if (panel) { panel.scrollIntoView({ block: 'start', behavior: 'smooth' }); panel.focus({ preventScroll: true }) }
  }, [selected])
  const [editing, setEditing] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [orgApproval, setOrgApproval] = useState(null)
  const [refreshWarning, setRefreshWarning] = useState('')
  const refreshVersion = useRef(0)
  const canPublish = role === 'Organization' && orgApproval === 'approved'
  useEffect(() => { document.documentElement.lang = 'en' }, [])
  const [form, setForm] = useState(emptyForm)
  const [formErrors, setFormErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [options, setOptions] = useState(null)
  const [optionsError, setOptionsError] = useState('')
  useEffect(() => {
    if (!session || role !== 'Organization' || page !== 'Add Opportunity' || !canPublish) return
    let active = true
    setOptions(null); setOptionsError('')
    request('/organizations/opportunity-options', session.access_token)
      .then(data => { if (active) setOptions(data) })
      .catch(e => { if (active) setOptionsError(e.message) })
    return () => { active = false }
  }, [session, role, page, canPublish])

  const [portalMode, setPortalMode] = useState('student') // 'student' | 'staff' | 'auth'
  const [studentUser, setStudentUser] = useState(null)
  const [studentTab, setStudentTab] = useState('opportunities')
  const [selectedStudentOpp, setSelectedStudentOpp] = useState(null)
  const [studentDisplayName, setStudentDisplayName] = useState('Guest')
  const [restoringSession, setRestoringSession] = useState(true)
  const [sessionError, setSessionError] = useState('')
  useEffect(() => {
    let active = true
    restoreAuthSession().then(saved => {
      if (!active || !saved) return
      if (saved.role === 'student') {
        setStudentUser(saved)
        setStudentDisplayName(saved.email || 'Student')
        setPortalMode('student')
      } else {
        setSession(saved)
        setPortalMode('staff')
        setPage('Dashboard')
      }
    }).catch(() => {
      if (active) {
        setSessionError('Your session could not be verified. Please log in again.')
        setPortalMode('auth')
      }
    }).finally(() => { if (active) setRestoringSession(false) })
    return () => { active = false }
  }, [])
  useEffect(() => {
    if (!studentUser) return
    let active = true
    accountRequest(studentUser, '/students/me/profile').then(profile => {
      if (active && profile.user_id === studentUser.user_id && profile.full_name) setStudentDisplayName(profile.full_name)
    }).catch(() => {})
    return () => { active = false }
  }, [studentUser])
  const [unreadNotifs, setUnreadNotifs] = useState(0)
  const [authPromptAction, setAuthPromptAction] = useState('')

  const isStudentGuest = !studentUser

  const requireStudentAuth = (actionLabel = 'continue') => {
    if (studentUser) return true
    setAuthPromptAction(actionLabel)
    return false
  }

  const adminPages = ['Dashboard', 'Organizations', 'Opportunities', 'Users', 'Notifications']
  const orgPages = ['Dashboard', 'Profile', 'Add Opportunity', 'My Opportunities', 'Applications', 'Notifications']
  const pendingOrgs = organizations
  const pendingOpps = opportunities.filter(x => x.status === 'Pending')
  const myOpps = opportunities
  const button = 'rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50'
  const pink = button + ' bg-emerald-700 hover:bg-emerald-800'
  const green = button + ' bg-green-600 hover:bg-green-700'
  const red = button + ' bg-red-600 hover:bg-red-700'
  const api = (path, method, body) => request(path, session.access_token, method, body)
  const notificationPath = role === 'Admin' ? '/admin/notifications' : '/organizations/me/notifications'
  async function refresh(isCurrent = () => true) {
    const version = ++refreshVersion.current
    const mapOpp = o => ({ ...o, category: titleCase(o.type), deadline: date(o.application_deadline), organization: o.organization_name || o.organization_id, status: titleCase(o.status) })
    const valid = () => {
      if (!isCurrent() || version !== refreshVersion.current) return false
      try { assertActiveSession(session); return true } catch { return false }
    }
    if (role === 'Admin') {
      const [orgs, opps, accounts, items] = await Promise.all([api('/admin/organizations/pending'), api('/admin/opportunities/pending'), api('/admin/users'), api(notificationPath)])
      if (!valid()) return
      setOrganizations(orgs.map(o => ({ ...o, id: o.user_id, status: titleCase(o.approval_status) })))
      setOpportunities(opps.map(mapOpp))
      setUsers(accounts.map(u => ({ ...u, role: titleCase(u.role), status: u.is_active ? 'Active' : 'Suspended' })))
      setNotifications(items)
    } else {
      const [opps, profile, items] = await Promise.all([api('/organizations/me/opportunities'), api('/organizations/me/profile'), api(notificationPath)])
      const groups = await Promise.all(opps.map(async o => (await api(`/organizations/me/opportunities/${o.id}/applications`)).map(a => ({ ...a, id: a.application_id, student: a.student_name, opportunity: o.title, status: titleCase(a.status) }))))
      if (!valid()) return
      setOrgApproval(profile.approval_status)
      setOpportunities(opps.map(mapOpp))
      setApplications(groups.flat())
      setNotifications(items)
    }
    setRefreshWarning('')
    setLoaded(true)
  }
  useEffect(() => {
    if (!session) return
    let active = true
    setBusy(true)
    refresh(() => active).catch(e => { if (active) setMessage(e.message) }).finally(() => { if (active) setBusy(false) })
    return () => { active = false; refreshVersion.current++ }
  }, [session])
  // Refresh lists and approval status, without unmounting an open form.
  useEffect(() => {
    if (!session || !loaded || busy) return
    let active = true
    let running = false
    const poll = async () => {
      if (!active || running || document.hidden) return
      running = true
      try { await refresh(() => active) }
      catch { if (active) setRefreshWarning('Unable to refresh data. Showing the last successful results.') }
      finally { running = false }
    }
    const timer = window.setInterval(poll, 15000)
    window.addEventListener('focus', poll)
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', poll) }
  }, [session, role, loaded, busy, notificationPath])
  // Close an approval panel if another reviewer has already handled it.
  useEffect(() => {
    if (role !== 'Admin' || !['Organizations', 'Opportunities'].includes(page)) return
    const rows = page === 'Organizations' ? organizations : opportunities
    setSelected(previous => {
      if (!previous) return null
      const latest = rows.find(row => row.id === previous.id)
      return !latest ? null : JSON.stringify(latest) === JSON.stringify(previous) ? previous : latest
    })
  }, [role, page, organizations, opportunities])
  // Load the student badge before the Notifications page is ever opened.
  // That page manages its own updates while mounted; resume polling elsewhere.
  useEffect(() => {
    if (!studentUser || portalMode !== 'student') {
      setUnreadNotifs(0)
      return
    }
    if (studentTab === 'notifications' || isDemoToken()) return
    let active = true
    const loadUnread = async () => {
      try {
        const items = await apiRequest('/students/notifications')
        if (active) setUnreadNotifs(items.filter(n => !n.is_read).length)
      } catch { /* Keep the last successful count during network errors. */ }
    }
    loadUnread()
    const timer = window.setInterval(loadUnread, 15000)
    return () => { active = false; window.clearInterval(timer) }
  }, [studentUser, studentTab, portalMode])
  async function markStaffNotificationRead(id) {
    refreshVersion.current++
    setBusy(true); setMessage('')
    try {
      await api(`${notificationPath}/${id}/read`, 'PATCH')
      setNotifications(items => items.map(n => n.notification_id === id ? { ...n, is_read: true } : n))
    } catch (e) { setMessage(e.message) } finally { setBusy(false) }
  }
  async function login(e) {
    e.preventDefault(); setBusy(true); setMessage('')
    try {
      const result = await request('/auth/login', null, 'POST', { email, password })
      if (!['admin', 'organization'].includes(result.role) || !result.access_token) throw new Error('An administrator or organization account is required.')
      setAuthSession(result); setSession(result); setPassword(''); setPage('Dashboard')
    } catch (e) { setMessage(e.message) } finally { setBusy(false) }
  }
  async function logout() {
    refreshVersion.current++
    setOrgApproval(null); setRefreshWarning('')
    setBusy(true)
    await endAuthSession()
    setSession(null); setOrganizations([]); setOpportunities([]); setUsers([]); setApplications([]); setNotifications([]); setSelected(null); setEditing(null); setForm(emptyForm()); setMessage(''); setLoaded(false); setBusy(false)
  }
  function navigate(next) { if (next === 'Add Opportunity' && !canPublish) return; setPage(next); setSelected(null); setMessage(''); setFormErrors({}); setFormError(''); if (next === 'Add Opportunity') { setEditing(null); setForm(emptyForm()) } }
  async function mutate(path, method, body, success, after, onError) {
    refreshVersion.current++
    setBusy(true); setMessage('')
    try { await api(path, method, body); after?.(); setMessage(success); try { await refresh() } catch (e) { setMessage(success + ' Refresh failed: ' + e.message) } }
    catch (e) { setMessage(e.message); onError?.(e.message) } finally { setBusy(false) }
  }
  function review(kind, id, status) {
    const reason = status === 'Rejected' ? window.prompt('Enter rejection reason (required, max 255 characters):') : null
    if (status === 'Rejected' && (!reason?.trim() || reason.length > 255)) return
    mutate(`/admin/${kind}/${id}/review`, 'PATCH', { decision: status.toLowerCase(), rejection_reason: reason }, 'Review completed.', () => setSelected(null))
  }
  const updateOrg = (id, status) => review('organizations', id, status)
  const updateOpp = (id, status) => review('opportunities', id, status)
  function saveOpportunity(e) {
    e.preventDefault()
    if (!canPublish) { setFormError('Your organization must be approved before publishing opportunities.'); return }
    setMessage(''); setFormError('')
    const errors = {}
    if (!options) { setFormError('Skills and interests could not be loaded. Reopen this form and try again.'); return }
    if (!form.title.trim()) errors.title = 'Opportunity title is required.'
    else if (form.title.trim().length > 200) errors.title = 'Title must not exceed 200 characters.'
    if (!form.description.trim()) errors.description = 'Description is required.'
    if (!form.is_online && !form.city.trim()) errors.city = 'City is required for an in-person opportunity.'
    if (!form.start_date) errors.start_date = 'Start date is required.'
    if (!form.end_date) errors.end_date = 'End date is required.'
    else if (form.start_date && form.end_date < form.start_date) errors.end_date = 'End date cannot be before the start date.'
    if (!form.deadline) errors.deadline = 'Application deadline is required.'
    else if (form.start_date && form.deadline > form.start_date) errors.deadline = 'Application deadline must be on or before the start date.'
    if (form.max_team_size && (!Number.isInteger(Number(form.max_team_size)) || Number(form.max_team_size) < 1 || Number(form.max_team_size) > 100)) errors.max_team_size = 'Team size must be a whole number from 1 to 100.'
    setFormErrors(errors)
    if (Object.keys(errors).length) { setFormError('Please correct the highlighted fields before submitting.'); return }
    const body = { title: form.title.trim(), description: form.description.trim(), type: form.category, application_deadline: form.deadline + (form.deadline === form.start_date ? 'T00:00:00' : 'T23:59:59'), city: form.city.trim() || null, image_url: form.image_url || null, start_date: form.start_date + 'T00:00:00', end_date: form.end_date + 'T23:59:59', is_online: form.is_online || false, requires_application: form.requires_application ?? true, max_team_size: form.max_team_size ? Number(form.max_team_size) : null, skill_ids: form.skill_ids, interest_ids: form.interest_ids }
    mutate(editing === null ? '/organizations/opportunities' : `/organizations/me/opportunities/${editing}`, editing === null ? 'POST' : 'PUT', body, 'Opportunity submitted for admin review.', () => { setEditing(null); setForm(emptyForm()); setFormErrors({}); setFormError(''); setPage('My Opportunities') }, setFormError)
  }
  function opportunityFieldError(key) {
    return formErrors[key] && <p role="alert" className="-mt-3 mb-4 text-sm text-red-700">{formErrors[key]}</p>
  }
  function applicationsClosed(opp) {
    if (!opp.application_deadline) return false
    const value = opp.application_deadline
    const timestamp = Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? value : value + 'Z')
    return Number.isFinite(timestamp) && timestamp <= Date.now()
  }
  function closeOpportunity(id) {
    if (window.confirm('Close applications for this opportunity? Existing applications will be kept.')) {
      mutate(`/organizations/me/opportunities/${id}/close`, 'PATCH', null, 'Applications closed successfully.')
    }
  }
  function startEdit(item) {
    if (!canPublish) return
    setEditing(item.id)
    setForm({ ...emptyForm(), title: item.title, description: item.description, category: item.type, deadline: date(item.application_deadline), city: item.city || '', start_date: date(item.start_date), end_date: date(item.end_date), is_online: !!item.is_online, requires_application: item.requires_application ?? true, max_team_size: item.max_team_size ?? '', image_url: item.image_url || '', skill_ids: item.skill_ids || [], interest_ids: item.interest_ids || [] })
    setPage('Add Opportunity'); setMessage(''); setFormErrors({}); setFormError('')
  }
  function deleteOpportunity(id) { if (window.confirm('Delete this opportunity?')) mutate(`/organizations/me/opportunities/${id}`, 'DELETE', null, 'Opportunity deleted.') }
  async function viewUserProfile(id) {
    setBusy(true); setMessage(''); setSelected(null)
    try { setSelected(await api(`/admin/users/${id}/profile`)) }
    catch (e) { setMessage(e.message) }
    finally { setBusy(false) }
  }
  function updateUser(id, status) { mutate(`/admin/users/${id}/status`, 'PATCH', { is_active: status === 'Active' }, 'User account updated.') }
  async function viewApplicant(id) {
    setBusy(true); setMessage(''); setSelected(null)
    try {
      const profile = await api(`/organizations/me/applications/${id}/student-profile`)
      setSelected(profile)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) { setMessage(e.message) } finally { setBusy(false) }
  }
  function updateApplication(id, status) { mutate(`/organizations/me/applications/${id}/status`, 'PATCH', { status: status.toLowerCase().replaceAll(' ', '_') }, 'Application status updated.') }

  function Table({ headers, children }) {
    return (
      <div className="mt-5 overflow-x-auto rounded-xl bg-white shadow-sm">
        <table className="w-full min-w-[650px] text-left text-sm">
          <thead className="bg-emerald-50">
            <tr>
              {headers.map(h => <th key={h} className="p-4">{h}</th>)}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    )
  }

  function Status({ value }) {
    const colors = {
      Pending: 'bg-yellow-100 text-yellow-700',
      Approved: 'bg-green-100 text-green-700',
      Rejected: 'bg-red-100 text-red-700',
      Active: 'bg-green-100 text-green-700',
      Suspended: 'bg-red-100 text-red-700',
      Accepted: 'bg-green-100 text-green-700',
      'Under Review': 'bg-yellow-100 text-yellow-700'
    }

    return (
      <span className={`rounded-full px-3 py-1 text-xs ${colors[value] || 'bg-gray-100'}`}>
        {value}
      </span>
    )
  }

  function Stat({ label, value }) {
    return (
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <p className="text-sm text-gray-500">{label}</p>
        <p className="mt-3 text-3xl font-bold text-emerald-700">{value}</p>
      </div>
    )
  }

  if (restoringSession) return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600" role="status">Checking your session...</div>
  )

  if (portalMode === 'auth') {
    return (
      <AuthPage
        initialError={sessionError}
        onAuthSuccess={(authData) => {
          setSessionError('')
          if (authData.role === 'student') {
            setUnreadNotifs(0)
            setStudentUser(authData)
            setStudentDisplayName(
              authData.full_name || authData.email || 'Student'
            )
            setPortalMode('student')
            setStudentTab('opportunities')
          } else {
            setSession(authData)
            setPortalMode('staff')
            setPage('Dashboard')
          }
        }}
        onBrowseOpportunities={() => {
          setPortalMode('student')
          setStudentTab('opportunities')
        }}
      />
    )
  }

  if (portalMode === 'student') {
    const protectedTabs = ['applications', 'calendar', 'teams', 'notifications', 'profile']

    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <StudentNavbar
          activeTab={studentTab}
          isGuest={isStudentGuest}
          onNavigate={(tab) => {
            if (protectedTabs.includes(tab) && !requireStudentAuth(`view ${tab}`)) {
              return
            }
            setSelectedStudentOpp(null)
            setStudentTab(tab)
          }}
          onOpenAuth={() => setPortalMode('auth')}
          studentName={studentDisplayName}
          unreadCount={studentUser ? unreadNotifs : 0}
          onLogout={() => {
            void endAuthSession()
            setUnreadNotifs(0)
            setStudentUser(null)
            setStudentDisplayName('Guest')
            setSelectedStudentOpp(null)
            setStudentTab('opportunities')
          }}
        />

        {studentTab === 'opportunities' && !selectedStudentOpp && (
          <OpportunitiesPage
            isGuest={isStudentGuest}
            onRequireAuth={requireStudentAuth}
            onSelectOpportunity={(opp) => setSelectedStudentOpp(opp)}
          />
        )}

        {studentTab === 'opportunities' && selectedStudentOpp && (
          <OpportunityDetailsPage
            opportunity={selectedStudentOpp}
            isGuest={isStudentGuest}
            onRequireAuth={requireStudentAuth}
            onBack={() => setSelectedStudentOpp(null)}
            onFindTeam={(opp) => {
              if (!requireStudentAuth('find or create a team')) return
              setSelectedStudentOpp(opp)
              setStudentTab('teams')
            }}
          />
        )}

        {studentTab === 'applications' && studentUser && (
          <MyApplicationsPage
            onViewOpportunity={(opp) => {
              setSelectedStudentOpp(opp)
              setStudentTab('opportunities')
            }}
          />
        )}

        {studentTab === 'calendar' && studentUser && <CalendarPage />}

        {studentTab === 'teams' && studentUser && (
          <TeamsPage
            initialOpportunity={selectedStudentOpp}
            isGuest={isStudentGuest}
            onRequireAuth={requireStudentAuth}
          />
        )}

        {studentTab === 'notifications' && studentUser && (
          <NotificationsPage onUnreadChange={setUnreadNotifs} />
        )}

        {studentTab === 'profile' && studentUser && (
          <StudentProfile
            key={studentUser.access_token}
            studentUser={studentUser}
            onProfileUpdated={(name) => {
              const nextName = name || 'Student'
              setStudentDisplayName(nextName)

            }}
          />
        )}

        {authPromptAction && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg">
              <h2 className="text-lg font-bold text-slate-900">
                Student account required
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Log in or create a student account to {authPromptAction}. You can keep browsing public opportunities as a guest anytime.
              </p>
              <div className="mt-5 flex flex-wrap justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setAuthPromptAction('')}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Keep browsing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthPromptAction('')
                    setPortalMode('auth')
                  }}
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  Log in / Create account
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  if (!session) return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-5">
      <form onSubmit={login} className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-bold text-emerald-800">Bloom</h1>
        <p className="mt-2 mb-6 text-slate-500">Administrator & Organization Portal</p>
        {message && <p role="alert" className="mb-4 text-red-700">{message}</p>}
        <label className="block mb-2">Email</label><input type="email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full border rounded-lg p-3 mb-4" />
        <label className="block mb-2">Password</label><input type="password" required value={password} onChange={e => setPassword(e.target.value)} className="w-full border rounded-lg p-3 mb-5" />
        <button disabled={busy} className={pink + ' w-full'}>{busy ? 'Signing in...' : 'Sign in'}</button>
        <button type="button" onClick={() => setPortalMode('student')} className="mt-3 w-full rounded-lg border border-emerald-700 bg-white px-4 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-50 cursor-pointer" > Open Student Portal </button>
      </form>
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-100 md:flex">
      <aside className="bg-white border-r border-slate-200 p-6 shadow-sm md:min-h-screen md:w-64">
        <h1 className="text-3xl font-bold text-emerald-700">Bloom</h1>
        <p className="mt-1 text-sm text-gray-500">Student Opportunities Platform</p>

        <p className="mt-8 text-sm break-all text-slate-600">{session.email}</p>
        <button disabled={busy} onClick={logout} className="mt-3 text-sm text-emerald-800 underline">Sign out</button>

        <p className="mb-3 mt-8 text-xs font-semibold uppercase text-gray-400">
          {role} Panel
        </p>

        {(role === 'Admin' ? adminPages : orgPages).map(item => (
          <button
            key={item}
            disabled={busy || (item === 'Add Opportunity' && !canPublish)}
            title={item === 'Add Opportunity' && !canPublish ? 'Organization approval required' : undefined}
            onClick={() => navigate(item)}
            className={`mb-2 block w-full rounded-lg p-3 text-left text-sm ${
              page === item
                ? 'bg-emerald-100 font-semibold text-emerald-700'
                : 'text-gray-600 hover:bg-gray-100 disabled:opacity-50'
            }`}
          >
            <span className="flex items-center justify-between gap-2">
              {item}
              {item === 'Notifications' && staffUnreadCount > 0 && (
                <span aria-label={`${staffUnreadCount} unread notifications`} className="rounded-full bg-emerald-700 px-2 py-0.5 text-xs font-semibold text-white">{staffUnreadCount}</span>
              )}
            </span>
          </button>
        ))}
      </aside>

      <main className="min-w-0 flex-1 p-5 md:p-10">
        <div className="mb-7">
          <h1 className="text-3xl font-bold text-gray-800">{page}</h1>
          <p className="mt-2 text-gray-500">
            {role === 'Admin'
              ? 'Bloom Administrator Dashboard'
              : 'Bloom Organization Dashboard'}
          </p>
        </div>

        {busy && <p className="mb-4 text-slate-500">Loading...</p>}
        {refreshWarning && <p role="status" className="mb-4 text-sm text-amber-700">{refreshWarning}</p>}
        {loaded && role === 'Organization' && <div className="mb-5 rounded-lg bg-white p-4 text-sm shadow-sm">
          <span className="font-medium">Organization approval: </span><Status value={titleCase(orgApproval) || 'Unknown'} />
          {!canPublish && <p className="mt-2 text-amber-800">Your organization must be approved before you can add or edit opportunities.</p>}
        </div>}
        {!loaded && !busy && <button disabled={busy} className={pink} onClick={() => { setBusy(true); refresh().catch(e => setMessage(e.message)).finally(() => setBusy(false)) }}>Retry loading</button>}
        {message && (
          <div className="mb-5 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
            {message}
          </div>
        )}

        {loaded && role === 'Admin' && page === 'Dashboard' && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Stat label="Pending Organizations" value={pendingOrgs.length} />
            <Stat label="Pending Opportunities" value={pendingOpps.length} />
            <Stat label="Total Users" value={users.length} />
          </div>
        )}

        {loaded && role === 'Admin' && page === 'Organizations' && (
          <>
            <Stat label="Pending Registrations" value={pendingOrgs.length} />

            <Table headers={['Organization', 'City', 'Status', 'Action']}>
              {pendingOrgs.map(org => (
                <tr key={org.id} className="border-t border-gray-100">
                  <td className="p-4">{org.name}</td>
                  <td className="p-4">{org.city || "—"}</td>
                  <td className="p-4"><Status value={org.status} /></td>
                  <td className="p-4">
                    <button disabled={busy} className={pink} onClick={() => setSelected(org)}>
                      Review
                    </button>
                  </td>
                </tr>
              ))}
            </Table>

            {pendingOrgs.length === 0 && <p className="mt-4 text-gray-500">No pending registrations.</p>}

            {selected && (
              <div id="admin-review-details" tabIndex={-1} className="mt-6 rounded-xl bg-white p-6 shadow-sm">
                <h2 className="text-xl font-bold">Organization Details</h2>
                <p className="mt-4">Name: {selected.name}</p>
                <p className="mt-2">Account Email: {selected.email || '—'}</p>
                <p className="mt-2">Industry: {selected.industry || '—'}</p>
                <p className="mt-2">Contact Email: {selected.contact_email || '—'}</p>
                <p className="mt-2">Registered: {date(selected.created_at) || '—'}</p>
                {selected.logo_url && <img className="mt-3 h-20 w-20 rounded-lg object-contain" src={imageSrc(selected.logo_url)} alt="Organization logo" />}
                <p className="mt-2">Website: {selected.website || "—"}</p>
                <p className="mt-2">City: {selected.city || "—"}</p><p className="mt-2">Description: {selected.description}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button disabled={busy} className={green} onClick={() => updateOrg(selected.id, 'Approved')}>Approve</button>
                  <button disabled={busy} className={red} onClick={() => updateOrg(selected.id, 'Rejected')}>Reject</button>
                  <button disabled={busy} className="rounded-lg bg-gray-200 px-4 py-2" onClick={() => setSelected(null)}>Cancel</button>
                </div>
              </div>
            )}
          </>
        )}

        {loaded && role === 'Admin' && page === 'Opportunities' && (
          <>
            <Stat label="Pending Opportunities" value={pendingOpps.length} />

            <Table headers={['Opportunity', 'Organization', 'Status', 'Action']}>
              {pendingOpps.map(opp => (
                <tr key={opp.id} className="border-t border-gray-100">
                  <td className="p-4">{opp.title}</td>
                  <td className="p-4">{opp.organization}</td>
                  <td className="p-4"><Status value={opp.status} /></td>
                  <td className="p-4">
                    <button disabled={busy} className={pink} onClick={() => setSelected(opp)}>Review</button>
                  </td>
                </tr>
              ))}
            </Table>

            {pendingOpps.length === 0 && <p className="mt-4 text-gray-500">No pending opportunities.</p>}

            {selected && (
              <div id="admin-review-details" tabIndex={-1} className="mt-6 rounded-xl bg-white p-6 shadow-sm">
                <h2 className="text-xl font-bold">Opportunity Details</h2>
                <p className="mt-4">Title: {selected.title}</p>
                <p className="mt-2">Organization: {selected.organization}</p>
                <p className="mt-2">Category: {selected.category}</p>
                <p className="mt-2">Description: {selected.description}</p>
                <p className="mt-2">Location: {selected.is_online ? 'Online' : 'In-person'}</p>
                <p className="mt-2">City: {selected.city || '—'}</p>
                <p className="mt-2">Start date: {date(selected.start_date) || '—'}</p>
                <p className="mt-2">End date: {date(selected.end_date) || '—'}</p>
                <p className="mt-2">Deadline: {selected.deadline || '—'}</p>
                <p className="mt-2">Requires application: {selected.requires_application ? 'Yes' : 'No'}</p>
                <p className="mt-2">Max team size: {selected.max_team_size ?? '—'}</p>
                {selected.image_url && <img className="mt-3 max-h-48 rounded-lg object-contain" src={imageSrc(selected.image_url)} alt="Opportunity cover" />}
                <p className="mt-2">Required skills: {selected.required_skills?.join(', ') || 'None specified'}</p>
                <p className="mt-2">Interests: {selected.interests?.join(', ') || 'None specified'}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button disabled={busy} className={green} onClick={() => updateOpp(selected.id, 'Approved')}>Approve</button>
                  <button disabled={busy} className={red} onClick={() => updateOpp(selected.id, 'Rejected')}>Reject</button>
                  <button disabled={busy} className="rounded-lg bg-gray-200 px-4 py-2" onClick={() => setSelected(null)}>Cancel</button>
                </div>
              </div>
            )}
          </>
        )}

        {loaded && role === 'Admin' && page === 'Users' && (
          <>
          <label className="mb-4 flex flex-wrap items-center gap-3">Filter by role
            <select className="rounded-lg border border-gray-200 bg-white p-2" disabled={busy} value={userRoleFilter} onChange={e => { setUserRoleFilter(e.target.value); setSelected(null) }}>
              {['All', 'Student', 'Organization', 'Admin'].map(r => <option key={r}>{r}</option>)}
            </select>
          </label>
          <Table headers={['ID', 'Name', 'Email', 'Role', 'Status', 'Action']}>
            {users.filter(user => userRoleFilter === 'All' || user.role === userRoleFilter).map(user => (
              <tr key={user.id} className="border-t border-gray-100">
                <td className="p-4">{user.id}</td>
                <td className="p-4">{user.name || (user.role === 'Admin' ? 'Administrator' : '—')}</td>
                <td className="p-4">{user.email}</td>
                <td className="p-4">{user.role}</td>
                <td className="p-4"><Status value={user.status} /></td>
                <td className="p-4">
                  <div className="flex flex-wrap gap-2">
                  <button disabled={busy} className={pink} onClick={() => viewUserProfile(user.id)}>View profile</button>
                  <button
                    disabled={busy || (user.id === session.user_id && user.is_active)}
                    className={user.status === 'Active' ? red : green}
                    onClick={() => updateUser(user.id, user.status === 'Active' ? 'Suspended' : 'Active')}
                  >
                    {user.status === 'Active' ? 'Suspend' : 'Activate'}
                  </button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
          {selected && selected.role && (
            <div id="admin-review-details" tabIndex={-1} className="mt-6 rounded-xl bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold">User Profile (read only)</h2>
              <p className="mt-4">Name: {selected.profile?.name || '—'}</p>
              <p className="mt-2">Email: {selected.email}</p>
              <p className="mt-2">Role: {titleCase(selected.role)}</p>
              <p className="mt-2">Account status: {selected.is_active ? 'Active' : 'Suspended'}</p>
              {selected.profile && (selected.role === 'student' ? <>
                {selected.profile.photo_url && <img className="mt-3 h-20 w-20 rounded-lg object-cover" src={imageSrc(selected.profile.photo_url)} alt="Student photo" />}
                {[[ 'University', 'university'], ['Major','major'], ['Year level','year_level'], ['City','city'], ['Bio','bio'], ['GitHub','github_url'], ['LinkedIn','linkedin_url']].map(([label, key]) => <p key={key} className="mt-2 break-words">{label}: {selected.profile[key] ?? '—'}</p>)}
                <p className="mt-2">Looking for a team: {selected.profile.looking_for_team ? 'Yes' : 'No'}</p>
                <p className="mt-2">Skills: {selected.profile.skills?.join(', ') || '—'}</p>
                <p className="mt-2">Interests: {selected.profile.interests?.join(', ') || '—'}</p>
              </> : <>
                {selected.profile.logo_url && <img className="mt-3 h-20 w-20 rounded-lg object-contain" src={imageSrc(selected.profile.logo_url)} alt="Organization logo" />}
                {[[ 'Industry','industry'], ['Contact Email','contact_email'], ['City','city'], ['Website','website'], ['Description','description'], ['Approval status','approval_status'], ['Rejection reason','rejection_reason']].map(([label, key]) => <p key={key} className="mt-2 break-words">{label}: {selected.profile[key] ?? '—'}</p>)}
              </>)}
              <button className="mt-5 rounded-lg bg-gray-200 px-4 py-2" onClick={() => setSelected(null)}>Close</button>
            </div>
          )}
          </>
        )}

        {loaded && role === 'Organization' && page === 'Dashboard' && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Stat label="My Opportunities" value={myOpps.length} />
            <Stat label="Approved Opportunities" value={myOpps.filter(x => x.status === 'Approved').length} />
            <Stat label="Applications" value={applications.filter(a => myOpps.some(o => o.title === a.opportunity)).length} />
          </div>
        )}

        {loaded && role === 'Organization' && page === 'Profile' && (
          <OrganizationProfilePage key={session.access_token} session={session} approvalStatus={orgApproval} />
        )}

        {loaded && role === 'Organization' && page === 'Add Opportunity' && canPublish && (
          <form noValidate onSubmit={saveOpportunity} className="max-w-2xl rounded-xl bg-white p-6 shadow-sm">
            <h2 className="mb-6 text-xl font-bold">
              {editing !== null ? 'Edit Opportunity' : 'Create New Opportunity'}
            </h2>

            <label className="mb-2 block font-medium">Opportunity Title</label>
            <input
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
              className="mb-5 w-full rounded-lg border border-gray-200 p-3"
              placeholder="Enter opportunity title"
              maxLength={200}
              required
            />

            {opportunityFieldError('title')}
            <label className="mb-2 block font-medium">Category</label>
            <select
              value={form.category}
              onChange={e => setForm({ ...form, category: e.target.value })}
              className="mb-5 w-full rounded-lg border border-gray-200 p-3"
            >
              {['hackathon', 'internship', 'coop', 'volunteer', 'workshop', 'seminar'].map(type => <option key={type} value={type}>{titleCase(type)}</option>)}
            </select>

            <label className="mb-2 block font-medium">Description</label>
            <textarea
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              className="mb-5 w-full rounded-lg border border-gray-200 p-3"
              rows="4"
              placeholder="Describe the opportunity"
              required
            />

            {opportunityFieldError('description')}
            <div className="mb-5 space-y-4">
              {optionsError && <p role="alert" className="text-sm text-red-700">Unable to load skills and interests: {optionsError}. Reopen the form to retry.</p>}
              {!options && !optionsError && <p className="text-sm text-gray-500">Loading skills and interests...</p>}
              {options && [{ field: 'skill_ids', label: 'Required Skills', items: options.skills, hint: 'Select the skills needed for this opportunity. Leave empty if no specific skills are required.' }, { field: 'interest_ids', label: 'Interests', items: options.interests, hint: 'Select relevant interests to help students find this opportunity.' }].map(group => (
                <fieldset key={group.field} className="rounded-lg border border-gray-200 p-3">
                  <legend className="px-1 font-medium">{group.label}</legend>
                  <p className="mb-2 text-xs text-gray-500">{group.hint}</p>
                  <div className="grid max-h-44 gap-2 overflow-y-auto sm:grid-cols-2">
                    {group.items.map(item => (
                      <label key={item.id} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={form[group.field].includes(item.id)} onChange={e => { const checked = e.target.checked; setForm(f => ({ ...f, [group.field]: checked ? [...f[group.field], item.id] : f[group.field].filter(id => id !== item.id) })) }} />
                        {item.name}
                      </label>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-gray-500">{form[group.field].length} selected</p>
                </fieldset>
              ))}
            </div>
            <label className="mb-2 block font-medium">Application Deadline</label>
            <input
              type="date"
              lang="en-US"
        
              value={form.deadline}
              max={form.start_date || undefined}
              onChange={e => setForm({ ...form, deadline: e.target.value })}
              className="mb-5 w-full rounded-lg border border-gray-200 p-3"
              required
            />

            {opportunityFieldError('deadline')}
            <p className="-mt-2 mb-4 text-xs text-gray-500">If the deadline is the start date, applications close at the start of that day.</p>
            <label className="mb-2 block font-medium">Cover Picture (optional)</label>
            {form.image_url && (
              <img src={imageSrc(form.image_url)} alt="Cover preview" className="mb-3 h-40 w-full rounded-lg object-cover" />
            )}
            <div className="mb-5 flex items-center gap-3">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={busy}
                onChange={async e => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  try { setMessage(''); const url = await uploadImage(file, session.access_token); setForm(f => ({ ...f, image_url: url })) }
                  catch (err) { setFormError(err.message) }
                }}
                className="text-sm"
              />
              {form.image_url && <button type="button" className="text-sm underline" onClick={() => setForm({ ...form, image_url: '' })}>Remove</button>}
            </div>

            <label className="mb-2 block font-medium">City</label>
            <input
              value={form.city}
              onChange={e => setForm({ ...form, city: e.target.value })}
              className="mb-5 w-full rounded-lg border border-gray-200 p-3"
              placeholder="e.g., Dammam (leave empty if online)"
              maxLength={100}
            />

            {opportunityFieldError('city')}
            <div className="mb-5 grid grid-cols-2 gap-4">
              <div>
                <label className="mb-2 block font-medium">Start Date</label>
                <input
                  type="date"
                  lang="en-US"
                  value={form.start_date}
                  onChange={e => setForm({ ...form, start_date: e.target.value })}
                  className="w-full rounded-lg border border-gray-200 p-3"
                />
                {formErrors.start_date && <p role="alert" className="mt-1 text-sm text-red-700">{formErrors.start_date}</p>}
              </div>
              <div>
                <label className="mb-2 block font-medium">End Date</label>
                <input
                  type="date"
                  lang="en-US"
                  value={form.end_date}
                  min={form.start_date || undefined}
                  onChange={e => setForm({ ...form, end_date: e.target.value })}
                  className="w-full rounded-lg border border-gray-200 p-3"
                />
                {formErrors.end_date && <p role="alert" className="mt-1 text-sm text-red-700">{formErrors.end_date}</p>}
              </div>
            </div>

            <label className="mb-3 flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={form.is_online}
                onChange={e => setForm({ ...form, is_online: e.target.checked })}
              />
              This is an online opportunity
            </label>

            <label className="mb-5 flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={form.requires_application}
                onChange={e => setForm({ ...form, requires_application: e.target.checked })}
              />
              Students must apply
            </label>

            <label className="mb-2 block font-medium">Max Team Size (optional)</label>
            <input
              type="number"
              min="1"
              max="100"
              value={form.max_team_size}
              onChange={e => setForm({ ...form, max_team_size: e.target.value })}
              className="mb-6 w-full rounded-lg border border-gray-200 p-3"
              placeholder="Leave empty if not a team event"
            />

            {opportunityFieldError('max_team_size')}
            {formError && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{formError}</p>}
            <button disabled={busy || !options} type="submit" className={pink}>
              {editing !== null ? 'Save Changes' : 'Submit Opportunity'}
            </button>
          </form>
        )}

        {loaded && ['Organization', 'Admin'].includes(role) && page === 'Notifications' && (
          <div className="max-w-2xl space-y-3">
            {notifications.length === 0 && <p className="rounded-xl bg-white p-6 text-gray-500 shadow-sm">No notifications yet.</p>}
            {notifications.map(n => (
              <div key={n.notification_id} className={`rounded-xl bg-white p-4 shadow-sm ${!n.is_read ? 'border-l-4 border-emerald-700' : ''}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className={!n.is_read ? 'font-semibold' : ''}>{n.message}</p>
                    <p className="mt-1 text-xs text-gray-400">{date(n.created_at)} · {n.is_read ? 'Read' : 'Unread'}</p>
                  </div>
                  {!n.is_read && <button type="button" disabled={busy} onClick={() => markStaffNotificationRead(n.notification_id)} className="rounded-lg border border-emerald-700 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">Mark as read</button>}
                </div>
              </div>
            ))}
          </div>
        )}

        {loaded && role === 'Organization' && page === 'My Opportunities' && (
          <>
            <button
              disabled={busy || !canPublish}
              className={pink}
              onClick={() => {
                setEditing(null)
                setForm(emptyForm())
                navigate('Add Opportunity')
              }}
            >
              + Add Opportunity
            </button>

            <Table headers={['Title', 'Category', 'Deadline', 'Status', 'Actions']}>
              {myOpps.map(opp => (
                <tr key={opp.id} className="border-t border-gray-100">
                  <td className="p-4">{opp.title}</td>
                  <td className="p-4">{opp.category}</td>
                  <td className="p-4">{opp.deadline}</td>
                  <td className="p-4"><Status value={opp.status} />{opp.status === 'Approved' && opp.requires_application && applicationsClosed(opp) && <p className="mt-1 text-xs text-gray-500">Applications closed</p>}</td>
                  <td className="p-4">
                    <div className="flex gap-2">
                      <button disabled={busy || !canPublish} className={pink} onClick={() => startEdit(opp)}>Edit</button>
                      {opp.status === 'Approved' && opp.requires_application && !applicationsClosed(opp) && <button disabled={busy || !canPublish} className={pink} onClick={() => closeOpportunity(opp.id)}>Close applications</button>}
                      <button disabled={busy || !canPublish} className={red} onClick={() => deleteOpportunity(opp.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>

            {myOpps.length === 0 && <p className="mt-4 text-gray-500">No opportunities yet.</p>}
          </>
        )}

        {loaded && role === 'Organization' && page === 'Applications' && (
          <>
            {selected?.application_id && (
              <section className="rounded-xl bg-white p-6 shadow-sm" aria-label="Applicant profile">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    {selected.photo_url && <img src={imageSrc(selected.photo_url)} alt="Applicant" className="h-16 w-16 rounded-full object-cover" />}
                    <div><h2 className="text-xl font-bold">{selected.full_name}</h2><p className="text-sm text-gray-500">Application for {selected.opportunity_title}</p></div>
                  </div>
                  <button className="rounded-lg bg-gray-200 px-4 py-2 text-sm" onClick={() => setSelected(null)}>Close profile</button>
                </div>
                <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                  {[
                    ['University', selected.university], ['Major', selected.major],
                    ['Year level', selected.year_level], ['City', selected.city],
                    ['GitHub', selected.github_url], ['LinkedIn', selected.linkedin_url]
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0"><dt className="text-sm font-semibold text-gray-500">{label}</dt><dd className="break-words">{value ?? '—'}</dd></div>
                  ))}
                </dl>
                <div className="mt-5"><h3 className="font-semibold">About</h3><p className="mt-1 whitespace-pre-wrap break-words text-gray-700">{selected.bio || '—'}</p></div>
                {['skills', 'interests'].map(field => (
                  <div key={field} className="mt-5">
                    <h3 className="font-semibold">{titleCase(field)}</h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {selected[field]?.length ? selected[field].map(value => <span key={value} className="rounded-full bg-emerald-50 px-3 py-1 text-sm text-emerald-800">{value}</span>) : <span className="text-sm text-gray-500">Not specified</span>}
                    </div>
                  </div>
                ))}
                <div className="mt-5 rounded-lg bg-emerald-50 p-4"><h3 className="font-semibold">Application message</h3><p className="mt-1 whitespace-pre-wrap break-words">{selected.message || 'No message provided.'}</p></div>
              </section>
            )}
            <Table headers={['Student', 'Opportunity', 'Status', 'Action']}>
              {applications
                .filter(a => myOpps.some(o => o.title === a.opportunity))
                .map(app => (
                  <tr key={app.id} className="border-t border-gray-100">
                    <td className="p-4">{app.student}</td>
                    <td className="p-4">{app.opportunity}</td>
                    <td className="p-4"><Status value={app.status} /></td>
                    <td className="p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <button disabled={busy} className={pink} onClick={() => viewApplicant(app.id)}>View profile</button>
                        {app.status === 'Submitted' && <button disabled={busy} className="rounded-lg bg-yellow-100 px-4 py-2 text-sm font-medium text-yellow-800 disabled:opacity-50" onClick={() => updateApplication(app.id, 'Under Review')}>Under Review</button>}
                        {['Submitted', 'Under Review'].includes(app.status) ? (
                          <>
                            <button disabled={busy} className={green} onClick={() => updateApplication(app.id, 'Accepted')}>Accept</button>
                            <button disabled={busy} className={red} onClick={() => updateApplication(app.id, 'Rejected')}>Reject</button>
                          </>
                        ) : <span className="text-sm text-gray-500">{app.status === 'Withdrawn' ? 'Withdrawn' : 'Reviewed'}</span>}
                      </div>
                    </td>
                  </tr>
                ))}
            </Table>
          </>
        )}


      </main>
    </div>
  )
}

export default App