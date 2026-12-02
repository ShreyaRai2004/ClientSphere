# ClientSphere — Client & Project Operations Platform

A full-stack project operations dashboard built with React, JavaScript, Node.js, Express and MySQL.

## Features
- JWT login with role-aware navigation (Admin, Manager, Employee)
- Dashboard metrics and recent activity
- Client CRUD (create, read, update, delete)
- Project CRUD with client relationship and status/priority
- Task CRUD with project and assignee relationships
- Submission and review workflow (approve / request changes)
- Activity log
- MySQL schema with foreign keys, indexes and demo seed data

## Stack
- Frontend: React 18, Vite, React Router, Recharts, plain CSS
- Backend: Node.js, Express, mysql2, bcryptjs, jsonwebtoken
- Database: MySQL 8+

## Requirements
Install:
1. Node.js LTS (includes npm)
2. MySQL Community Server 8+
3. MySQL Workbench (recommended GUI)
4. VS Code (recommended editor)

## 1. Create the database
Open MySQL Workbench, connect to your local MySQL server, open `database/schema.sql`, and execute the complete script.
It creates the `clientsphere` database, tables, and realistic demo records.

The demo account is created by the backend seed script on first start:
- Email: `admin@clientsphere.local`
- Password: `Admin@123`

Change this password before using the app beyond a local demo.

## 2. Configure the backend
Open a terminal in `ClientSphere/backend`:

```bash
npm install
```

Copy `.env.example` to `.env`, then update the MySQL password and other settings:

```env
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=YOUR_MYSQL_PASSWORD
DB_NAME=clientsphere
JWT_SECRET=replace-this-with-a-long-random-secret
CLIENT_URL=http://localhost:5173
```

Start the API:

```bash
npm run dev
```

The API runs at `http://localhost:5000`.
Health check: `http://localhost:5000/api/health`

## 3. Start the frontend
Open a second terminal in `ClientSphere/frontend`:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

Login with the demo account above.

## 4. Useful commands
Backend:
- `npm run dev` — start with automatic reload
- `npm start` — start normally
- `npm run seed` — create/reset the demo admin account

Frontend:
- `npm run dev` — start development server
- `npm run build` — production build

## Database relationships
- One client has many projects.
- One project has many tasks.
- One user can be assigned many tasks.
- One task can have many submissions.
- One submission can have many reviews.
- Activity records can reference a user and a project.

## Notes
- Uploaded deliverables are represented by a URL or text description in this MVP; the workflow is implemented without requiring paid file storage.
- This is a portfolio/demo system. Use synthetic data only.
- Keep `.env` private. Never commit real database passwords or JWT secrets.
