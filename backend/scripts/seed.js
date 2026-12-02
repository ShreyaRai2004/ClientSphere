import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';

const db = await mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'clientsphere'
});

const hash = await bcrypt.hash('Admin@123', 12);
await db.execute(
  `INSERT INTO users (name,email,password_hash,role)
   VALUES (?,?,?,'admin')
   ON DUPLICATE KEY UPDATE name=VALUES(name), password_hash=VALUES(password_hash), role='admin'`,
  ['ClientSphere Admin','admin@clientsphere.local',hash]
);
const [[admin]] = await db.query("SELECT id FROM users WHERE email='admin@clientsphere.local'");

const users = [
  ['Maya Fernandes','maya@clientsphere.local','manager'],
  ['Arjun Nair','arjun@clientsphere.local','employee'],
  ['Sara Thomas','sara@clientsphere.local','employee'],
  ['Neil Joseph','neil@clientsphere.local','employee']
];
for (const [name,email,role] of users) {
  const pw = await bcrypt.hash('Demo@123', 10);
  await db.execute(
    `INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)
     ON DUPLICATE KEY UPDATE name=VALUES(name), role=VALUES(role)`,
    [name,email,pw,role]
  );
}
const [[manager]] = await db.query("SELECT id FROM users WHERE email='maya@clientsphere.local'");
const [[emp1]] = await db.query("SELECT id FROM users WHERE email='arjun@clientsphere.local'");
const [[emp2]] = await db.query("SELECT id FROM users WHERE email='sara@clientsphere.local'");
const [[emp3]] = await db.query("SELECT id FROM users WHERE email='neil@clientsphere.local'");

const [[clientCount]] = await db.query('SELECT COUNT(*) AS n FROM clients');
if (clientCount.n) {
  const [clients] = await db.query('SELECT id FROM clients ORDER BY id');
  const existing = await db.query('SELECT COUNT(*) AS n FROM projects');
  if (existing[0][0].n === 0) {
    const projects = [
      [clients[0].id,'Northstar Customer Portal','A self-service portal for enterprise customers.','active','high','2026-11-01','2027-01-15',admin.id],
      [clients[1].id,'BluePeak Appointment System','Appointment scheduling and patient communication.','active','high','2026-10-15','2027-02-10',admin.id],
      [clients[2].id,'Vertex Inventory Insights','Inventory visibility and reporting dashboard.','planning','medium','2026-12-01','2027-03-20',admin.id],
      [clients[3].id,'GreenGrid Operations Hub','Internal operations and asset monitoring portal.','on_hold','low','2026-09-01','2027-01-30',admin.id],
      [clients[4].id,'Summit Course Workspace','Course and learner management workspace.','completed','medium','2026-07-01','2026-10-30',admin.id]
    ];
    for (const p of projects) await db.execute(
      `INSERT INTO projects (client_id,project_name,description,status,priority,start_date,due_date,created_by)
       VALUES (?,?,?,?,?,?,?,?)`, p
    );
    const [ps] = await db.query('SELECT id FROM projects ORDER BY id');
    const tasks = [
      [ps[0].id,emp1.id,'Design responsive dashboard','Create the core dashboard layout.','completed','high','2026-12-05'],
      [ps[0].id,emp2.id,'Implement client directory','Build searchable client directory.','in_progress','medium','2026-12-10'],
      [ps[0].id,emp3.id,'API integration tests','Verify portal endpoints and error cases.','review','high','2026-12-08'],
      [ps[1].id,emp1.id,'Appointment calendar UI','Create calendar and booking views.','in_progress','high','2026-12-18'],
      [ps[1].id,emp2.id,'Notification preferences','Add user notification settings.','todo','medium','2026-12-22'],
      [ps[2].id,emp3.id,'Data model design','Define inventory entities and relationships.','todo','medium','2027-01-05'],
      [ps[3].id,emp1.id,'Review deployment checklist','Validate the release readiness checklist.','todo','low','2027-01-12'],
      [ps[4].id,emp2.id,'Finalize course workspace','Complete final acceptance updates.','completed','medium','2026-10-25']
    ];
    for (const t of tasks) await db.execute(
      `INSERT INTO tasks (project_id,assigned_to,title,description,status,priority,due_date)
       VALUES (?,?,?,?,?,?,?)`, t
    );
    const [ts] = await db.query("SELECT id,assigned_to FROM tasks WHERE status='review' LIMIT 1");
    if (ts.length) {
      const [sub] = await db.execute(
        `INSERT INTO submissions (task_id,submitted_by,title,description,status)
         VALUES (?,?,?,'Ready for review','pending')`,
        [ts[0].id,ts[0].assigned_to,'API integration test results']
      );
    }
  }
}
await db.execute(
  `INSERT INTO activity_logs (user_id,action,details) VALUES (?,?,?)`,
  [admin.id,'Workspace initialized','ClientSphere demo workspace and sample data are ready.']
);
console.log('Seed complete. Admin: admin@clientsphere.local / Admin@123');
await db.end();
