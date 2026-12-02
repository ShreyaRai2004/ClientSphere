import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 100 }));

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'clientsphere',
  waitForConnections: true, connectionLimit: 10, queueLimit: 0
});
const PORT = process.env.PORT || 5000;
const asyncRoute = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);

function auth(req,res,next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Authentication required.' });
  try { req.user = jwt.verify(token, process.env.JWT_SECRET || 'development-secret-change-me'); next(); }
  catch { return res.status(401).json({ message: 'Session expired. Please sign in again.' }); }
}
const adminOnly = (req,res,next) => req.user.role === 'admin' ? next() : res.status(403).json({message:'Admin access required.'});
async function logAction(userId, action, details, projectId=null) {
  await pool.execute('INSERT INTO activity_logs (user_id,project_id,action,details) VALUES (?,?,?,?)',
    [userId,projectId,action,details]);
}

app.get('/api/health', asyncRoute(async (_req,res) => {
  await pool.query('SELECT 1');
  res.json({ status:'ok', database:'connected', service:'ClientSphere API' });
}));

app.post('/api/auth/login', asyncRoute(async (req,res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({message:'Email and password are required.'});
  const [[user]] = await pool.execute('SELECT id,name,email,password_hash,role FROM users WHERE email=?',[email.trim().toLowerCase()]);
  if (!user || !(await bcrypt.compare(password,user.password_hash))) return res.status(401).json({message:'Invalid email or password.'});
  const token = jwt.sign({id:user.id,name:user.name,email:user.email,role:user.role},
    process.env.JWT_SECRET || 'development-secret-change-me', {expiresIn:'8h'});
  res.json({token,user:{id:user.id,name:user.name,email:user.email,role:user.role}});
}));
app.get('/api/auth/me', auth, (req,res) => res.json({user:req.user}));

app.get('/api/dashboard', auth, asyncRoute(async (_req,res) => {
  const [[projects]] = await pool.query(`SELECT COUNT(*) total,
    SUM(status='active') active, SUM(status='completed') completed FROM projects`);
  const [[tasks]] = await pool.query(`SELECT COUNT(*) total,
    SUM(status='completed') completed, SUM(status='todo') todo,
    SUM(status='in_progress') in_progress FROM tasks`);
  const [[clients]] = await pool.query('SELECT COUNT(*) total FROM clients WHERE status="active"');
  const [[pending]] = await pool.query('SELECT COUNT(*) total FROM submissions WHERE status="pending"');
  const [byStatus] = await pool.query('SELECT status,COUNT(*) value FROM projects GROUP BY status');
  const [recent] = await pool.query(`SELECT a.id,a.action,a.details,a.created_at,u.name user_name
    FROM activity_logs a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.created_at DESC LIMIT 7`);
  res.json({projects,tasks,clients:clients.total,pendingApprovals:pending.total,byStatus,recent});
}));

// Clients
app.get('/api/clients', auth, asyncRoute(async (_req,res) => {
  const [rows] = await pool.query(`SELECT c.*,COUNT(p.id) project_count
    FROM clients c LEFT JOIN projects p ON p.client_id=c.id
    GROUP BY c.id ORDER BY c.created_at DESC`);
  res.json(rows);
}));
app.post('/api/clients', auth, asyncRoute(async (req,res) => {
  const {company_name,contact_name,email,phone,industry,status='active'} = req.body;
  if (!company_name || !contact_name || !email) return res.status(400).json({message:'Company, contact and email are required.'});
  const [r] = await pool.execute('INSERT INTO clients (company_name,contact_name,email,phone,industry,status) VALUES (?,?,?,?,?,?)',
    [company_name,contact_name,email,phone||null,industry||null,status]);
  await logAction(req.user.id,'Client created',company_name);
  res.status(201).json({id:r.insertId,message:'Client created.'});
}));
app.put('/api/clients/:id', auth, asyncRoute(async (req,res) => {
  const {company_name,contact_name,email,phone,industry,status} = req.body;
  const [r] = await pool.execute('UPDATE clients SET company_name=?,contact_name=?,email=?,phone=?,industry=?,status=? WHERE id=?',
    [company_name,contact_name,email,phone||null,industry||null,status,req.params.id]);
  if (!r.affectedRows) return res.status(404).json({message:'Client not found.'});
  await logAction(req.user.id,'Client updated',company_name);
  res.json({message:'Client updated.'});
}));
app.delete('/api/clients/:id', auth, adminOnly, asyncRoute(async (req,res) => {
  const [r] = await pool.execute('DELETE FROM clients WHERE id=?',[req.params.id]);
  if (!r.affectedRows) return res.status(404).json({message:'Client not found.'});
  await logAction(req.user.id,'Client deleted',`Client #${req.params.id}`);
  res.json({message:'Client deleted.'});
}));

// Projects
app.get('/api/projects', auth, asyncRoute(async (_req,res) => {
  const [rows] = await pool.query(`SELECT p.*,c.company_name, u.name created_by_name,
    COUNT(t.id) task_count, SUM(t.status='completed') completed_tasks
    FROM projects p JOIN clients c ON c.id=p.client_id JOIN users u ON u.id=p.created_by
    LEFT JOIN tasks t ON t.project_id=p.id GROUP BY p.id ORDER BY p.created_at DESC`);
  res.json(rows);
}));
app.post('/api/projects', auth, asyncRoute(async (req,res) => {
  const {client_id,project_name,description,status='planning',priority='medium',start_date,due_date} = req.body;
  if (!client_id || !project_name) return res.status(400).json({message:'Client and project name are required.'});
  const [r] = await pool.execute(`INSERT INTO projects (client_id,project_name,description,status,priority,start_date,due_date,created_by)
    VALUES (?,?,?,?,?,?,?,?)`,[client_id,project_name,description||null,status,priority,start_date||null,due_date||null,req.user.id]);
  await logAction(req.user.id,'Project created',project_name,r.insertId);
  res.status(201).json({id:r.insertId,message:'Project created.'});
}));
app.put('/api/projects/:id', auth, asyncRoute(async (req,res) => {
  const {client_id,project_name,description,status,priority,start_date,due_date} = req.body;
  const [r] = await pool.execute(`UPDATE projects SET client_id=?,project_name=?,description=?,status=?,priority=?,start_date=?,due_date=? WHERE id=?`,
    [client_id,project_name,description||null,status,priority,start_date||null,due_date||null,req.params.id]);
  if (!r.affectedRows) return res.status(404).json({message:'Project not found.'});
  await logAction(req.user.id,'Project updated',project_name,req.params.id);
  res.json({message:'Project updated.'});
}));
app.delete('/api/projects/:id', auth, adminOnly, asyncRoute(async (req,res) => {
  const [r] = await pool.execute('DELETE FROM projects WHERE id=?',[req.params.id]);
  if (!r.affectedRows) return res.status(404).json({message:'Project not found.'});
  await logAction(req.user.id,'Project deleted',`Project #${req.params.id}`);
  res.json({message:'Project deleted.'});
}));

// Tasks
app.get('/api/tasks', auth, asyncRoute(async (_req,res) => {
  const [rows] = await pool.query(`SELECT t.*,p.project_name,u.name assignee_name
    FROM tasks t JOIN projects p ON p.id=t.project_id JOIN users u ON u.id=t.assigned_to
    ORDER BY t.created_at DESC`);
  res.json(rows);
}));
app.get('/api/users', auth, asyncRoute(async (_req,res) => {
  const [rows] = await pool.query('SELECT id,name,email,role FROM users ORDER BY name');
  res.json(rows);
}));
app.post('/api/tasks', auth, asyncRoute(async (req,res) => {
  const {project_id,assigned_to,title,description,status='todo',priority='medium',due_date} = req.body;
  if (!project_id || !assigned_to || !title) return res.status(400).json({message:'Project, assignee and title are required.'});
  const [r] = await pool.execute(`INSERT INTO tasks (project_id,assigned_to,title,description,status,priority,due_date)
    VALUES (?,?,?,?,?,?,?)`,[project_id,assigned_to,title,description||null,status,priority,due_date||null]);
  await logAction(req.user.id,'Task created',title,project_id);
  res.status(201).json({id:r.insertId,message:'Task created.'});
}));
app.put('/api/tasks/:id', auth, asyncRoute(async (req,res) => {
  const {project_id,assigned_to,title,description,status,priority,due_date} = req.body;
  const [r] = await pool.execute(`UPDATE tasks SET project_id=?,assigned_to=?,title=?,description=?,status=?,priority=?,due_date=? WHERE id=?`,
    [project_id,assigned_to,title,description||null,status,priority,due_date||null,req.params.id]);
  if (!r.affectedRows) return res.status(404).json({message:'Task not found.'});
  await logAction(req.user.id,'Task updated',title,project_id);
  res.json({message:'Task updated.'});
}));
app.patch('/api/tasks/:id/status', auth, asyncRoute(async (req,res) => {
  const {status} = req.body;
  if (!['todo','in_progress','review','completed'].includes(status)) return res.status(400).json({message:'Invalid task status.'});
  const [r] = await pool.execute('UPDATE tasks SET status=? WHERE id=?',[status,req.params.id]);
  if (!r.affectedRows) return res.status(404).json({message:'Task not found.'});
  await logAction(req.user.id,'Task status changed',`Task #${req.params.id}: ${status}`);
  res.json({message:'Task status updated.'});
}));
app.delete('/api/tasks/:id', auth, adminOnly, asyncRoute(async (req,res) => {
  const [r] = await pool.execute('DELETE FROM tasks WHERE id=?',[req.params.id]);
  if (!r.affectedRows) return res.status(404).json({message:'Task not found.'});
  res.json({message:'Task deleted.'});
}));

// Submission / approval workflow
app.get('/api/submissions', auth, asyncRoute(async (_req,res) => {
  const [rows] = await pool.query(`SELECT s.*,t.title task_title,p.project_name,u.name submitted_by_name
    FROM submissions s JOIN tasks t ON t.id=s.task_id JOIN projects p ON p.id=t.project_id
    JOIN users u ON u.id=s.submitted_by ORDER BY s.submitted_at DESC`);
  res.json(rows);
}));
app.post('/api/submissions', auth, asyncRoute(async (req,res) => {
  const {task_id,title,description,file_url} = req.body;
  if (!task_id || !title) return res.status(400).json({message:'Task and submission title are required.'});
  const [r] = await pool.execute(`INSERT INTO submissions (task_id,submitted_by,title,description,file_url)
    VALUES (?,?,?,?,?)`,[task_id,req.user.id,title,description||null,file_url||null]);
  await pool.execute("UPDATE tasks SET status='review' WHERE id=?",[task_id]);
  await logAction(req.user.id,'Work submitted',title);
  res.status(201).json({id:r.insertId,message:'Submission sent for review.'});
}));
app.post('/api/submissions/:id/review', auth, asyncRoute(async (req,res) => {
  const {decision,feedback} = req.body;
  if (!['approved','changes_requested'].includes(decision)) return res.status(400).json({message:'Invalid review decision.'});
  const [[sub]] = await pool.execute('SELECT id,task_id FROM submissions WHERE id=?',[req.params.id]);
  if (!sub) return res.status(404).json({message:'Submission not found.'});
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute('INSERT INTO reviews (submission_id,reviewer_id,decision,feedback) VALUES (?,?,?,?)',
      [sub.id,req.user.id,decision,feedback||null]);
    await conn.execute('UPDATE submissions SET status=? WHERE id=?',[decision,sub.id]);
    await conn.execute('UPDATE tasks SET status=? WHERE id=?',[decision==='approved'?'completed':'in_progress',sub.task_id]);
    await conn.commit();
  } catch(e) { await conn.rollback(); throw e; }
  finally { conn.release(); }
  await logAction(req.user.id,decision==='approved'?'Submission approved':'Changes requested',feedback||`Submission #${sub.id}`);
  res.json({message:'Review recorded.'});
}));

app.get('/api/activity', auth, asyncRoute(async (_req,res) => {
  const [rows] = await pool.query(`SELECT a.*,u.name user_name FROM activity_logs a
    LEFT JOIN users u ON u.id=a.user_id ORDER BY a.created_at DESC LIMIT 100`);
  res.json(rows);
}));

app.use((err,_req,res,_next) => {
  console.error(err);
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({message:'That email or record already exists.'});
  if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({message:'Please select an existing related record.'});
  res.status(500).json({message:'Server error. Check the backend terminal and database connection.'});
});
app.listen(PORT, () => console.log(`ClientSphere API running at http://localhost:${PORT}`));
