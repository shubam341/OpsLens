# OpsLens — Engineering Incident & Service Health Management Platform

A full-stack MERN application designed to help engineering teams manage services, technical incidents, engineers, alerts, and service health through a centralized dashboard.

**Developed for the Frigga Cloud Labs Software Developer Intern Practical Assessment.**

> **Note:** Monitoring data in OpsLens is simulated. The application does not connect to real cloud infrastructure. All simulated metrics and monitoring alerts are identified as simulated data in the application.

---

## 1. Overview

OpsLens provides engineering teams with a centralized platform to monitor service health, report incidents, assign responsibilities, investigate problems, record resolutions, and maintain an activity history.

It combines service management, incident tracking, monitoring simulations, alert management, and analytics in one role-based application.

## 2. Problem Statement

Engineering teams often face challenges when managing service failures and technical incidents:

- Incident information is scattered across different communication channels.
- Ownership and responsibility are unclear.
- Investigation progress is difficult to track.
- Historical incident records are not always maintained.
- Teams lack a centralized view of service health.

## 3. Solution

OpsLens addresses these problems through a centralized incident and service health management platform.

It provides a structured incident lifecycle:

`Open → Investigating → Resolved`

Incidents can also be reopened when necessary. Engineers can add investigation notes, assign responsibilities, record resolution details, and review the complete activity timeline.

## 4. Features

### Authentication and Authorization
- JWT-based authentication.
- Password hashing using bcrypt.
- Role-based access control.
- Three roles: ADMIN, ENGINEER, and VIEWER.
- Public registration assigns the VIEWER role by default.
- Protected API routes and rate limiting.

### Service Management
- Create, view, update, and delete services.
- Search and filter services.
- Environment, category, and status filters.
- Pagination.
- Service health overview.
- Configurable alert thresholds.
- Associated incident tracking.
- Prevent deletion of services with unresolved incidents.

### Incident Management
- Create, view, update, and delete incidents.
- Assign incidents to engineers.
- Validated incident status transitions.
- Investigation notes.
- Mandatory resolution notes.
- Reopen resolved incidents.
- Complete incident timeline and activity history.
- Search, filtering, sorting, and pagination.
- Create incidents directly from alerts.

### Monitoring (Simulated)
- Run controlled monitoring simulations.
- Support different monitoring scenarios.
- View metric history and charts.
- Display service health and uptime information.
- Generate alerts based on configured thresholds.
- Prevent duplicate alerts for the same active condition.

### Alert Management
- View and search alerts.
- Filter alerts by status and other available criteria.
- View alert details.
- Acknowledge alerts.
- Link and unlink alerts to incidents.
- Unread alert indicator.

### Dashboard
- Service and incident statistics.
- Dashboard charts and visualizations.
- Aggregated information from MongoDB.
- Centralized overview of engineering operations.

### User Management
- Admin-only user management.
- Search and filter users.
- Update user roles.
- Activate and deactivate accounts.
- Protected user deletion.
- Last-admin protection.

### Activity Logs
- Track important user and system activities.
- Record authentication and application actions.
- Search, filter, and paginate activity records.

### User Experience
- Responsive user interface.
- Loading, empty, and error states.
- Toast notifications.
- Confirmation dialogs.
- Role-aware navigation and functionality.

## 5. Technologies Used

| Area | Technologies |
|---|---|
| Frontend | React 18, Vite, JavaScript |
| Styling | Tailwind CSS 3 |
| Routing | React Router |
| API Communication | Axios |
| Charts | Recharts |
| Icons | Lucide React |
| State Management | React Context API |
| Forms | React Hook Form |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs |
| Validation | express-validator |
| Security | Helmet, CORS, express-rate-limit |
| Logging | Morgan |
| Backend Testing | Jest, Supertest |
| Frontend Testing | Vitest, React Testing Library |

## 6. Application Architecture

OpsLens follows a client-server architecture.

- **Frontend:** React application responsible for the user interface and interactions.
- **Backend:** Express.js REST API responsible for business logic, authentication, validation, and authorization.
- **Database:** MongoDB stores users, services, incidents, alerts, monitoring metrics, and activity logs.

### Project Structure

```text
OpsLens/
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   └── tests/
│
├── server/
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── models/
│       ├── routes/
│       ├── services/
│       ├── validators/
│       ├── utils/
│       ├── scripts/
│       └── tests/
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API_DOCUMENTATION.md
│   ├── DATABASE_SCHEMA.md
│   ├── TESTING.md
│   ├── CODE0_USAGE.md
│   └── LIMITATIONS.md
│
├── screenshots/
├── docker-compose.yml
├── render.yaml
├── package.json
└── README.md
```

For additional details, see [Architecture Documentation](docs/ARCHITECTURE.md).

## 7. Database Design

The application uses MongoDB with Mongoose for database operations.

Main collections:

- User
- Service
- Incident
- Alert
- ActivityLog
- MonitoringMetric
- Counter (for generating incident and alert identifiers)

For details, see [Database Schema](docs/DATABASE_SCHEMA.md).

## 8. API Documentation

The backend provides REST APIs for:

- Authentication
- Service management
- Incident management
- Monitoring
- Alert management
- Dashboard statistics
- User management
- Activity logs

For endpoint details, see [API Documentation](docs/API_DOCUMENTATION.md).

## 9. Prerequisites

Before running the application, install:

- Node.js 18 or later.
- npm.
- MongoDB 6 or later, either locally or through MongoDB Atlas.

Docker is an optional alternative for running MongoDB.

## 10. Installation

Clone the repository:

```bash
git clone https://github.com/shubam341/OpsLens.git
cd OpsLens
```

Install dependencies:

```bash
npm run install:all
```

If required by the root development scripts, install root dependencies:

```bash
npm install
```

## 11. Environment Configuration

Create environment files from the provided examples.

**Windows PowerShell:**

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

**Linux/macOS:**

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Configure the backend environment variables in `server/.env`:

| Variable | Description |
|---|---|
| MONGO_URI | MongoDB connection string |
| JWT_SECRET | Secret used for signing JWTs |
| CLIENT_URL | Allowed frontend origin(s) |
| SEED_* | Development seed account configuration |

Example local MongoDB connection:

```env
MONGO_URI=mongodb://127.0.0.1:27017/opslens
```

Generate a secure JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Use your own secure credentials. Never commit `.env` files, passwords, or API secrets to GitHub.

## 12. MongoDB Setup

Choose one of the following options.

### Option A: Local MongoDB

Install MongoDB Community Edition and start the MongoDB service.

The default local connection is:

```text
mongodb://127.0.0.1:27017/opslens
```

### Option B: Docker

If Docker is installed and running:

```bash
docker run -d -p 27017:27017 --name opslens-mongo mongo:7
```

### Option C: MongoDB Atlas

1. Create a MongoDB Atlas account.
2. Create a cluster.
3. Configure a database user.
4. Configure network access.
5. Copy the MongoDB connection string.
6. Add the connection string to `MONGO_URI` in `server/.env`.

## 13. Seed Demo Data

After configuring MongoDB and the environment variables, run:

```bash
npm run seed
```

The seed script creates sample users, services, incidents, alerts, simulated monitoring metrics, and activity records.

Configure seed credentials through environment variables before running the script.

Use strong, unique passwords for demonstration accounts. Do not use development passwords for shared or public demonstrations.

## 14. Running the Application

Start the frontend and backend together:

```bash
npm run dev
```

Alternatively, run them separately:

**Backend:**

```bash
npm run dev:server
```

**Frontend:**

```bash
npm run dev:client
```

Default development URLs:

| Component | URL |
|---|---|
| React Frontend | http://localhost:5173 |
| Express Backend | http://localhost:5000 |

Open the frontend in your browser:

http://localhost:5173

The Vite development server proxies API requests under `/api` to the backend.

For a production-style build:

```bash
npm run build
npm start --prefix server
```

## 15. Application Workflow

A typical incident management workflow:

1. Log in with an authorized account.
2. Open the Dashboard to review service health and incident statistics.
3. Navigate to Services to view available services.
4. Create an incident and select its severity and affected service.
5. Assign the incident to an engineer.
6. Move the incident into the Investigating state.
7. Add investigation notes.
8. Resolve the incident with the required resolution notes.
9. Review the incident timeline and activity logs.
10. Use the Monitoring section to run a simulated scenario and review generated alerts.

## 16. Testing

The project includes backend and frontend test suites.

**Run backend tests:**

```bash
npm run test:server
```

**Run frontend tests:**

```bash
npm run test:client
```

**Run the backend end-to-end workflow check:**

```bash
npm run e2e --prefix server
```

Backend tests require a running MongoDB instance and the configured test environment. The end-to-end check requires the appropriate seeded database and running API.

Record the actual test results, failures, and testing scope in [Testing Documentation](docs/TESTING.md).

## 17. Screenshots and Demonstration

Application screenshots should be stored in the `screenshots/` directory.

Recommended screenshots:

- Login page
- Dashboard
- Service management
- Incident management and incident details
- Monitoring dashboard
- Alert management

Add actual screenshots here after capturing them:

```markdown
![OpsLens Dashboard](screenshots/dashboard.png)

![Service Management](screenshots/services.png)

![Incident Management](screenshots/incidents.png)

![Monitoring Dashboard](screenshots/monitoring.png)
```

**Demonstration Video:** Add a link here if a walkthrough video is recorded and uploaded.

## 18. Code0 Development Experience

The Frigga Cloud Labs assessment requires the use of the Code0 VS Code extension.

**Extension:** [Code0 – VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=frigga.code0)

Development activities, prompts, assistance received, independent verification, and final outcomes are documented in:

[Code0 Usage Documentation](docs/CODE0_USAGE.md)

This section must be completed with 3–5 genuine development activities performed using Code0. Do not claim activities that were not actually performed.

## 19. AI-Assisted Development Experience

AI development tools, including Claude (Anthropic), were used during the development of OpsLens to assist with application planning, implementation, and development tasks.

AI-generated code and suggestions require review and independent verification before being considered complete.

Development responsibilities include understanding the application architecture, reviewing generated code, testing application workflows, checking API behaviour, and documenting known limitations.

The specific Code0 activities required by the assessment are documented separately in [Code0 Usage Documentation](docs/CODE0_USAGE.md).

## 20. Known Limitations

The current implementation has the following limitations:

- Monitoring metrics and alerts are simulated rather than collected from real infrastructure.
- The application does not integrate with live cloud monitoring providers.
- JWT-based authentication has limitations compared with server-managed session or cookie-based authentication.
- Password recovery and email notifications are not currently implemented.
- Docker and deployment configurations should be independently verified before production use.
- The application has not been deployed unless a live deployment link is added to this README.

For additional details, see [Known Limitations](docs/LIMITATIONS.md).

## 21. Future Improvements

Potential improvements include:

- Real-time updates using WebSockets.
- Integration with Prometheus or AWS CloudWatch.
- Email and Slack notifications.
- Secure session management using HTTP-only cookies.
- Automated end-to-end testing using Playwright.
- On-call scheduling and SLA tracking.
- Additional monitoring and analytics capabilities.

## 22. Repository

**GitHub Repository:** [https://github.com/shubam341/OpsLens](https://github.com/shubam341/OpsLens)

---

**Developed as a practical full-stack MERN project for the Frigga Cloud Labs Software Developer Intern assessment.**