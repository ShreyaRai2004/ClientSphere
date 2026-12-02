# ClientSphere
### Client & Project Operations Management Platform

ClientSphere is a full-stack web application designed to simplify client and project management for teams. It provides a centralized workspace to organize client information, manage projects, coordinate tasks, and track project activities.

The platform focuses on improving team coordination, maintaining project visibility, and creating a structured workflow for managing client-related operations.

## Overview

Managing multiple clients and projects can become difficult when information, tasks, and updates are spread across different platforms. ClientSphere addresses this by bringing essential project operations into one centralized application.

It is designed around role-based workflows where administrators manage clients and projects, managers coordinate tasks, and employees handle assigned work and deliverables.

## Features

- **Client Management** – Maintain and organize client information in one place.
- **Project Management** – Create and manage projects associated with clients.
- **Task Assignment** – Organize project work by assigning tasks to team members.
- **Progress Tracking** – Monitor task and project progress through status updates.
- **Deliverable Management** – Structure the submission and review of project deliverables.
- **Review & Feedback** – Support a review process with approval and revision feedback.
- **Dashboard** – Provide a centralized overview of project activities and progress.
- **Role-Based Access** – Structure application access around Admin, Manager, and Employee responsibilities.

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, JavaScript, HTML5, CSS3 |
| Backend | Node.js, Express.js |
| Database | MySQL |
| Authentication | JSON Web Tokens (JWT), bcrypt |
| Version Control | Git, GitHub |

## Application Architecture

ClientSphere follows a client-server architecture.

```text
       React Frontend
             |
             | HTTP Requests
             |
       Express REST API
             |
             | Database Queries
             |
          MySQL
```

- **Frontend:** Provides the user interface and handles user interactions.
- **Backend:** Handles application logic and API requests.
- **Database:** Uses a relational database structure to organize application data.
- **Authentication:** Uses JWT-based authentication and password hashing as part of the application design.

## Database Design

MySQL is used as the relational database to organize application data. The database is designed around the platform's core entities, including:

- Users
- Clients
- Projects
- Tasks
- Deliverables
- Reviews

## Getting Started

### Prerequisites

- Node.js
- npm
- MySQL
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/ShreyaRai2004/ClientSphere.git
cd ClientSphere
```

Install frontend dependencies:

```bash
cd frontend
npm install
npm run dev
```

Install backend dependencies in a separate terminal:

```bash
cd backend
npm install
npm run dev
```

## Project Objective

ClientSphere was developed to explore full-stack web application development using JavaScript and a relational database. It brings together frontend development, backend API design, database concepts, and structured project workflows in a single application.

## Author

**Shreya S Rai**

[GitHub](https://github.com/ShreyaRai2004)
