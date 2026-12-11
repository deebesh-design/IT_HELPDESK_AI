# IT Helpdesk Assistant

A complete, beginner-friendly, modular-monolith **IT Helpdesk Assistant** web application built for managing technical support tickets, role-based workflows, Redis caching and rate limiting, and Retrieval-Augmented Generation (RAG) AI troubleshooting powered by Google Gemini and Pinecone.

---

## Live Deployment URLs

- **Frontend (Vercel):** https://helpdesk-upvj.vercel.app
- **Backend API (Render):** https://it-helpdesk-ai-791a.onrender.com/api

---

## Features

### User Role

- Register and log in using JWT authentication.
- Create technical support tickets with category and priority.
- View personal tickets, search, and filter by status, priority, and category.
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
- **Database:** MongoDB with Mongoose (Local MongoDB and MongoDB Atlas compatible)
- **Cache & Rate Limiting:** Redis Cloud (`redis` client)
- **AI & Vector Search (RAG):** Google Gemini (`@google/genai` using `gemini-embedding-001` and Gemini chat model) + Pinecone (`@pinecone-database/pinecone`)
- **Testing:** Jest + Supertest
- **DevOps:** Docker (`backend/Dockerfile`) and GitHub Actions (`.github/workflows/ci.yml`)
- **Deployment:** Render (Backend) and Vercel (Frontend)

---

## Architecture Diagram

```mermaid
flowchart LR
    Client["React + Vite SPA (Vercel)"] -->|REST API + JWT| API["Express.js Modular Monolith (Render)"]
    API -->|Mongoose ODM| Mongo[("MongoDB / Atlas")]
    API -->|Stats Cache & AI Rate Limit| Redis[("Redis Cloud")]
    API -->|Embedding & LLM Requests| Gemini["Google Gemini API"]
    API -->|Upsert & Semantic Search| Pinecone[("Pinecone Vector DB")]
```

---

## Folder Structure

```text
IT_HELPDEX/
├── .github/
│   └── workflows/
│       └── ci.yml                 # CI workflow: backend tests + frontend build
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
│       ├── server.js              # Connects MongoDB & Redis, starts server
│       ├── seed.js                # Seeds starter Admin, Technician, and User accounts
│       ├── config/                # Environment, MongoDB, Redis, Gemini, Pinecone
│       ├── models/                # Mongoose schemas
│       ├── middleware/            # Auth, RBAC, validation, rate limiting, errors
│       ├── validators/            # Zod request validation schemas
│       ├── services/              # Cache, extraction, chunking, embeddings, RAG
│       ├── controllers/            # Route business logic
│       ├── routes/                # Express route definitions
│       ├── utils/                 # ApiError, asyncHandler, ticket