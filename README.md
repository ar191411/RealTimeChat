# Real-Time Chat Application

A full-stack real-time chat application built with the MERN stack, Socket.io, and TailwindCSS.

## Features

- **Authentication** — Email/password with bcrypt hashing, optional TOTP (two-factor authentication), JWT access + refresh tokens, role-based access (user / admin / superadmin)
- **Real-time messaging** — Socket.io powered instant messages, typing indicators, online presence
- **Group chats** — Public and private groups; admins can add/remove members, assign other admins; role-based posting restrictions
- **Direct messages** — One-on-one DMs with DM privacy settings (everyone / friends only / nobody)
- **File sharing** — Send images (JPEG, PNG, GIF, WebP), videos (MP4, MKV, MOV, WebM), and documents; paste-to-send image support
- **Emoji picker** — Full emoji browser with search
- **Message actions** — Edit, delete, react with emoji, reply-to, flag for moderation
- **Search** — Full-text message search with date filters
- **Notifications** — In-app notification bell with unread count
- **User management** — Profiles, custom status, avatar upload, bio, block/unblock users, friend requests
- **Admin panel** — User management (activate/deactivate, role changes), group management, content moderation (flagged messages), analytics dashboard with charts

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 · Vite 5 · TailwindCSS 3.3 |
| Backend | Node.js · Express 4.18 |
| Database | MongoDB · Mongoose 7.6 |
| Real-time | Socket.io 4.6 |
| Auth | bcryptjs · JWT · speakeasy (TOTP) |
| Files | multer |

## Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)
- npm

## Starting MongoDB

### Linux (systemd)
```bash
sudo systemctl start mongod

# Enable auto-start on boot (optional)
sudo systemctl enable mongod

# Check it is running
sudo systemctl status mongod
```

### macOS (Homebrew)
```bash
brew services start mongodb-community
```

### Windows
```bat
net start MongoDB
```

### Manual (any OS)
```bash
mongod --dbpath /your/data/path
```

## Quick Start (recommended)

Use the dev startup script at the repo root — it checks MongoDB, installs dependencies if needed, frees occupied ports, and starts both servers.

**Linux / macOS:**
```bash
./dev.sh
```
> Make it executable first if needed: `chmod +x dev.sh`

**Windows:**
```bat
dev.bat
```

The app will be available at **http://localhost:5173** (backend on port **3001**).

## Manual Setup

### 1. Install dependencies

```bash
# Backend
cd backend && npm install

# Frontend
cd ../frontend && npm install
```

### 2. Configure environment

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` — the important values:

```env
PORT=3001
MONGO_URI=mongodb://localhost:27017/chatapp
JWT_ACCESS_SECRET=change-me-strong-secret
JWT_REFRESH_SECRET=change-me-another-secret
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

### 3. Start development servers

```bash
# Terminal 1 — Backend
cd backend && npm run dev

# Terminal 2 — Frontend
cd frontend && npm run dev
```

## Seed Demo Data

The seed script creates demo users and groups and can also promote any user to superadmin.

```bash
cd backend

# Add demo users and groups (skips existing records)
npm run seed

# Wipe demo data and re-seed fresh
npm run seed:wipe

# Promote an existing user to superadmin
node seed.js --promote your@email.com
```

Demo accounts created by the seed (password: `Demo1234!`):

| username | email | role |
|---|---|---|
| alice | alice@demo.com | user |
| bob | bob@demo.com | user |
| charlie | charlie@demo.com | user |
| diana | diana@demo.com | admin |

Groups seeded: **General**, **Announcements**, **Random** (public) · **Dev Team** (private)

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `PORT` | Backend server port | `3001` |
| `MONGO_URI` | MongoDB connection string | `mongodb://localhost:27017/chatapp` |
| `JWT_ACCESS_SECRET` | Access token signing secret | — |
| `JWT_REFRESH_SECRET` | Refresh token signing secret | — |
| `CLIENT_URL` | Allowed CORS origin | `http://localhost:5173` |
| `NODE_ENV` | Environment | `development` |
| `MAX_FILE_SIZE_IMAGE` | Max image upload size (bytes) | `10485760` (10 MB) |
| `MAX_FILE_SIZE_VIDEO` | Max video upload size (bytes) | `52428800` (50 MB) |
| `MAX_FILE_SIZE_DOC` | Max document upload size (bytes) | `26214400` (25 MB) |

## Project Structure

```
cht-roz/
├── backend/
│   ├── src/
│   │   ├── config/        # Database connection
│   │   ├── controllers/   # Route handlers
│   │   ├── middleware/     # Auth, uploads, rate limiting
│   │   ├── models/        # Mongoose schemas
│   │   ├── routes/        # Express routers
│   │   ├── services/      # Socket.io setup
│   │   └── utils/         # JWT, TOTP helpers
│   ├── uploads/           # Uploaded files (gitignored)
│   ├── server.js
│   └── .env.example
└── frontend/
    └── src/
        ├── components/
        │   ├── auth/       # Login, Register, TOTP forms
        │   ├── chat/       # Chat UI components
        │   ├── common/     # Avatar, Modal, StatusBadge, etc.
        │   ├── Groups/     # Group management components
        │   ├── Profile/    # User and edit profile
        │   └── admin/      # Admin panel components
        ├── context/        # AuthContext, SocketContext, ChatContext
        ├── pages/          # Page-level route components
        └── utils/          # API client, helpers, constants
```

## First Admin

After registering your account, promote it to superadmin using the seed script:

```bash
cd backend
node seed.js --promote your@email.com
```

Or directly via mongosh:

```bash
mongosh chatapp --eval 'db.users.updateOne({email:"your@email.com"},{$set:{role:"superadmin"}})'
```

Superadmins can **create groups**, manage users, and access the admin panel at **/admin**.

## License

MIT
