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
- [Website Deployment Link](#website-deployment-link)
- [Security Concepts Implemented](#security-concepts-implemented)
- [Project Timeline](#project-timeline)
- [Task Tracker](#task-tracker)
- [Development Documentation](#development-documentation)
- [Lessons Learned](#lessons-learned)
- [References](#references)

---

## Project Overview
This project focuses on enhancing the security posture of a web application by implementing industry-standard defensive controls across both the frontend and backend. Built to mitigate common OWASP Top 10 vulnerabilities—specifically Broken Access Control, SQL Injection (SQLi), and Cross-Site Scripting (XSS)—the system pairs strict server-side authorization and ownership checks with real-time event monitoring to ensure full accountability and data integrity.

---

## Role-Based Access Control (RBAC) Matrix
The application enforces strict privilege separation across three distinct user roles:

| Role | Registration / Provisioning | Account Management | Domain CRUD Operations | Audit Logs |
| :--- | :--- | :--- | :--- | :--- |
| **Administrator** | Pre-provisioned / Admin-created | Manages **Administrator** and **Role A** accounts; assigns user roles | System oversight | **Exclusive read-only access** to view and filter system-wide logs |
| **Role A** | Created by Administrator | Manages **Role B** accounts within an assigned operational scope | Performs domain-specific CRUD within assigned scope | No access |
| **Role B** | Self-registers via public portal | Manages own profile | Performs CRUD strictly restricted to **own records/transactions** | No access |

---

## The Tech Stack
* **[Add Frontend Framework]** *(e.g., React, Next.js, Vue, or Vanilla HTML/CSS/JS)*
* **[Add Backend Framework]** *(e.g., Node.js/Express, Django, Laravel, or Spring Boot)*
* **[Add Database]** *(e.g., PostgreSQL, MySQL, or MongoDB)*
* **[Add Security/Auth Libraries]** *(e.g., bcrypt/Argon2, JWT/express-session, Zod/Joi, Helmet)*

---

## Website Deployment Link
🔗 **Live Application:** [Insert Deployment URL Here] *(e.g., Render, Vercel, Railway, or AWS)*

---

## Security Concepts Implemented
* **Secure Authentication & Session Management:** Strong password hashing (Argon2/bcrypt), secure session cookies (`HttpOnly`, `Secure`, `SameSite`), and brute-force rate limiting.
* **Role-Based Access Control (RBAC) & Ownership Checks:** Server-side middleware verifying both role permissions and resource ownership on every API endpoint to prevent Insecure Direct Object References (IDOR).
* **Strict Input Validation & Parameterization:** Schema-based input validation on client and server, paired with parameterized queries/prepared statements to neutralize SQL Injection.
* **Cross-Site Scripting (XSS) Prevention:** Context-aware output encoding, input sanitization, and Content Security Policy (CSP) headers.
* **Safe Error Handling:** Generic user-facing error messages that prevent stack trace or database schema leakage, while logging detailed diagnostics internally.
* **Comprehensive Audit Logging:** Immutable, timestamped logging of authentication events, privilege changes, CRUD actions, and unauthorized access attempts.

---

## Development Documentation
* **[Architecture & Threat Model Diagram]:** *[Link or embed diagram showing request flow, RBAC checks, and audit logger]*
* **[Local Setup Instructions]:**
  ```bash
  # 1. Clone the repository
  git clone <repository-url>

  # 2. Install dependencies
  npm install

  # 3. Configure environment variables (.env)
  cp .env.example .env

  # 4. Run database migrations and start server
  npm run dev
