# IT Helpdesk Assistant

A complete, beginner-friendly, modular-monolith **IT Helpdesk Assistant** web application built for managing technical support tickets, role-based workflows, Redis caching & rate limiting, and Retrieval-Augmented Generation (RAG) AI troubleshooting powered by Google Gemini and Pinecone.

---

## Live Deployment URLs (Placeholders)

- **Frontend (Vercel):** `https://your-it-helpdesk-frontend.vercel.app`
- **Backend API (Render):** `https://your-it-helpdesk-backend.onrender.com/api`

---

## Features

### User Role
- Register and log in using JWT authentication.
- Create technical support tickets with category and priority.
- View personal tickets, search, and filter by status/priority/category.
- Track ticket progress and read/reply to technician comments.
- Ask the **AI Troubleshooting Assistant** for step-by-step solutions grounded in the IT knowledge base.

### Technician Role
- Log in and view tickets assigned to them.
- Inspect ticket details and requester descriptions.
- Update ticket status (`Open`, `In Progress`, `Resolved`, `Closed`).
- Add regular updates and official resolution comments.

### Admin Role
- Manage users (create accounts, change roles between `user`/`technician`/`admin`, activate/deactivate accounts).
- View all tickets across the organization.
- Assign tickets to technicians and change ticket priorities.
- Monitor dashboard statistics (cached in Redis for 60 seconds).
- Upload, search, and delete troubleshooting documents (`.pdf` and `.txt`) in the Knowledge Base.

---

## Technology Stack

- **Frontend:** React 18, Vite, JavaScript, CSS, Axios, React Router v6
- **Backend:** Node.js, Express.js (ES Modules), REST API, Zod, Helmet, CORS, bcryptjs, JWT, Multer, `pdf-parse`
- **Database:** MongoDB with Mongoose (Local MongoDB & MongoDB Atlas compatible)
- **Cache & Rate Limiting:** Redis Cloud (`redis` client)
- **AI & Vector Search (RAG):** Google Gemini (`@google/genai` using `gemini-embedding-001` & `gemini-2.5-flash`) + Pinecone (`@pinecone-database/pinecone`)
- **Testing:** Jest + Supertest
- **DevOps:** Docker (`backend/Dockerfile`) & GitHub Actions (`.github/workflows/ci.yml`)

---

## Architecture Diagram

```mermaid
flowchart LR
    Client["React + Vite SPA (Vercel)"] -->|REST API + JWT| API["Express.js Modular Monolith (Render)"]
    API -->|Mongoose ODM| Mongo[("MongoDB / Atlas")]
    API -->|Stats Cache & AI Rate Limit| Redis[("Redis Cloud")]
    API -->|Upload PDF/TXT & Query| Gemini["Google Gemini API (Embeddings + LLM)"]
    API -->|Upsert & Semantic Search| Pinecone[("Pinecone Vector DB")]
```

---

## Folder Structure

```text
IT_HELPDEX/
├── .github/
│   └── workflows/
│       └── ci.yml                 # CI workflow: backend Jest tests + frontend Vite build
├── .gitignore
├── README.md
├── backend/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── .env.example
│   ├── jest.config.js
│   ├── package.json
│   └── src/
│       ├── app.js                 # Express app, security middleware, routes
│       ├── server.js              # Connects MongoDB & Redis, listens on 0.0.0.0:PORT
│       ├── seed.js                # Seeds starter Admin, Technician, and User accounts
│       ├── config/                # Env, MongoDB, Redis, Gemini, Pinecone clients
│       ├── models/                # Mongoose schemas (User, Ticket, Comment, KnowledgeBase)
│       ├── middleware/            # Auth, RBAC, Zod validation, Multer, Redis rate limiter, Errors
│       ├── validators/            # Zod request validation schemas
│       ├── services/              # Cache, text extraction, chunking, embeddings, vector & RAG
│       ├── controllers/           # Route business logic
│       ├── routes/                # Express route definitions
│       ├── utils/                 # ApiError, asyncHandler, ticket ID generator
│       └── __tests__/             # Jest + Supertest automated tests
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── vercel.json                # SPA rewrite rules for Vercel
    └── src/
        ├── api/                   # Axios instance with JWT interceptor
        ├── context/               # AuthContext for session state
        ├── components/            # Layout, Sidebar, ProtectedRoute, Badges, Alerts, Spinner
        └── pages/                 # Login, Register, Dashboard, Tickets, Ticket Details, AI, Admin
```

---

## Database Schema (MongoDB / Mongoose)

### 1. `users` (`User`)
- `name`: String (required, 2–80 chars)
- `email`: String (required, unique, lowercase)
- `passwordHash`: String (required, excluded by default)
- `role`: Enum `['user', 'technician', 'admin']` (default `'user'`)
- `department`: String (default `'General'`)
- `isActive`: Boolean (default `true`)
- `createdAt`, `updatedAt`: Dates

### 2. `tickets` (`Ticket`)
- `ticketId`: String (unique, e.g. `TKT-20261211-A1B2`)
- `title`: String (required, 3–150 chars)
- `description`: String (required, 10–3000 chars)
- `category`: Enum `['Network', 'Hardware', 'Software', 'Account and Login', 'Printer', 'Other']`
- `priority`: Enum `['Low', 'Medium', 'High']` (default `'Medium'`)
- `status`: Enum `['Open', 'In Progress', 'Resolved', 'Closed']` (default `'Open'`)
- `createdBy`: ObjectId ref `User` (required)
- `assignedTo`: ObjectId ref `User` (default `null`)
- `createdAt`, `updatedAt`: Dates

### 3. `comments` (`Comment`)
- `ticket`: ObjectId ref `Ticket` (required)
- `author`: ObjectId ref `User` (required)
- `message`: String (required, 1–2000 chars)
- `isResolution`: Boolean (default `false`)
- `createdAt`, `updatedAt`: Dates

### 4. `knowledgebases` (`KnowledgeBase`)
- `title`: String (required, 3–150 chars)
- `fileName`: String (required)
- `fileType`: Enum `['pdf', 'txt']`
- `fileSize`: Number
- `category`: Enum matching ticket categories
- `chunkCount`: Number
- `vectorIds`: Array of Pinecone vector IDs
- `textPreview`: String (first 450 chars)
- `uploadedBy`: ObjectId ref `User`
- `createdAt`, `updatedAt`: Dates

---

## API Endpoint Documentation

### Health
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server, MongoDB, and Redis health status |

### Authentication
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new `user` account and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Authenticated | Return current authenticated user profile |

### Tickets
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/tickets` | Authenticated | Create a new support ticket |
| `GET` | `/api/tickets` | Authenticated | List tickets scoped by role (`page`, `limit`, `search`, `status`, `priority`, `category`) |
| `GET` | `/api/tickets/:id` | Owner / Assigned Tech / Admin | Get ticket details and comments |
| `PATCH` | `/api/tickets/:id` | Owner (if Open) / Admin | Update ticket fields (`priority` restricted to Admin) |
| `DELETE` | `/api/tickets/:id` | Owner (if Open) / Admin | Delete ticket and its comments |
| `PATCH` | `/api/tickets/:id/assign` | Admin | Assign or unassign a technician |
| `PATCH` | `/api/tickets/:id/status` | Assigned Tech / Admin | Update status and optionally add resolution comment |
| `POST` | `/api/tickets/:id/comments` | Owner / Assigned Tech / Admin | Add comment (tech/admin can mark `isResolution`) |

### Dashboard
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard/stats` | Authenticated | Role-scoped ticket counts & summary (Redis cached 60s) |

### Users (Admin)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users` | Admin | List all users with search and role filter |
| `GET` | `/api/users/technicians` | Admin | List active technicians/admins for ticket assignment |
| `POST` | `/api/users` | Admin | Create a user, technician, or admin account |
| `PATCH` | `/api/users/:id` | Admin | Update user role, department, or active status |
| `DELETE` | `/api/users/:id` | Admin | Delete a user account |

### Knowledge Base & AI (RAG)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/knowledge` | Authenticated | List uploaded troubleshooting documents |
| `GET` | `/api/knowledge/search` | Authenticated | Semantic search via Pinecone (falls back to keyword search) |
| `POST` | `/api/knowledge` | Admin | Upload `.pdf` or `.txt` (`file`, `title`, `category`), chunk, embed, and upsert to Pinecone |
| `DELETE` | `/api/knowledge/:id` | Admin | Delete document metadata and Pinecone vectors |
| `POST` | `/api/ai/ask` | Authenticated (Redis rate-limited) | RAG Q&A: embed question -> search Pinecone -> generate Gemini solution |
| `POST` | `/api/ai/retrieve` | Authenticated | Retrieve top relevant knowledge chunks from Pinecone |

---

## API Flow

1. **Ticket & Cache Flow:** Creating, updating, assigning, resolving, or deleting a ticket updates MongoDB and invalidates `dashboard:stats:*` keys in Redis so the next `GET /api/dashboard/stats` recomputes fresh metrics and caches them for 60 seconds.
2. **RAG Ingestion Flow:** Admin uploads PDF/TXT -> Multer validates size/type in memory -> `textExtractor` extracts clean text -> `chunkingService` splits text with overlap -> Gemini `gemini-embedding-001` generates `768`-dimension vectors -> `vectorService` upserts chunks + metadata to Pinecone -> MongoDB stores document metadata.
3. **RAG Question Answering Flow:** User submits question -> Redis rate limiter checks quota -> Gemini embeds question (`768` dims) -> Pinecone queries top 4 matching chunks -> If no chunk meets the similarity threshold (`0.35`), returns an honest "no suitable info in knowledge base" message -> Otherwise Gemini `gemini-2.5-flash` generates numbered troubleshooting steps citing the retrieved source documents.

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Description |
| :--- | :--- |
| `NODE_ENV` | `development`, `test`, or `production` |
| `PORT` | Server port (default `5000`; Render sets automatically) |
| `CORS_ORIGIN` | Allowed frontend URL(s), comma-separated (e.g. `http://localhost:5173`) |
| `MONGODB_URI` | Local MongoDB or MongoDB Atlas connection URI |
| `JWT_SECRET` | Random secret string (32+ characters) for signing JWTs |
| `JWT_EXPIRES_IN` | Token expiration (e.g. `7d`) |
| `REDIS_URL` | Redis Cloud connection string (`redis://...` or `rediss://...`) |
| `AI_RATE_LIMIT_MAX` | Max `/api/ai/ask` requests per window per user (default `10`) |
| `AI_RATE_LIMIT_WINDOW_SECONDS` | Rate limit window in seconds (default `60`) |
| `GEMINI_API_KEY` | Google Gemini API key (keep secret on backend only) |
| `GEMINI_CHAT_MODEL` | Gemini chat model (default `gemini-2.5-flash`) |
| `GEMINI_EMBEDDING_MODEL` | Gemini embedding model (default `gemini-embedding-001`) |
| `EMBEDDING_DIMENSION` | Embedding vector size (default `768` — must match Pinecone index) |
| `PINECONE_API_KEY` | Pinecone API key |
| `PINECONE_INDEX` | Pinecone index name (must use `768` dimensions and `cosine` metric) |
| `PINECONE_NAMESPACE` | Pinecone namespace (default `helpdesk-docs`) |

### Frontend (`frontend/.env`)
| Variable | Description |
| :--- | :--- |
| `VITE_API_BASE_URL` | Backend API base URL (e.g. `http://localhost:5000/api`) |

---

## Local Installation Instructions

1. **Clone the repository and install dependencies:**
   ```bash
   cd backend
   npm install
   cd ../frontend
   npm install
   ```

2. **Configure environment files:**
   - Copy `backend/.env.example` to `backend/.env` and fill in your MongoDB, Redis Cloud, Gemini, and Pinecone values.
   - Copy `frontend/.env.example` to `frontend/.env` (`VITE_API_BASE_URL=http://localhost:5000/api`).

3. **(Optional) Seed demo accounts:**
   ```bash
   cd backend
   npm run seed
   ```
   This creates starter accounts (`admin@helpdesk.local`, `tech@helpdesk.local`, `user@helpdesk.local`) for local testing.

4. **Start backend and frontend in separate terminals:**
   ```bash
   # Terminal 1 (Backend)
   cd backend
   npm run dev

   # Terminal 2 (Frontend)
   cd frontend
   npm run dev
   ```
   Open `http://localhost:5173`.

---

## Testing Instructions

Backend tests use **Jest** and **Supertest** with mocked MongoDB, Redis, Gemini, and Pinecone layers so they run offline without real API keys:

```bash
cd backend
npm test
```

Build the frontend production bundle:
```bash
cd frontend
npm run build
```

---

## Docker Instructions (Backend)

1. Build the Docker image:
   ```bash
   cd backend
   docker build -t it-helpdesk-backend .
   ```

2. Run the container with your `.env` file:
   ```bash
   docker run -p 5000:5000 --env-file .env it-helpdesk-backend
   ```

---

## Manual Deployment Instructions

### Backend on Render
1. Push your project to a GitHub repository.
2. Log in to [Render](https://render.com) and click **New + -> Web Service**.
3. Connect your GitHub repository and set:
   - **Root Directory:** `backend`
   - **Runtime:** `Node` (or `Docker` using `backend/Dockerfile`)
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
4. Under **Environment**, add all variables from `backend/.env.example` (set `NODE_ENV=production` and set `CORS_ORIGIN` to your Vercel URL).
5. Click **Create Web Service** and verify `https://<your-render-url>/api/health`.

### Frontend on Vercel
1. Log in to [Vercel](https://vercel.com) and click **Add New -> Project**.
2. Import your GitHub repository and set:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Under **Environment Variables**, add:
   - `VITE_API_BASE_URL` = `https://<your-render-url>/api`
4. Click **Deploy** and update `CORS_ORIGIN` on Render with your live Vercel URL.
