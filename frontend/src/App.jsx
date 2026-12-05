import React,{useEffect,useMemo,useState} from 'react';
import {Routes,Route,Navigate,NavLink,useNavigate,useLocation} from 'react-router-dom';
import {LayoutDashboard,Users,FolderKanban,ListTodo,ClipboardCheck,Activity,Plus,ArrowUpRight,LogOut,Layers3,Menu,X,BriefcaseBusiness,CalendarDays,RefreshCw,Trash2,Edit3,CheckCircle2,ShieldCheck,KeyRound} from 'lucide-react';
import {ResponsiveContainer,AreaChart,Area,CartesianGrid,XAxis,YAxis,Tooltip} from 'recharts';
import {api} from './api';

const dateFmt=d=>d?new Date(d).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}):'—';
const nice=s=>(s||'').replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
function App(){
 const [user,setUser]=useState(()=>{try{return JSON.parse(localStorage.getItem('cs_user'))}catch{return null}});
 const nav=useNavigate();
 const logout=()=>{localStorage.removeItem('cs_token');localStorage.removeItem('cs_user');setUser(null);nav('/login')};
 return <Routes><Route path="/login" element={user?<Navigate to="/" replace/>:<Login onLogin={setUser}/>}/>
 <Route path="/*" element={user?<Shell user={user} setUser={setUser} logout={logout}/>:<Navigate to="/login" replace/>}/></Routes>;
}
function Login({onLogin}){
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const submit=async e=>{e.preventDefault();setBusy(true);setError('');try{const d=await api('/auth/login',{method:'POST',body:JSON.stringify({email,password})});localStorage.setItem('cs_token',d.token);localStorage.setItem('cs_user',JSON.stringify(d.user));onLogin(d.user)}catch(x){setError(x.message)}finally{setBusy(false)}};
 return <div className="login-page"><section className="login-art"><div className="brand"><span className="brand-mark"><Layers3/></span><span>client<span className="brand-accent">sphere</span></span></div><div className="art-copy"><div className="eyebrow">WORK, CONNECTED.</div><h1>Bring every project<br/>into <em>focus.</em></h1><p>One secure workspace for client relationships, project delivery and team momentum.</p><div className="art-stats"><div><strong>One</strong><span>Connected workspace</span></div><div><strong>360°</strong><span>Project visibility</span></div></div></div><div className="art-bottom">CLIENT & PROJECT OPERATIONS PLATFORM</div></section><section className="login-panel"><form className="login-form" onSubmit={submit}><div className="eyebrow">WELCOME BACK</div><h2>Sign in to your workspace</h2><p className="muted">Use the account details provided by your administrator.</p><label>Email address</label><input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/><label>Password</label><input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/>{error&&<div className="error-line">{error}</div>}<button className="primary-btn full" disabled={busy}>{busy?'Signing in…':'Sign in'} <ArrowUpRight size={17}/></button><div className="login-foot">Secure workspace access · ClientSphere</div></form></section></div>;
}
function Shell({user,setUser,logout}){
 const [mobile,setMobile]=useState(false);const loc=useLocation();
 const navItems=[['/','Overview',LayoutDashboard,['admin','manager','employee']],['/clients','Clients',Users,['admin','manager','employee']],['/projects','Projects',FolderKanban,['admin','manager','employee']],['/tasks','Tasks',ListTodo,['admin','manager','employee']],['/approvals','Approvals',ClipboardCheck,['admin','manager','employee']],['/users','Team & access',ShieldCheck,['admin']],['/activity','Activity',Activity,['admin','manager']]];
 const links=navItems.filter(x=>x[3].includes(user.role));
 const heading=links.find(x=>x[0]===loc.pathname)?.[1]||'Workspace';
 return <div className="app-shell"><aside className={`sidebar ${mobile?'open':''}`}><div className="brand"><span className="brand-mark"><Layers3/></span><span>client<span className="brand-accent">sphere</span></span></div><div className="workspace-label">{nice(user.role)} WORKSPACE</div><nav>{links.map(([to,label,Icon])=><NavLink key={to} to={to} end={to==='/'} onClick={()=>setMobile(false)} className={({isActive})=>`nav-link ${isActive?'active':''}`}><Icon size={18}/><span>{label}</span></NavLink>)}</nav><div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><BriefcaseBusiness size={17}/></div><b>Keep work moving</b><p>Your work, your team, one clear workspace.</p></div><div className="profile-row"><div className="avatar">{user.name?.split(' ').map(x=>x[0]).join('').slice(0,2)}</div><div className="profile-info"><b>{user.name}</b><small>{nice(user.role)}</small></div><button className="icon-btn" onClick={logout} title="Sign out"><LogOut size={17}/></button></div></div></aside>{mobile&&<div className="mobile-scrim" onClick={()=>setMobile(false)}/>}<main className="main-area"><header className="topbar"><button className="mobile-menu icon-btn" onClick={()=>setMobile(!mobile)}><Menu/></button><div className="breadcrumb">Workspace <span>/</span> <b>{heading}</b></div><div className="top-actions"><div className="top-date"><CalendarDays size={15}/>{new Date().toLocaleDateString('en-IN',{weekday:'short',day:'2-digit',month:'short'})}</div><div className="top-avatar">{user.name?.split(' ').map(x=>x[0]).join('').slice(0,2)}</div></div></header><div className="page-wrap">{user.passwordChangeRequired?<ChangePassword user={user} setUser={setUser}/>:<Routes><Route path="/" element={<Dashboard user={user}/>}/><Route path="/clients" element={<Clients user={user}/>}/><Route path="/projects" element={<Projects user={user}/>}/><Route path="/tasks" element={<Tasks user={user}/>}/><Route path="/approvals" element={<Approvals user={user}/>}/><Route path="/users" element={user.role==='admin'?<UserManagement/>:<Navigate to="/" replace/>}/><Route path="/activity" element={['admin','manager'].includes(user.role)?<ActivityPage/>:<Navigate to="/" replace/>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes>}</div></main></div>;
}
function PageHead({eyebrow,title,description,action}){return <div className="page-head"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>}
function Alert({error}){return error?<div className="alert">{error}</div>:null}
function Stat({label,value,sub,icon:Icon}){return <div className="stat-card"><div className="stat-icon blue"><Icon size={19}/></div><div className="stat-label">{label}</div><div className="stat-value">{value??'—'}</div><div className="stat-sub">{sub}</div></div>}
function Dashboard({user}){
 const [d,setD]=useState(null),[error,setError]=useState('');
 const load=()=>api('/dashboard').then(setD).catch(e=>setError(e.message));useEffect(()=>{load()},[]);
 const chart=(d?.byStatus||[]).map(x=>({name:nice(x.status),projects:x.value}));
 return <><PageHead eyebrow={`${nice(user.role)} WORKSPACE`} title={`Welcome, ${user.name.split(' ')[0]}.`} description="Here's a clear view of your work and delivery progress." action={<button className="secondary-btn" onClick={load}><RefreshCw size={15}/> Refresh</button>}/><Alert error={error}/><div className="stats-grid"><Stat label="Projects" value={d?.projects?.total??'—'} sub={`${d?.projects?.active??0} active`} icon={FolderKanban}/><Stat label="Clients" value={d?.clients??'—'} sub="Available in your workspace" icon={Users}/><Stat label="Tasks completed" value={d?.tasks?.completed??'—'} sub={`${d?.tasks?.total??0} assigned tasks`} icon={CheckCircle2}/><Stat label="Awaiting review" value={d?.pendingApprovals??'—'} sub="Work awaiting a decision" icon={ClipboardCheck}/></div><div className="dashboard-grid"><section className="panel chart-panel"><div className="panel-head"><div><h3>Project portfolio</h3><p>Current project status</p></div><span className="tiny-tag">LIVE DATA</span></div><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart}><defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#5878ed" stopOpacity={.25}/><stop offset="100%" stopColor="#5878ed" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#edf0f5" vertical={false}/><XAxis dataKey="name" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false}/><Tooltip/><Area dataKey="projects" type="monotone" stroke="#5878ed" strokeWidth={2.5} fill="url(#fill)"/></AreaChart></ResponsiveContainer></div></section><section className="panel"><div className="panel-head"><div><h3>Task progress</h3><p>Your current workload</p></div></div><div className="progress-summary"><strong>{d?.tasks?.completed??0}</strong><span> completed tasks</span></div><div className="status-foot"><span>To do</span><b>{d?.tasks?.todo??0}</b></div><div className="status-foot"><span>In progress</span><b>{d?.tasks?.in_progress??0}</b></div><div className="status-foot"><span>Awaiting review</span><b>{d?.pendingApprovals??0}</b></div></section></div></>;
}
function Table({rows,columns,empty='No records found.'}){return <div className="table-scroll"><table><thead><tr>{columns.map(c=><th key={c.key}>{c.label}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={r.id||i}>{columns.map(c=><td key={c.key}>{c.render?c.render(r):r[c.key]??'—'}</td>)}</tr>)}</tbody></table>{!rows.length&&<div className="empty-state">{empty}</div>}</div>}
function Badge({value}){return <span className={`badge ${String(value||'').toLowerCase().replaceAll('_','-')}`}>{nice(value)}</span>}
function Field({label,name,type='text',required=false,value,defaultValue,options,placeholder}){return <label className="field"><span>{label}</span>{options?<select name={name} defaultValue={defaultValue||options[0].value} required={required}>{options.map(o=><option value={o.value} key={o.value}>{o.label}</option>)}</select>:<input name={name} type={type} required={required} defaultValue={defaultValue} placeholder={placeholder}/>}</label>}
function Modal({title,onClose,children}){return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><div className="modal"><div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose}><X/></button></div>{children}</div></div>}
function Clients({user}){
 const [rows,setRows]=useState([]),[error,setError]=useState(''),[modal,setModal]=useState(false),[edit,setEdit]=useState(null);
 const load=()=>api('/clients').then(setRows).catch(e=>setError(e.message));useEffect(()=>{load()},[]);
 const save=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));try{await api(edit?`/clients/${edit.id}`:'/clients',{method:edit?'PUT':'POST',body:JSON.stringify(f)});setModal(false);load()}catch(x){setError(x.message)}};
 const remove=async id=>{if(!confirm('Delete this client?'))return;try{await api(`/clients/${id}`,{method:'DELETE'});load()}catch(x){setError(x.message)}};
 const admin=user.role==='admin';
 return <><PageHead eyebrow="RELATIONSHIP DIRECTORY" title="Clients" description="The organizations connected to your projects." action={admin&&<button className="primary-btn" onClick={()=>{setEdit(null);setModal(true)}}><Plus/> Add client</button>}/><Alert error={error}/><section className="panel table-panel"><Table rows={rows} empty="No clients are linked to your current workspace." columns={[{key:'company_name',label:'Company'},{key:'contact_name',label:'Contact'},{key:'email',label:'Email'},{key:'industry',label:'Industry'},{key:'project_count',label:'Projects'},{key:'status',label:'Status',render:r=><Badge value={r.status}/>},...(admin?[{key:'actions',label:'Actions',render:r=><div className="row-actions"><button className="icon-btn" onClick={()=>{setEdit(r);setModal(true)}}><Edit3/></button><button className="icon-btn danger" onClick={()=>remove(r.id)}><Trash2/></button></div>}]:[])]}/></section>{modal&&<Modal title={edit?'Edit client':'Add client'} onClose={()=>setModal(false)}><form className="form-grid" onSubmit={save}><Field label="Company" name="company_name" required defaultValue={edit?.company_name}/><Field label="Contact name" name="contact_name" required defaultValue={edit?.contact_name}/><Field label="Email" name="email" type="email" required defaultValue={edit?.email}/><Field label="Phone" name="phone" defaultValue={edit?.phone}/><Field label="Industry" name="industry" defaultValue={edit?.industry}/><Field label="Status" name="status" options={[{value:'active',label:'Active'},{value:'inactive',label:'Inactive'}]} defaultValue={edit?.status}/><div className="form-actions"><button type="button" className="secondary-btn" onClick={()=>setModal(false)}>Cancel</button><button className="primary-btn">Save client</button></div></form></Modal>}</>;
}
function Projects({user}){
 const [rows,setRows]=useState([]),[clients,setClients]=useState([]),[managers,setManagers]=useState([]),[modal,setModal]=useState(false),[error,setError]=useState('');
 const load=()=>Promise.all([api('/projects'),api('/clients'),user.role==='admin'?api('/users'):Promise.resolve([])]).then(([p,c,u])=>{setRows(p);setClients(c);setManagers(u.filter(x=>x.role==='manager'))}).catch(e=>setError(e.message));useEffect(()=>{load()},[]);
 const save=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));try{await api('/projects',{method:'POST',body:JSON.stringify(f)});setModal(false);load()}catch(x){setError(x.message)}};
 const canCreate=['admin','manager'].includes(user.role);
 return <><PageHead eyebrow="DELIVERY PORTFOLIO" title="Projects" description="Track client engagements and delivery milestones." action={canCreate&&<button className="primary-btn" onClick={()=>setModal(true)}><Plus/> New project</button>}/><Alert error={error}/><section className="panel table-panel"><Table rows={rows} columns={[{key:'project_name',label:'Project'},{key:'company_name',label:'Client'},{key:'manager_name',label:'Manager'},{key:'status',label:'Status',render:r=><Badge value={r.status}/>},{key:'priority',label:'Priority',render:r=><Badge value={r.priority}/>},{key:'task_count',label:'Tasks',render:r=>`${r.completed_tasks||0}/${r.task_count||0}`},{key:'due_date',label:'Due',render:r=>dateFmt(r.due_date)}]}/></section>{modal&&<Modal title="Create project" onClose={()=>setModal(false)}><form className="form-grid" onSubmit={save}><Field label="Client" name="client_id" required options={clients.map(c=>({value:c.id,label:c.company_name}))}/><Field label="Project name" name="project_name" required/><Field label="Priority" name="priority" options={['low','medium','high'].map(x=>({value:x,label:nice(x)}))}/><Field label="Status" name="status" options={['planning','active','on_hold','completed'].map(x=>({value:x,label:nice(x)}))}/><Field label="Start date" name="start_date" type="date"/><Field label="Due date" name="due_date" type="date"/>{user.role==='admin'&&<Field label="Manager" name="manager_id" options={[{value:'',label:'Unassigned'},...managers.map(m=>({value:m.id,label:m.name}))]}/>}<label className="field full-field"><span>Description</span><textarea name="description" rows="3"/></label><div className="form-actions"><button type="button" className="secondary-btn" onClick={()=>setModal(false)}>Cancel</button><button className="primary-btn">Create project</button></div></form></Modal>}</>;
}

function Tasks({ user }) {
  const [rows, setRows] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [modal, setModal] = useState(false);
  const [error, setError] = useState('');

  const canAssign = ['admin', 'manager'].includes(user.role);

  const load = async () => {
    try {
      setError('');

      const [tasksData, projectsData] = await Promise.all([
        api('/tasks'),
        api('/projects')
      ]);

      setRows(tasksData);
      setProjects(projectsData);

      if (canAssign) {
        const usersData = await api('/users');
        setUsers(usersData);
      }
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const create = async e => {
    e.preventDefault();

    const f = Object.fromEntries(new FormData(e.currentTarget));

    try {
      await api('/tasks', {
        method: 'POST',
        body: JSON.stringify(f)
      });

      setModal(false);
      load();
    } catch (x) {
      setError(x.message);
    }
  };

  const change = async (id, status) => {
    try {
      await api(`/tasks/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });

      load();
    } catch (x) {
      setError(x.message);
    }
  };

  return (
    <>
      <PageHead
        eyebrow="TEAM EXECUTION"
        title="Tasks"
        description={
          user.role === 'employee'
            ? 'Your assigned work and deadlines.'
            : 'Coordinate ownership and move delivery forward.'
        }
        action={
          canAssign && (
            <button
              className="primary-btn"
              onClick={() => setModal(true)}
            >
              <Plus /> Assign task
            </button>
          )
        }
      />

      <Alert error={error} />

      <div className="task-grid">
        {rows.map(t => (
          <article className="task-card" key={t.id}>
            <div className="task-card-top">
              <Badge value={t.priority} />
              <span className="task-id">
                TASK-{String(t.id).padStart(3, '0')}
              </span>
            </div>

            <h3>{t.title}</h3>
            <p>{t.project_name}</p>

            <div className="assignee">
              <span>{t.assignee_name}</span>
            </div>

            <div className="task-card-foot">
              <small>Due {dateFmt(t.due_date)}</small>

              <select
                value={t.status}
                onChange={e => change(t.id, e.target.value)}
              >
                <option value="todo">To do</option>
                <option value="in_progress">In progress</option>
                <option value="review">In review</option>

                {user.role !== 'employee' && (
                  <option value="completed">Completed</option>
                )}
              </select>
            </div>
          </article>
        ))}

        {!rows.length && !error && (
          <div className="panel empty-state">
            {user.role === 'employee'
              ? 'No tasks assigned yet.'
              : 'No tasks available in this workspace.'}
          </div>
        )}
      </div>

      {modal && (
        <Modal
          title="Assign a task"
          onClose={() => setModal(false)}
        >
          <form className="form-grid" onSubmit={create}>
            <Field
              label="Project"
              name="project_id"
              required
              options={projects.map(p => ({
                value: p.id,
                label: p.project_name
              }))}
            />

            <Field
              label="Employee"
              name="assigned_to"
              required
              options={users
                .filter(u => u.role === 'employee')
                .map(u => ({
                  value: u.id,
                  label: u.name
                }))}
            />

            <Field label="Task title" name="title" required />

            <Field
              label="Priority"
              name="priority"
              options={['low', 'medium', 'high'].map(x => ({
                value: x,
                label: nice(x)
              }))}
            />

            <Field label="Due date" name="due_date" type="date" />

            <label className="field full-field">
              <span>Description</span>
              <textarea name="description" rows="3" />
            </label>

            <div className="form-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setModal(false)}
              >
                Cancel
              </button>

              <button className="primary-btn">
                Assign task
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}



function Approvals({ user }) {
  const canAccess = ['admin', 'manager'].includes(user.role);

  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (canAccess) {
      api('/submissions')
        .then(setRows)
        .catch(e => setError(e.message));
    }
  }, [canAccess]);

  const review = async (id, decision) => {
    const feedback = prompt('Optional review feedback:') || '';

    try {
      await api(`/submissions/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision, feedback })
      });

      const updatedRows = await api('/submissions');
      setRows(updatedRows);
      setError('');
    } catch (x) {
      setError(x.message);
    }
  };

  // Employees cannot access Approvals
  if (!canAccess) {
    return (
      <section
        className="panel empty-state"
        style={{ padding: '60px 24px', textAlign: 'center' }}
      >
        <h2>Access Restricted</h2>
        <p>
          You don't have permission to access this page.
          Only Admins and Managers can view Approvals.
        </p>
      </section>
    );
  }

  return (
    <>
      <PageHead
        eyebrow="QUALITY & SIGN-OFF"
        title="Approvals"
        description="Review submitted work from your projects."
      />

      <Alert error={error} />

      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Submission queue</h3>
            <p>Review deliverables and provide feedback.</p>
          </div>
        </div>

        {rows.map(r => (
          <div className="approval-card" key={r.id}>
            <div className="approval-top">
              <div>
                <span className="approval-project">
                  {r.project_name}
                </span>
                <h4>{r.title}</h4>
              </div>

              <Badge value={r.status} />
            </div>

            <p>{r.description}</p>

            <small>
              {r.task_title} · {r.submitted_by_name} · {dateFmt(r.submitted_at)}
            </small>

            {r.status === 'pending' && (
              <div className="approval-actions">
                <button
                  className="secondary-btn"
                  onClick={() => review(r.id, 'changes_requested')}
                >
                  Request changes
                </button>

                <button
                  className="primary-btn"
                  onClick={() => review(r.id, 'approved')}
                >
                  Approve
                </button>
              </div>
            )}
          </div>
        ))}

        {!rows.length && (
          <div className="empty-state">
            No submissions to display.
          </div>
        )}
      </section>
    </>
  );
}

function UserManagement(){
 const [rows,setRows]=useState([]),[modal,setModal]=useState(false),[error,setError]=useState(''),[created,setCreated]=useState(null);
 const load=()=>api('/users').then(setRows).catch(e=>setError(e.message));useEffect(()=>{load()},[]);
 const create=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));try{const r=await api('/users',{method:'POST',body:JSON.stringify(f)});setCreated(r);setModal(false);load()}catch(x){setError(x.message)}};
 const remove=async id=>{if(!confirm('Remove this account?'))return;try{await api(`/users/${id}`,{method:'DELETE'});load()}catch(x){setError(x.message)}};
 return <><PageHead eyebrow="ADMINISTRATION" title="Team & access" description="Create accounts and control who can access the workspace." action={<button className="primary-btn" onClick={()=>setModal(true)}><Plus/> Create account</button>}/><Alert error={error}/>{created&&<div className="credential-panel"><b>Account created — copy this temporary password now.</b><p>{created.name} · {created.email}</p><code>{created.temporaryPassword}</code><button className="secondary-btn" onClick={()=>navigator.clipboard?.writeText(created.temporaryPassword)}>Copy password</button><button className="icon-btn" onClick={()=>setCreated(null)}><X/></button><small>The user must change it at first sign-in. This password will not be displayed again.</small></div>}<section className="panel table-panel"><Table rows={rows} columns={[{key:'name',label:'Name'},{key:'email',label:'Email'},{key:'role',label:'Role',render:r=><Badge value={r.role}/>},{key:'created_at',label:'Created',render:r=>dateFmt(r.created_at)},{key:'actions',label:'Actions',render:r=><button className="icon-btn danger" onClick={()=>remove(r.id)}><Trash2/></button>}]}/></section>{modal&&<Modal title="Create team account" onClose={()=>setModal(false)}><form className="form-grid" onSubmit={create}><Field label="Full name" name="name" required/><Field label="Email address" name="email" type="email" required/><Field label="Role" name="role" options={[{value:'manager',label:'Manager'},{value:'employee',label:'Employee'}]}/><div className="form-actions"><button type="button" className="secondary-btn" onClick={()=>setModal(false)}>Cancel</button><button className="primary-btn">Create account</button></div></form></Modal>}</>;
}
function ActivityPage(){const [rows,setRows]=useState([]),[error,setError]=useState('');useEffect(()=>{api('/activity').then(setRows).catch(e=>setError(e.message))},[]);return <><PageHead eyebrow="AUDIT TRAIL" title="Activity" description="Recent updates from your workspace."/><Alert error={error}/><section className="panel">{rows.map(r=><div className="activity-item" key={r.id}><div className="activity-symbol"><Activity/></div><div className="activity-copy"><b>{r.action}</b><span>{r.details}</span><small>{r.user_name||'System'} · {dateFmt(r.created_at)}</small></div></div>)}</section></>}
function ChangePassword({user,setUser}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const submit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));if(f.newPassword!==f.confirmPassword)return setError('New passwords do not match.');setBusy(true);setError('');try{const d=await api('/auth/change-password',{method:'POST',body:JSON.stringify({currentPassword:f.currentPassword,newPassword:f.newPassword})});localStorage.setItem('cs_token',d.token);localStorage.setItem('cs_user',JSON.stringify(d.user));setUser(d.user)}catch(x){setError(x.message)}finally{setBusy(false)}};
 return <div className="password-wrap"><form className="panel password-form" onSubmit={submit}><div className="stat-icon blue"><KeyRound/></div><div className="eyebrow">SECURITY SETUP</div><h1>Set your new password</h1><p>Your administrator created this account with a temporary password. Change it before entering the workspace.</p><Field label="Temporary password" name="currentPassword" type="password" required/><Field label="New password (at least 8 characters)" name="newPassword" type="password" required/><Field label="Confirm new password" name="confirmPassword" type="password" required/><Alert error={error}/><button className="primary-btn full" disabled={busy}>{busy?'Updating…':'Update password'}</button></form></div>;
}
export default App;
