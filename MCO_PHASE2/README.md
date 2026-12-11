# AnimoMeet

**CSSECDV – Secure Web Application Development**  
**Project:** Defense-in-Depth Web Application with RBAC & Audit Logging  
**Institution:** De La Salle University | Group 9

## Project Overview

AnimoMeet is a community-based discussion platform for De La Salle University students. Users can create accounts, participate in academic communities, publish posts, comment, and reply to other users.

The project applies defense-in-depth principles to mitigate common web application vulnerabilities, including broken access control, injection, and cross-site scripting (XSS). It uses an MVC-inspired architecture with server-side authorization, resource ownership checks, input validation, and session security.

**Deployment:** Local academic demonstration. A public deployment link has not yet been provided.

## Table of Contents

- [Project Overview](#project-overview)
- [Application Features](#application-features)
- [Technology Stack](#technology-stack)
- [Role-Based Access Control (RBAC) Matrix](#role-based-access-control-rbac-matrix)
- [Security Implementation](#security-implementation)
- [Prerequisites](#prerequisites)
- [Installation and Setup](#installation-and-setup)
- [Database Configuration](#database-configuration)
- [Database Seeding and Test Accounts](#database-seeding-and-test-accounts)
- [Project Structure](#project-structure)
- [Available Commands](#available-commands)
- [Automated Testing](#automated-testing)
- [Troubleshooting](#troubleshooting)
- [Git and Collaboration Guidelines](#git-and-collaboration-guidelines)
- [Development Limitations](#development-limitations)
- [Development Status](#development-status)
- [Project Documentation](#project-documentation)
- [Authors](#authors)

---

## Application Features

- User registration, authentication, and password hashing
- Profile viewing and editing
- Academic community browsing and exploration
- Post creation and individual post viewing
- Comments and nested replies
- Trending posts
- Session-based authentication

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | Handlebars (express-handlebars), HTML, CSS, JavaScript |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Security and configuration | bcrypt, express-session, dotenv, Helmet, Sharp |

The active application is located in `MCO_PHASE2`.

---

## Role-Based Access Control (RBAC) Matrix

| Role | Provisioning | Permissions |
| --- | --- | --- |
| Admin | Pre-provisioned or administrator-created (project design) | Account management, role assignment, community assignment, account banning, and moderation across all communities. |
| Moderator (Role A) | Created by an administrator (project design) | Student privileges and content moderation within assigned communities. |
| Student (Role B) | Public self-registration | Participate in communities and manage personally owned content. |

Public registration is restricted to Student accounts. Authorization is enforced through reusable backend middleware and controller-level permission checks.

The original project design also specifies administrator-only, read-only audit log access and scoped account management for Role A. The detailed implementation notes do not confirm these capabilities; verify them against the application before marking them complete.

---

## Security Implementation

AnimoMeet implements multiple security controls to protect user accounts, restrict unauthorized operations, and validate incoming application data.

### Authentication and Password Security

- Passwords are hashed using bcrypt with a salt and a cost factor of 12.
- Passwords must contain at least 12 characters, including uppercase letters, lowercase letters, numbers, and special characters.
- Password history prevents users from reusing previous passwords.
- A minimum password age of 24 hours is enforced.
- Accounts are temporarily locked after five consecutive unsuccessful login attempts.
- Login rate limiting provides additional protection against excessive authentication requests.
- Users can recover their accounts through configured security questions.
- Previous successful and unsuccessful login activity is recorded.

### Session Management

- Sessions use HTTP-only cookies.
- SameSite cookie protection is enabled.
- Session cookies have a 30-minute inactivity expiration period.
- Session identifiers are regenerated upon successful authentication.
- Sessions are destroyed when users log out.
- Account security changes invalidate existing sessions through session versioning.

### Resource Ownership

Users may edit their own posts and comments. Deletion of another user's content is restricted to Administrators and Moderators with the appropriate community assignment.

Authorization is enforced on the server regardless of whether action buttons are visible on the frontend.

### Input Validation and Security Hardening

- Server-side input type, format, and length validation.
- Explicit selection of permitted database update fields.
- Rejection of suspicious MongoDB operator keys.
- HTTP security headers through Helmet.
- Session-based CSRF token validation.
- Image upload validation through Sharp.
- Randomly generated filenames for uploaded images.
- Maximum upload size of 5 MB.
- Image uploads restricted to JPEG, PNG, and WebP.

### Audit Logging

Previous successful and unsuccessful login activity is recorded. The project design calls for timestamped audit logs covering authentication, privilege changes, CRUD actions, and unauthorized access attempts. Full coverage, immutability, and administrator-only log viewing remain unverified in the supplied documentation.

---

## Prerequisites

Before running the application, make sure the following software is installed:

- Node.js (version 24 LTS recommended)
- npm
- MongoDB Community Server
- Git

Optional:

- MongoDB Compass
- Visual Studio Code
- MongoDB Shell (mongosh)

## Installation and Setup

### 1. Clone the Repository

Clone the group's GitHub repository to your local machine.

Navigate to the active application directory:

```bash
cd CSSECDV-Group9-WebApp/MCO_PHASE2
```

All subsequent commands must be executed inside MCO_PHASE2 unless otherwise specified.

### 2. Install Dependencies

```bash
npm ci
```

This installs the dependencies recorded in package-lock.json.

Do not manually copy another member's node_modules folder.

### 3. Configure Environment Variables

The application requires a local .env file.

A template named .env.example is provided in the repository.

For macOS or Linux:

```bash
cp .env.example .env
```

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Alternatively, manually create a file named .env inside the MCO_PHASE2 directory.

The .env file should contain the following:

```env
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/AnimoMeetDB
SESSION_SECRET=YOUR_GENERATED_SECRET
```

### 4. Generate a Session Secret

Run the following command:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the generated value and replace YOUR_GENERATED_SECRET inside your .env file.

Each group member should generate their own session secret.

IMPORTANT:

- Do not commit the .env file to GitHub.
- Do not share your session secret.
- Do not hardcode secrets inside the source code.
- Only .env.example should be committed.

### 5. Start MongoDB

MongoDB must be installed and running before starting the application.

#### macOS

If MongoDB Community Server has not been installed, install it using Homebrew:

```bash
brew tap mongodb/brew
brew install mongodb-community@8.0
```

Start the MongoDB service:

```bash
brew services start mongodb-community@8.0
```

Check whether MongoDB is running:

```bash
brew services list
```

#### Windows

Install MongoDB Community Server from:

https://www.mongodb.com/try/download/community

During installation, select the option to install MongoDB as a Windows service.

To start MongoDB:

1. Press Windows + R.
2. Enter services.msc.
3. Locate the MongoDB Server service.
4. Right-click the service and select Start.

Alternatively, open PowerShell as Administrator and run:

```powershell
Start-Service MongoDB
```

The service name may vary depending on your installation.

### 6. Run the Application

For normal execution:

```bash
npm start
```

For development with automatic server restarting:

```bash
npm run dev
```

Only run one instance of the application at a time.

Expected terminal output:

```text
Connected to MongoDB.
Listening to port 3000
```

Open the following URL in your browser:

http://localhost:3000

---

## Database Configuration

AnimoMeet uses MongoDB as its database.

Default connection URI:

```text
mongodb://127.0.0.1:27017/AnimoMeetDB
```

Default database name:

```text
AnimoMeetDB
```

The application initializes the default academic communities when the communities collection is empty.

Each group member runs an independent local MongoDB database.

Accounts, posts, comments, and other records created by one member will not automatically appear in another member's database.

### Database Collections

| Collection | Purpose |
|---|---|
| users | User account and profile information |
| posts | Community discussion posts |
| comments | Comments and nested replies |
| communities | Academic communities |

### MongoDB Compass

MongoDB Compass can be used to view and manage database records through a graphical interface.

To connect:

1. Open MongoDB Compass.
2. Create a new connection.
3. Enter mongodb://127.0.0.1:27017.
4. Click Connect.
5. Select AnimoMeetDB.

The database may only appear after records have been created.

### MongoDB Shell

To access the database through the terminal:

```bash
mongosh
```

Select the application database:

```javascript
use AnimoMeetDB
```

View the available collections:

```javascript
show collections
```

View registered users without their password hashes:

```javascript
db.users.find({}, { password: 0 })
```

View posts:

```javascript
db.posts.find()
```

View comments:

```javascript
db.comments.find()
```

Do not expose sensitive account information in screenshots, logs, or shared documents.

---

## Database Seeding and Test Accounts

To initialize demonstration accounts and sample posts:

```bash
npm run seed
```

The seed script preserves existing accounts and avoids intentionally duplicating demonstration records.

Newly seeded demonstration accounts:

| Email | Role |
|---|---|
| admin@example.com | Admin |
| moderator@example.com | Moderator |
| student1@example.com | Student |
| student2@example.com | Student |

Initial password for newly seeded accounts: `AnimoMeet123!` These credentials are intended exclusively for local development and academic demonstration. Existing accounts retain their original passwords.

---

## Project Structure

```text
CSSECDV-Group9-WebApp/
├── MCO_PHASE1/
├── MCO_PHASE2/
│   ├── controllers/
│   ├── models/
│   │   ├── User.js
│   │   ├── Post.js
│   │   ├── Comment.js
│   │   └── Community.js
│   ├── public/
│   │   ├── css/
│   │   ├── js/
│   │   └── pictures/
│   ├── views/
│   │   ├── main/
│   │   └── partials/
│   ├── test_scripts/
│   ├── .env
│   ├── .env.example
│   ├── .gitignore
│   ├── app.js
│   ├── package.json
│   └── package-lock.json
└── README.md
```

MCO_PHASE2 contains the active backend and Handlebars frontend.

The separate React frontend is not required to run the active application.

The project structure is subject to change during MVC refactoring.

---

## Available Commands

| Command | Description |
|---|---|
| npm ci | Install locked dependencies |
| npm start | Start the application |
| npm run dev | Start the application in watch mode |
| npm audit | Check for known dependency vulnerabilities |
| npm outdated | Check for outdated dependencies |
| npm test | Run configured automated tests |
| node --check app.js | Check JavaScript syntax |

Automated backend test coverage is currently under development.

---

## Automated Testing

Run the automated security tests using:

```bash
npm test
```

The tests cover password validation, password hashing, password history, minimum password age, role-based authorization, resource ownership, NoSQL injection rejection, and CSRF protection.

Database-dependent authorization and complete application workflows are additionally verified through manual regression testing.

---

### Missing Session Secret

Example error:

```text
SESSION_SECRET is missing or too short.
```

Make sure that:

- A .env file exists inside MCO_PHASE2.
- SESSION_SECRET is configured.
- The secret was generated using the provided command.
- The application is being run from MCO_PHASE2.

### Changes Are Not Appearing

If using npm start, restart the application after modifying backend files.

Alternatively, use:

```bash
npm run dev
```

For CSS and frontend JavaScript changes, perform a hard refresh in your browser.

macOS:

Command + Shift + R Windows:

Ctrl + Shift + R

---

## Git and Collaboration Guidelines

Before starting development, retrieve the latest changes:

```bash
git pull
```

Create a feature branch for your assigned task:

```bash
git switch -c feature/your-feature-name
```

After completing and testing your changes:

```bash
git add .
git commit -m "Describe your changes"
git push -u origin feature/your-feature-name
```

Submit a pull request for review before merging changes into the shared development branch.

### Files That Must Not Be Committed

- .env
- node_modules/
- Sensitive credentials
- Session secrets
- Personal database backups
- Application logs containing sensitive information
- Generated test files containing personal information

Always commit package.json and package-lock.json when making dependency changes.

## Development Status

The application is undergoing backend restructuring and security hardening as part of the CSSECDV project.

The team is retaining the Express.js, Mongoose, and Handlebars technology stack while improving the MVC architecture, authentication, authorization, input validation, and overall application security.

---

## Project Documentation

- Architecture and threat model diagram: *To be added.*
- Project timeline: *To be added.*
- Task tracker: *To be added.*
- Lessons learned: *To be added.*
- References: *To be added.*

---

## Authors

**Group 9 Members**

- Evangelista, Aiella Reigne
- Ross, Isabella
- Vale, Luis

De La Salle University
