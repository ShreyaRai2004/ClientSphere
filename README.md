# ClientSphere — Client & Project Management System

<p align="center">

  **A role-based platform for managing clients, projects, tasks, and team workflows.**

  Built with React, Node.js, Express.js, and MySQL.

</p>

<p align="center">

  ![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
  ![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?logo=javascript&logoColor=black)
  ![Node.js](https://img.shields.io/badge/Node.js-Runtime-339933?logo=node.js&logoColor=white)
  ![Express](https://img.shields.io/badge/Express.js-Backend-000000?logo=express&logoColor=white)
  ![MySQL](https://img.shields.io/badge/MySQL-Database-4479A1?logo=mysql&logoColor=white)
  ![JWT](https://img.shields.io/badge/Auth-JWT-black?logo=jsonwebtokens)

</p>

---

## Overview

**ClientSphere** is a full-stack client and project management application designed to organize business operations through a centralized workspace.

It provides a structured environment where administrators manage users and organizational activities, managers coordinate projects and review employee submissions, and employees access their assigned work.

Instead of managing project information across disconnected tools, ClientSphere brings client records, project tracking, task assignments, and approval workflows into one application.

The application follows a role-based access approach to ensure that users interact with features according to their responsibilities.

## Key Features

### 1. Role-Based Access Control

ClientSphere supports three user roles:

| Role | Responsibilities |
|---|---|
| Admin | Manage users, clients, projects, tasks, and overall workspace activities |
| Manager | Manage assigned projects, coordinate tasks, and review employee submissions |
| Employee | View assigned projects and tasks, update task progress, and submit completed work |

- User accounts are managed by the administrator.
- Login is authenticated using JWT.
- Passwords are protected using bcrypt hashing.
- Restricted operations are handled according to user roles.

### 2. Client Management

- Maintain centralized client information.
- Organize client records within the workspace.
- Associate projects with relevant clients.

### 3. Project Management

- Create and manage projects.
- Organize project information and assignments.
- Associate managers with projects.
- Track project-related activities.

### 4. Task Management

- Create and assign tasks.
- Organize work by project.
- Track task progress through status updates.
- Allow employees to access their assigned tasks.

### 5. Work Submission & Approval

- Employees can submit their completed work.
- Managers and administrators can review submissions.
- Reviewers can approve submissions or request changes.
- Employees can respond to requested changes.

### 6. Dashboard & User Interface

- Role-oriented application views.
- Centralized navigation.
- Organized workspace for project and task operations.
- Responsive interface styling.

---

## Application Workflow

```mermaid
flowchart TD
    A[User Login] --> B{Verify Role}
    B -->|Admin| C[Admin Dashboard]
    B -->|Manager| D[Manager Dashboard]
    B -->|Employee| E[Employee Dashboard]

    C --> F[Manage Users and Clients]
    C --> G[Manage Projects and Tasks]
    C --> H[Review Submissions]

    D --> I[Manage Assigned Projects]
    D --> J[Assign and Track Tasks]
    D --> K[Review Employee Work]

    E --> L[View Assigned Projects]
    E --> M[Update Task Progress]
    E --> N[Submit Completed Work]

    N --> O[Approval Workflow]
    O --> K
    K --> P[Approve or Request Changes]
```

## System Architecture

ClientSphere follows a frontend-backend-database architecture.

```mermaid
flowchart TD
    A[React Frontend] -->|HTTP Requests| B[Express REST API]
    B --> C[Authentication and Authorization]
    C --> D[Business Logic]
    D --> E[(MySQL Database)]
    E --> D
    D --> B
    B -->|JSON Responses| A
```

**Frontend — React**

Responsible for the user interface, navigation, dashboards, forms, and interaction with backend APIs.

**Backend — Node.js & Express.js**

Handles API requests, authentication, authorization, application logic, and database operations.

**Database — MySQL**

Stores application information, including users, clients, projects, tasks, and work submissions.

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, JavaScript, HTML5, CSS3 |
| Backend | Node.js, Express.js |
| Database | MySQL |
| Authentication | JSON Web Tokens (JWT) |
| Password Security | bcrypt |
| API Communication | REST API, JSON |
| Development Tools | Visual Studio Code, MySQL Workbench, npm |
| Version Control | Git, GitHub |

## Project Structure

```text
ClientSphere/
│
├── backend/
│   ├── scripts/
│   │   └── seed.js
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   └── server.js
│
├── database/
│   ├── schema.sql
│   └── relationships.md
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── api.js
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── index.html
│   ├── package.json
│   └── package-lock.json
│
├── .gitignore
└── README.md
```

## Database Design

ClientSphere uses MySQL as its relational database.

The database is designed to organize the application's main entities and their relationships.

Core data areas include:

- **Users:** User accounts, roles, and authentication-related information.
- **Clients:** Client records and associated information.
- **Projects:** Project details and manager assignments.
- **Tasks:** Task information, assignments, and progress.
- **Submissions:** Employee work submitted for review.

The database schema is available in:

`database/schema.sql`

Additional relationship documentation:

`database/relationships.md`

## Getting Started

Follow these steps to run ClientSphere locally.

### Prerequisites

Make sure the following are installed:

- Node.js and npm
- MySQL Server
- MySQL Workbench (recommended)
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/ShreyaRai2004/ClientSphere.git
cd ClientSphere
```

### 2. Configure the Database

1. Start your MySQL server.
2. Create a database named `clientsphere`.
3. Open `database/schema.sql` in MySQL Workbench.
4. Execute the schema script on a fresh database.

**Important:** The schema script contains table recreation commands. Use it only for initial database setup or on a fresh database. Do not rerun it on a database containing information you want to preserve.

### 3. Configure Backend Environment Variables

Navigate to the backend directory:

```bash
cd backend
```

Create a `.env` file using `.env.example` as a reference.

Configure the following variables:

```env
PORT=5000

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=clientsphere

JWT_SECRET=your_private_secret_key

CLIENT_URL=http://localhost:5173
```

Replace the database port and password with your local MySQL configuration.

Keep `.env` private. Never commit database passwords or secret keys to GitHub.

### 4. Install Backend Dependencies

```bash
npm install
```

Start the backend:

```bash
npm run dev
```

The API runs at:

`http://localhost:5000`

### 5. Install Frontend Dependencies

Open another terminal:

```bash
cd frontend
npm install
```

Start the frontend:

```bash
npm run dev
```

Open the local URL displayed by Vite, normally:

`http://localhost:5173`

## Authentication & Security

The application incorporates the following security-related implementation features:

- JWT-based authentication.
- Password hashing with bcrypt.
- Role-aware application access.
- Environment-based configuration for sensitive credentials.
- Separation of frontend and backend responsibilities.

**Note:** This project is developed as a portfolio application. Production deployment would require additional security hardening, comprehensive authorization testing, and deployment configuration.

## Future Enhancements

Potential improvements include:

- Real-time notifications for task updates and approvals.
- Project activity logs and audit history.
- Advanced analytics and project performance reports.
- File attachments and document management.
- Email notifications and reminders.
- Cloud deployment and automated testing.

## What This Project Demonstrates

ClientSphere demonstrates practical full-stack development concepts, including:

- Building a frontend using React.
- Developing REST APIs using Node.js and Express.js.
- Integrating a relational MySQL database.
- Implementing authentication and role-aware workflows.
- Managing application state and API communication.
- Structuring a multi-role business application.

## Author

**Shreya S. Rai**

