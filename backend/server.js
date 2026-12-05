import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';
import crypto from 'node:crypto';

const app = express();
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'clientsphere',
  waitForConnections: true, connectionLimit: 10, queueLimit: 0
});
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET === 'development-secret-change-me') {
  console.warn('WARNING: Set a unique JWT_SECRET in backend/.env before deployment.');
}
const asyncRoute = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }));

function auth(req,res,next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({message:'Authentication required.'});
  try { req.user = jwt.verify(token, JWT_SECRET || 'development-secret-change-me'); }
  catch { return res.status(401).json({message:'Session expired. Please sign in again.'}); }
  if (req.user.passwordChangeRequired && !['/api/auth/change-password','/api/auth/me'].includes(req.path)) {
    return res.status(403).json({message:'Change your temporary password before continuing.', code:'PASSWORD_CHANGE_REQUIRED'});
  }
  next();
}
const allow = (...roles) => (req,res,next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({message:'You do not have permission to perform this action.'});
const adminOnly = allow('admin');
const managerOrAdmin = allow('admin','manager');

async function logAction(userId,action,details,projectId=null) {
  await pool.execute('INSERT INTO activity_logs (user_id,project_id,action,details) VALUES (?,?,?,?)',
    [userId,projectId,action,details]);
}
const projectScope = (user) => user.role === 'admin'
  ? {sql:'1=1',params:[]}
  : user.role === 'manager'
    ? {sql:'p.manager_id=?',params:[user.id]}
    : {sql:'EXISTS (SELECT 1 FROM tasks tx WHERE tx.project_id=p.id AND tx.assigned_to=?)',params:[user.id]};

app.get('/api/health',asyncRoute(async(_req,res)=>{await pool.query('SELECT 1');res.json({status:'ok',database:'connected',service:'ClientSphere API'});}));

app.post('/api/auth/login',asyncRoute(async(req,res)=>{
  const {email,password}=req.body||{};
  if(!email||!password)return res.status(400).json({message:'Email and password are required.'});
  const [[u]]=await pool.execute('SELECT id,name,email,password_hash,role,password_change_required FROM users WHERE email=?',[String(email).trim().toLowerCase()]);
  if(!u||!(await bcrypt.compare(password,u.password_hash)))return res.status(401).json({message:'Invalid email or password.'});
  const user={id:u.id,name:u.name,email:u.email,role:u.role,passwordChangeRequired:!!u.password_change_required};
  const token=jwt.sign(user,JWT_SECRET||'development-secret-change-me',{expiresIn:'8h'});
  res.json({token,user});
}));
app.get('/api/auth/me',auth,(req,res)=>res.json({user:req.user}));
app.post('/api/auth/change-password',auth,asyncRoute(async(req,res)=>{
  const {currentPassword,newPassword}=req.body||{};
  if(!newPassword||String(newPassword).length<8)return res.status(400).json({message:'New password must contain at least 8 characters.'});
  const [[u]]=await pool.execute('SELECT password_hash FROM users WHERE id=?',[req.user.id]);
  if(!u||!(await bcrypt.compare(currentPassword||'',u.password_hash)))return res.status(400).json({message:'Current password is incorrect.'});
  const hash=await bcrypt.hash(newPassword,12);
  await pool.execute('UPDATE users SET password_hash=?,password_change_required=0 WHERE id=?',[hash,req.user.id]);
  await logAction(req.user.id,'Password changed','Account password updated');
  const clean={id:req.user.id,name:req.user.name,email:req.user.email,role:req.user.role,passwordChangeRequired:false};
  const token=jwt.sign(clean,JWT_SECRET||'development-secret-change-me',{expiresIn:'8h'});
  res.json({token,user:clean,message:'Password updated.'});
}));

// Admin-managed accounts. A temporary password is returned once to the admin.
app.get('/api/users',auth,adminOnly,asyncRoute(async(_req,res)=>{
  const [rows]=await pool.query('SELECT id,name,email,role,created_at FROM users ORDER BY created_at DESC');
  res.json(rows);
}));
app.post('/api/users',auth,adminOnly,asyncRoute(async(req,res)=>{
  const {name,email,role}=req.body||{};
  if(!name?.trim()||!email?.trim()||!['manager','employee'].includes(role))
    return res.status(400).json({message:'Name, email and a Manager or Employee role are required.'});
  const temporaryPassword=crypto.randomBytes(6).toString('base64url')+'A1!';
  const hash=await bcrypt.hash(temporaryPassword,12);
  const [r]=await pool.execute(
    'INSERT INTO users (name,email,password_hash,role,password_change_required) VALUES (?,?,?,?,1)',
    [name.trim(),email.trim().toLowerCase(),hash,role]
  );
  await logAction(req.user.id,'User created',`${name.trim()} (${role})`);
  res.status(201).json({id:r.insertId,name:name.trim(),email:email.trim().toLowerCase(),role,temporaryPassword,
    message:'Account created. Copy the temporary password now; it will not be shown again.'});
}));
app.delete('/api/users/:id',auth,adminOnly,asyncRoute(async(req,res)=>{
  if(Number(req.params.id)===req.user.id)return res.status(400).json({message:'You cannot delete your own admin account.'});
  const [r]=await pool.execute("DELETE FROM users WHERE id=? AND role<>'admin'",[req.params.id]);
  if(!r.affectedRows)return res.status(404).json({message:'User not found or cannot be deleted.'});
  await logAction(req.user.id,'User deleted',`User #${req.params.id}`);
  res.json({message:'User deleted.'});
}));

app.get('/api/dashboard',auth,asyncRoute(async(req,res)=>{
  const scope=projectScope(req.user);
  const [[projects]]=await pool.execute(`SELECT COUNT(DISTINCT p.id) total,
    COALESCE(SUM(p.status='active'),0) active,COALESCE(SUM(p.status='completed'),0) completed
    FROM projects p WHERE ${scope.sql}`,scope.params);
  const taskWhere=req.user.role==='admin'?'1=1':req.user.role==='manager'
    ? 't.project_id IN (SELECT p.id FROM projects p WHERE p.manager_id=?)':'t.assigned_to=?';
  const params=req.user.role==='admin'?[]:[req.user.id];
  const [[tasks]]=await pool.execute(`SELECT COUNT(*) total,COALESCE(SUM(t.status='completed'),0) completed,
    COALESCE(SUM(t.status='todo'),0) todo,COALESCE(SUM(t.status='in_progress'),0) in_progress
    FROM tasks t WHERE ${taskWhere}`,params);
  let clients=0,pending=0,byStatus=[],recent=[];
  if(req.user.role==='admin'){
    const [[c]]=await pool.query("SELECT COUNT(*) total FROM clients WHERE status='active'");clients=c.total;
  } else {
    const [[c]]=await pool.execute(`SELECT COUNT(DISTINCT c.id) total FROM clients c JOIN projects p ON p.client_id=c.id WHERE ${scope.sql}`,scope.params);clients=c.total;
  }
  const [pendingRows]=await pool.execute(`SELECT COUNT(*) total FROM submissions s JOIN tasks t ON t.id=s.task_id
    JOIN projects p ON p.id=t.project_id WHERE s.status='pending' AND ${req.user.role==='admin'?'1=1':req.user.role==='manager'?'p.manager_id=?':'t.assigned_to=?'}`,params);
  pending=pendingRows[0].total;
  [byStatus]=await pool.execute(`SELECT p.status,COUNT(*) value FROM projects p WHERE ${scope.sql} GROUP BY p.status`,scope.params);
  [recent]=await pool.execute(`SELECT a.id,a.action,a.details,a.created_at,u.name user_name FROM activity_logs a
    LEFT JOIN users u ON u.id=a.user_id WHERE ${req.user.role==='admin'?'1=1':req.user.role==='manager'?'a.project_id IN (SELECT id FROM projects WHERE manager_id=?)':'a.user_id=?'}
    ORDER BY a.created_at DESC LIMIT 7`,params);
  res.json({projects,tasks,clients,pendingApprovals:pending,byStatus,recent});
}));

app.get('/api/clients',auth,asyncRoute(async(req,res)=>{
  const where=req.user.role==='admin'?'1=1':req.user.role==='manager'?'EXISTS (SELECT 1 FROM projects p WHERE p.client_id=c.id AND p.manager_id=?)':'EXISTS (SELECT 1 FROM projects p JOIN tasks t ON t.project_id=p.id WHERE p.client_id=c.id AND t.assigned_to=?)';
  const params=req.user.role==='admin'?[]:[req.user.id];
  const [rows]=await pool.execute(`SELECT c.*,COUNT(DISTINCT p.id) project_count FROM clients c
    LEFT JOIN projects p ON p.client_id=c.id WHERE ${where} GROUP BY c.id ORDER BY c.created_at DESC`,params);
  res.json(rows);
}));
app.post('/api/clients',auth,adminOnly,asyncRoute(async(req,res)=>{
  const {company_name,contact_name,email,phone,industry,status='active'}=req.body||{};
  if(!company_name||!contact_name||!email)return res.status(400).json({message:'Company, contact and email are required.'});
  const [r]=await pool.execute('INSERT INTO clients(company_name,contact_name,email,phone,industry,status) VALUES(?,?,?,?,?,?)',[company_name,contact_name,email,phone||null,industry||null,status]);
  await logAction(req.user.id,'Client created',company_name);res.status(201).json({id:r.insertId,message:'Client created.'});
}));
app.put('/api/clients/:id',auth,adminOnly,asyncRoute(async(req,res)=>{
  const {company_name,contact_name,email,phone,industry,status}=req.body||{};
  const [r]=await pool.execute('UPDATE clients SET company_name=?,contact_name=?,email=?,phone=?,industry=?,status=? WHERE id=?',[company_name,contact_name,email,phone||null,industry||null,status,req.params.id]);
  if(!r.affectedRows)return res.status(404).json({message:'Client not found.'});await logAction(req.user.id,'Client updated',company_name);res.json({message:'Client updated.'});
}));
app.delete('/api/clients/:id',auth,adminOnly,asyncRoute(async(req,res)=>{
  const [r]=await pool.execute('DELETE FROM clients WHERE id=?',[req.params.id]);if(!r.affectedRows)return res.status(404).json({message:'Client not found.'});
  await logAction(req.user.id,'Client deleted',`Client #${req.params.id}`);res.json({message:'Client deleted.'});
}));

app.get('/api/projects',auth,asyncRoute(async(req,res)=>{
  const scope=projectScope(req.user);
  const [rows]=await pool.execute(`SELECT p.*,c.company_name,u.name created_by_name,m.name manager_name,
    COUNT(DISTINCT t.id) task_count,COALESCE(SUM(t.status='completed'),0) completed_tasks
    FROM projects p JOIN clients c ON c.id=p.client_id JOIN users u ON u.id=p.created_by
    LEFT JOIN users m ON m.id=p.manager_id LEFT JOIN tasks t ON t.project_id=p.id
    WHERE ${scope.sql} GROUP BY p.id ORDER BY p.created_at DESC`,scope.params);
  res.json(rows);
}));
app.post('/api/projects',auth,managerOrAdmin,asyncRoute(async(req,res)=>{
  const {client_id,project_name,description,status='planning',priority='medium',start_date,due_date,manager_id}=req.body||{};
  if(!client_id||!project_name)return res.status(400).json({message:'Client and project name are required.'});
  const assignedManager=req.user.role==='manager'?req.user.id:(manager_id||null);
  if(assignedManager){const [[m]]=await pool.execute("SELECT id FROM users WHERE id=? AND role='manager'",[assignedManager]);if(!m)return res.status(400).json({message:'Select a valid manager.'});}
  const [r]=await pool.execute(`INSERT INTO projects(client_id,project_name,description,status,priority,start_date,due_date,created_by,manager_id)
    VALUES(?,?,?,?,?,?,?,?,?)`,[client_id,project_name,description||null,status,priority,start_date||null,due_date||null,req.user.id,assignedManager]);
  await logAction(req.user.id,'Project created',project_name,r.insertId);res.status(201).json({id:r.insertId,message:'Project created.'});
}));
app.put('/api/projects/:id',auth,managerOrAdmin,asyncRoute(async(req,res)=>{
  const {client_id,project_name,description,status,priority,start_date,due_date,manager_id}=req.body||{};
  const [[p]]=await pool.execute('SELECT id,manager_id FROM projects WHERE id=?',[req.params.id]);
  if(!p)return res.status(404).json({message:'Project not found.'});
  if(req.user.role==='manager'&&p.manager_id!==req.user.id)return res.status(403).json({message:'This project is not assigned to you.'});
  const mid=req.user.role==='manager'?req.user.id:(manager_id||null);
  const [r]=await pool.execute(`UPDATE projects SET client_id=?,project_name=?,description=?,status=?,priority=?,start_date=?,due_date=?,manager_id=? WHERE id=?`,
    [client_id,project_name,description||null,status,priority,start_date||null,due_date||null,mid,req.params.id]);
  await logAction(req.user.id,'Project updated',project_name,req.params.id);res.json({message:'Project updated.'});
}));
app.delete('/api/projects/:id',auth,adminOnly,asyncRoute(async(req,res)=>{
  const [r]=await pool.execute('DELETE FROM projects WHERE id=?',[req.params.id]);if(!r.affectedRows)return res.status(404).json({message:'Project not found.'});
  await logAction(req.user.id,'Project deleted',`Project #${req.params.id}`);res.json({message:'Project deleted.'});
}));

app.get('/api/tasks',auth,asyncRoute(async(req,res)=>{
  const where=req.user.role==='admin'?'1=1':req.user.role==='manager'?'p.manager_id=?':'t.assigned_to=?';
  const params=req.user.role==='admin'?[]:[req.user.id];
  const [rows]=await pool.execute(`SELECT t.*,p.project_name,u.name assignee_name FROM tasks t
    JOIN projects p ON p.id=t.project_id JOIN users u ON u.id=t.assigned_to WHERE ${where} ORDER BY t.created_at DESC`,params);
  res.json(rows);
}));
app.get('/api/users',auth,asyncRoute(async(req,res)=>{
  if(req.user.role==='admin'){const [rows]=await pool.query('SELECT id,name,email,role,created_at FROM users ORDER BY name');return res.json(rows);}
  if(req.user.role==='manager'){const [rows]=await pool.query("SELECT id,name,email,role FROM users WHERE role='employee' ORDER BY name");return res.json(rows);}
  res.json([{id:req.user.id,name:req.user.name,email:req.user.email,role:req.user.role}]);
}));
app.post('/api/tasks',auth,managerOrAdmin,asyncRoute(async(req,res)=>{
  const {project_id,assigned_to,title,description,status='todo',priority='medium',due_date}=req.body||{};
  if(!project_id||!assigned_to||!title)return res.status(400).json({message:'Project, assignee and title are required.'});
  const [[p]]=await pool.execute('SELECT id,manager_id FROM projects WHERE id=?',[project_id]);
  if(!p)return res.status(400).json({message:'Project does not exist.'});
  if(req.user.role==='manager'&&p.manager_id!==req.user.id)return res.status(403).json({message:'You can only assign tasks within your projects.'});
  const [[u]]=await pool.execute("SELECT id FROM users WHERE id=? AND role='employee'",[assigned_to]);
  if(!u)return res.status(400).json({message:'Tasks must be assigned to an employee.'});
  const [r]=await pool.execute('INSERT INTO tasks(project_id,assigned_to,title,description,status,priority,due_date) VALUES(?,?,?,?,?,?,?)',[project_id,assigned_to,title,description||null,status,priority,due_date||null]);
  await logAction(req.user.id,'Task created',title,project_id);res.status(201).json({id:r.insertId,message:'Task created.'});
}));
app.put('/api/tasks/:id',auth,managerOrAdmin,asyncRoute(async(req,res)=>{
  const {project_id,assigned_to,title,description,status,priority,due_date}=req.body||{};
  const [[old]]=await pool.execute('SELECT id,project_id FROM tasks WHERE id=?',[req.params.id]);
  if(!old)return res.status(404).json({message:'Task not found.'});
  if(req.user.role==='manager'){const [[p]]=await pool.execute('SELECT manager_id FROM projects WHERE id=?',[old.project_id]);if(p?.manager_id!==req.user.id)return res.status(403).json({message:'Task is outside your projects.'});}
  const [[p2]]=await pool.execute('SELECT manager_id FROM projects WHERE id=?',[project_id]);
  if(!p2||(req.user.role==='manager'&&p2.manager_id!==req.user.id))return res.status(403).json({message:'Invalid project assignment.'});
  const [r]=await pool.execute('UPDATE tasks SET project_id=?,assigned_to=?,title=?,description=?,status=?,priority=?,due_date=? WHERE id=?',[project_id,assigned_to,title,description||null,status,priority,due_date||null,req.params.id]);
  await logAction(req.user.id,'Task updated',title,project_id);res.json({message:'Task updated.'});
}));
app.patch('/api/tasks/:id/status',auth,asyncRoute(async(req,res)=>{
  const {status}=req.body||{};if(!['todo','in_progress','review','completed'].includes(status))return res.status(400).json({message:'Invalid task status.'});
  const [[t]]=await pool.execute('SELECT t.id,t.assigned_to,p.manager_id FROM tasks t JOIN projects p ON p.id=t.project_id WHERE t.id=?',[req.params.id]);
  if(!t)return res.status(404).json({message:'Task not found.'});
  if(req.user.role==='employee'&&t.assigned_to!==req.user.id)return res.status(403).json({message:'You can only update your assigned tasks.'});
  if(req.user.role==='manager'&&t.manager_id!==req.user.id)return res.status(403).json({message:'Task is outside your projects.'});
  if(req.user.role==='employee'&&status==='completed')return res.status(400).json({message:'Submit your work for review before completion.'});
  await pool.execute('UPDATE tasks SET status=? WHERE id=?',[status,req.params.id]);await logAction(req.user.id,'Task status changed',`Task #${req.params.id}: ${status}`);
  res.json({message:'Task status updated.'});
}));
app.delete('/api/tasks/:id',auth,adminOnly,asyncRoute(async(req,res)=>{
  const [r]=await pool.execute('DELETE FROM tasks WHERE id=?',[req.params.id]);if(!r.affectedRows)return res.status(404).json({message:'Task not found.'});res.json({message:'Task deleted.'});
}));

app.get('/api/submissions',auth,asyncRoute(async(req,res)=>{
  const where=req.user.role==='admin'?'1=1':req.user.role==='manager'?'p.manager_id=?':'s.submitted_by=?';
  const params=req.user.role==='admin'?[]:[req.user.id];
  const [rows]=await pool.execute(`SELECT s.*,t.title task_title,p.project_name,u.name submitted_by_name FROM submissions s
    JOIN tasks t ON t.id=s.task_id JOIN projects p ON p.id=t.project_id JOIN users u ON u.id=s.submitted_by
    WHERE ${where} ORDER BY s.submitted_at DESC`,params);res.json(rows);
}));
app.post('/api/submissions',auth,allow('employee'),asyncRoute(async(req,res)=>{
  const {task_id,title,description,file_url}=req.body||{};if(!task_id||!title)return res.status(400).json({message:'Task and submission title are required.'});
  const [[t]]=await pool.execute('SELECT id,assigned_to FROM tasks WHERE id=?',[task_id]);
  if(!t||t.assigned_to!==req.user.id)return res.status(403).json({message:'You can submit work only for your assigned tasks.'});
  const [r]=await pool.execute('INSERT INTO submissions(task_id,submitted_by,title,description,file_url) VALUES(?,?,?,?,?)',[task_id,req.user.id,title,description||null,file_url||null]);
  await pool.execute("UPDATE tasks SET status='review' WHERE id=?",[task_id]);await logAction(req.user.id,'Work submitted',title);res.status(201).json({id:r.insertId,message:'Submission sent for review.'});
}));
app.post('/api/submissions/:id/review',auth,managerOrAdmin,asyncRoute(async(req,res)=>{
  const {decision,feedback}=req.body||{};if(!['approved','changes_requested'].includes(decision))return res.status(400).json({message:'Invalid review decision.'});
  const [[sub]]=await pool.execute('SELECT s.id,s.task_id,p.manager_id FROM submissions s JOIN tasks t ON t.id=s.task_id JOIN projects p ON p.id=t.project_id WHERE s.id=?',[req.params.id]);
  if(!sub)return res.status(404).json({message:'Submission not found.'});
  if(req.user.role==='manager'&&sub.manager_id!==req.user.id)return res.status(403).json({message:'Submission is outside your projects.'});
  const conn=await pool.getConnection();try{await conn.beginTransaction();await conn.execute('INSERT INTO reviews(submission_id,reviewer_id,decision,feedback) VALUES(?,?,?,?)',[sub.id,req.user.id,decision,feedback||null]);await conn.execute('UPDATE submissions SET status=? WHERE id=?',[decision,sub.id]);await conn.execute('UPDATE tasks SET status=? WHERE id=?',[decision==='approved'?'completed':'in_progress',sub.task_id]);await conn.commit();}catch(e){await conn.rollback();throw e;}finally{conn.release();}
  await logAction(req.user.id,decision==='approved'?'Submission approved':'Changes requested',feedback||`Submission #${sub.id}`);res.json({message:'Review recorded.'});
}));
app.get('/api/activity',auth,asyncRoute(async(req,res)=>{
  const where=req.user.role==='admin'?'1=1':req.user.role==='manager'?'(a.user_id=? OR a.project_id IN (SELECT id FROM projects WHERE manager_id=?))':'a.user_id=?';
  const params=req.user.role==='manager'?[req.user.id,req.user.id]:req.user.role==='admin'?[]:[req.user.id];
  const [rows]=await pool.execute(`SELECT a.*,u.name user_name FROM activity_logs a LEFT JOIN users u ON u.id=a.user_id WHERE ${where} ORDER BY a.created_at DESC LIMIT 100`,params);res.json(rows);
}));
app.use((err,_req,res,_next)=>{console.error(err);if(err.code==='ER_DUP_ENTRY')return res.status(409).json({message:'That email or record already exists.'});if(err.code==='ER_NO_REFERENCED_ROW_2')return res.status(400).json({message:'Please select an existing related record.'});res.status(500).json({message:'Server error. Check backend terminal and database connection.'});});
app.listen(PORT,()=>console.log(`ClientSphere API running at http://localhost:${PORT}`));
