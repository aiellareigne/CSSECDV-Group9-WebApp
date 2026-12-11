# CSSECDV - Secure Web Application Development
**Project:** Defense-in-Depth Web Application with RBAC & Audit Logging  
**Group 9 Members:**
- Evangelista, Aiella Reigne
- Ross, Isabella
- Vale, Luis

---

## Table of Contents
- [Project Overview](#project-overview)
- [Role-Based Access Control (RBAC) Matrix](#role-based-access-control-rbac-matrix)
- [The Tech Stack](#the-tech-stack)
- [Security Concepts Implemented](#security-concepts-implemented)
- [Development Documentation](#development-documentation)
- [Prerequisites](#prerequisites)
- [Installation and Setup](#installation-and-setup)
- [Database Configuration](#database-configuration)
- [Application Features](#application-features)
- [Project Structure](#project-structure)
- [Available Commands](#available-commands)
- [Security Implementation](#security-implementation)
- [Troubleshooting](#troubleshooting)
- [Git and Collaboration Guidelines](#git-and-collaboration-guidelines)
- [Development Status](#development-status)
- [Authors](#authors)

---

## Project Overview
This project focuses on enhancing the security posture of a web application by implementing industry-standard defensive controls across both the frontend and backend. Built to mitigate common OWASP Top 10 vulnerabilities—specifically Broken Access Control, NoSQL Injection, and Cross-Site Scripting (XSS)—the system pairs strict server-side authorization and ownership checks with real-time event monitoring to ensure full accountability and data integrity.

AnimoMeet is a community-based discussion platform designed for De La Salle University students. Users can create accounts,
participate in academic communities, publish posts, comment,reply to comments, and interact with other users.

This project is developed by Group 9 for CSSECDV.

---

## Role-Based Access Control (RBAC) Matrix
The application enforces strict privilege separation across three distinct user roles via reusable backend middleware (`requireRole`, `canEditContent`, `canDeleteContent`, `canModerateCommunity`) and controller-level permission checks:

| Role | Registration / Provisioning | Account Management | Domain CRUD Operations | Audit Logs |
| :--- | :--- | :--- | :--- | :--- |
| **Administrator** (`Admin`) | Pre-provisioned / Seeded | Manages user accounts, assigns roles (`Admin`, `Moderator`, `Student`), assigns moderated communities, and bans/unbans users | Full moderation (delete posts/comments) across all communities; cannot edit another user's post/comment text | **Exclusive read-only access** to view and filter system-wide logs (`/admin/logs`) |
| **Moderator** (`Moderator`) | Assigned by Administrator | Manages own profile and password | Student privileges plus content deletion and Student banning strictly within **assigned communities** (`/mod`) | No access |
| **Student** (`Student`) | Self-registers via public portal | Manages own profile, password, and security recovery question | Creates posts/comments; edits or deletes **strictly own content** | No access |

---

## The Tech Stack
- Node.js
- Express.js
- Handlebars (express-handlebars)
- MongoDB
- Mongoose
- HTML, CSS, and JavaScript
- bcrypt
- express-session
- dotenv

---

## Security Concepts Implemented
- **Secure Authentication & Session Management:** Strong password hashing (`bcrypt`, cost factor 12), secure session cookies (`HttpOnly`, `SameSite=Lax`, rolling 30-minute timeout), and multi-tier brute-force rate limiting.
- **Role-Based Access Control (RBAC) & Ownership Checks:** Server-side middleware (`requireRole`, `canEditContent`, `canDeleteContent`, `canModerateCommunity`) verifying role permissions and resource ownership to prevent Insecure Direct Object References (IDOR).
- **Strict Input Validation & NoSQL Injection Prevention:** Schema-based input validation, explicit field allowlisting, and recursive filtering of `$` operators, `.` paths, and prototype pollution keys (`__proto__`, `constructor`).
- **Cross-Site Scripting (XSS) & CSRF Prevention:** Handlebars auto-escaping (`{{...}}`), Content Security Policy (CSP) headers via Helmet, `sharp` WebP image re-encoding, and constant-time CSRF token validation (`crypto.timingSafeEqual`).
- **Safe Error Handling:** Generic user-facing error pages that prevent stack trace or database schema leakage while logging diagnostics internally.
- **Comprehensive Audit Logging:** Immutable, append-only logging of authentication events, privilege changes, moderation actions, and unauthorized access attempts.

---

## Development Documentation

The application follows an MVC-inspired architecture.
The active application is located in MCO_PHASE2.

---

## Prerequisites

Before running the application, make sure the following
software is installed:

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

All subsequent commands must be executed inside MCO_PHASE2
unless otherwise specified.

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

Alternatively, manually create a file named .env inside
the MCO_PHASE2 directory.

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

Copy the generated value and replace YOUR_GENERATED_SECRET
inside your .env file.

Each group member should generate their own session secret.

IMPORTANT:

- Do not commit the .env file to GitHub.
- Do not share your session secret.
- Do not hardcode secrets inside the source code.
- Only .env.example should be committed.

### 5. Start MongoDB

MongoDB must be installed and running before starting
the application.

#### macOS

If MongoDB Community Server has not been installed,
install it using Homebrew:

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

During installation, select the option to install MongoDB
as a Windows service.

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
AnimoMeet running at [http://127.0.0.1:3000](http://127.0.0.1:3000)
```

Open the following URL in your browser:

http://localhost:3000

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

The application initializes the default academic communities
when the communities collection is empty.

Each group member runs an independent local MongoDB database.

Accounts, posts, comments, and other records created by one
member will not automatically appear in another member's
database.

### Database Collections

| Collection | Purpose |
| :--- | :--- |
| `users` | User accounts, roles, password history, and security questions |
| `posts` | Community discussion posts and sanitized image attachment paths |
| `comments` | Comments and nested replies |
| `communities` | Academic communities |
| `auditlogs` | Immutable, append-only security and moderation audit trail |

### MongoDB Compass

MongoDB Compass can be used to view and manage database
records through a graphical interface.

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

Do not expose sensitive account information in screenshots,
logs, or shared documents.

## Application Features

- User registration
- User authentication
- Password hashing
- User profile viewing
- User profile editing
- Academic community browsing
- Post creation
- Individual post viewing
- Comment submission
- Nested comment replies
- Trending posts
- Community exploration
- Session-based authentication

## Project Structure

```text
CSSECDV-Group9-WebApp/
├── MCO_PHASE1/
├── MCO_PHASE2/
│   ├── config/
│   ├── controllers/
│   ├── docs/
│   ├── middleware/
│   ├── models/
│   │   ├── AuditLog.js
│   │   ├── Comment.js
│   │   ├── Community.js
│   │   ├── Post.js
│   │   └── User.js
│   ├── public/
│   │   ├── css/
│   │   ├── js/
│   │   ├── pictures/
│   │   └── uploads/
│   ├── routes/
│   ├── services/
│   ├── tests/
│   ├── utils/
│   ├── views/
│   │   ├── layouts/
│   │   ├── main/
│   │   └── partials/
│   ├── .env
│   ├── .env.example
│   ├── .gitignore
│   ├── app.js
│   ├── package.json
│   ├── package-lock.json
│   ├── seed.js
│   └── server.js
└── README.md
```

MCO_PHASE2 contains the active backend and Handlebars
frontend.

The separate React frontend is not required to run
the active application.

The project structure is subject to change during MVC
refactoring.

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

### Role-Based Access Control

The application supports three user roles:

| Role | Permissions |
|---|---|
| Student | Participate in communities and manage personally owned content. |
| Moderator | Student privileges and content moderation within assigned communities. |
| Admin | Account management, role assignment, community assignment, account banning, and moderation across all communities. |

Authorization is enforced through reusable backend middleware and controller-level permission checks. Public registration is restricted to Student accounts.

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

### Database Seeding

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

Initial password for newly seeded accounts: `AnimoMeet123!`

These credentials are intended exclusively for local development and academic demonstration. Existing accounts retain their original passwords.

### Automated Testing

Run the automated security tests using:

```bash
npm test
```

The tests cover password validation, password hashing, password history, minimum password age, role-based authorization, resource ownership, NoSQL injection rejection, and CSRF protection.

Database-dependent authorization and complete application workflows are additionally verified through manual regression testing.

### Development Limitations

This application is configured for local academic demonstration rather than production deployment.

- HTTPS enforcement is disabled for local HTTP development.
- Session storage and rate limiting use in-memory storage.
- Content Security Policy permits inline JavaScript for compatibility with existing frontend functionality.
- Uploaded images are stored locally and are publicly accessible through their generated URLs.
- Unused uploaded files are not automatically removed.
- Certain multi-document database operations are not transactional.

Additional hardening would be required before deploying the application to a production environment.

## Test Accounts and Database Seeding

The planned test accounts include:

- Admin
- Moderator
- Student

## Troubleshooting

### Port 3000 Is Already in Use

Example error:

```text
Error: listen EADDRINUSE: address already in use
127.0.0.1:3000
```

This means another server is already using port 3000.

First, ensure that you are not calling start() or
app.listen() multiple times inside app.js.

Stop any existing application instance using Ctrl + C.

For macOS:

```bash
lsof -iTCP:3000 -sTCP:LISTEN
```

Identify the process using the port.

If it is an old instance of AnimoMeet, terminate it:

```bash
kill <PID>
```

Replace <PID> with the actual process ID.

For Windows:

```cmd
netstat -ano | findstr :3000
```

Identify the process before terminating it.

If it is an old instance of AnimoMeet:

```cmd
taskkill /PID <PID>
```

Alternatively, change the PORT value in your .env file:

```env
PORT=3001
```

Then access:

http://localhost:3001

### MongoDB Connection Error

Example error:

```text
MongooseServerSelectionError
```

Possible causes:

- MongoDB is not running.
- MongoDB is not installed.
- The database URI is incorrect.
- The MongoDB service is using a different port.

Verify that MongoDB is running and that your .env contains
the correct MONGODB_URI.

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

### Missing Module Error

Example error:

```text
Error: Cannot find module
```

Install the project dependencies:

```bash
npm ci
```

### Handlebars Property Access Warning

Example error:

```text
Handlebars: Access has been denied to resolve the property
because it is not an own property of its parent.
```

This occurs when Mongoose documents are passed directly
into Handlebars templates.

Use .lean() for read-only database queries or .toObject()
when converting individual Mongoose documents.

Do not disable Handlebars prototype access protection.

### Changes Are Not Appearing

If using npm start, restart the application after modifying
backend files.

Alternatively, use:

```bash
npm run dev
```

For CSS and frontend JavaScript changes, perform a hard
refresh in your browser.

macOS:

Command + Shift + R

Windows:

Ctrl + Shift + R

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

Submit a pull request for review before merging changes
into the shared development branch.

### Files That Must Not Be Committed

- .env
- node_modules/
- Sensitive credentials
- Session secrets
- Personal database backups
- Application logs containing sensitive information
- Generated test files containing personal information

Always commit package.json and package-lock.json when
making dependency changes.

### Before Submitting a Pull Request

- Ensure the application starts successfully.
- Verify that existing functionality still works.
- Test the functionality you implemented.
- Check for dependency vulnerabilities.
- Ensure no credentials are included in your changes.
- Update documentation when necessary.

## Development Status

The application has completed MVC refactoring and defense-in-depth security hardening as part of the CSSECDV project.

The team is retaining the Express.js, Mongoose, and Handlebars technology stack while improving the MVC architecture, authentication, authorization, input validation, and overall application security.

## Authors

**Group 9 Members:**
- Evangelista, Aiella Reigne
- Ross, Isabella
- Vale, Luis

De La Salle University
