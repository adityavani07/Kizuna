# KIZUNA 絆 — Your City. Your People.

A hyperlocal social platform connecting people within their city through real-time feeds, events, communities, messaging, and audio/video calling.

## Features

- **Hyperlocal Feed** — Posts filtered by city with categories (gaming, sports, anime, food, music, etc.)
- **Real-time Chat** — DMs and group chats with typing indicators and read receipts
- **Audio & Video Calling** — WebRTC-based peer-to-peer calls with mic/camera device selection
- **Events** — Create and RSVP to local events with map integration
- **Communities** — Join and manage local interest groups
- **Interactive Map** — Leaflet-powered dark-themed map showing events and posts
- **Profile Customization** — Avatar/banner upload, theme picker, interests, social links
- **Notifications** — Real-time notifications for replies, reactions, and messages
- **Post Management** — Create, edit, delete posts with comments, replies, and reactions

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + Vite |
| State | Zustand |
| Styling | Vanilla CSS (dark theme, glassmorphism) |
| Animation | Framer Motion |
| Backend | Express.js + Socket.IO |
| Database | SQLite via Prisma ORM |
| Real-time | Socket.IO (WebSocket) |
| Calling | WebRTC (peer-to-peer) |
| Maps | Leaflet + OpenStreetMap |

## Getting Started

### Prerequisites
- Node.js 18+
- npm

### Installation

```bash
# Clone the repo
git clone https://github.com/YOUR_USERNAME/Kizuna.git
cd Kizuna

# Install frontend dependencies
npm install

# Install backend dependencies
cd server
npm install

# Set up the database
npx prisma generate
npx prisma db push

# Seed sample data (optional)
node src/seed.js

# Create .env file
cp .env.example .env
# Edit .env with your JWT_SECRET
```

### Running

```bash
# Terminal 1 — Backend
cd server
npm run dev

# Terminal 2 — Frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

### Test Accounts (after seeding)
| Email | Password |
|-------|----------|
| akira@kizuna.test | kizuna123 |
| addi@kizuna.test | kizuna123 |

## Project Structure

```
Kizuna/
├── src/                    # Frontend (React)
│   ├── components/         # Reusable components (Sidebar, CallOverlay)
│   ├── pages/              # Page components (Home, Chat, Profile, etc.)
│   ├── api.js              # API client
│   ├── socket.js           # Socket.IO client
│   ├── store.js            # Zustand state management
│   └── App.jsx             # Root component with routing
├── server/                 # Backend (Express)
│   ├── src/
│   │   ├── routes/         # API routes (posts, chat, events, etc.)
│   │   ├── middleware/     # Auth & validation middleware
│   │   ├── socket.js       # Socket.IO server (chat, calling, presence)
│   │   ├── index.js        # Express server entry
│   │   └── seed.js         # Database seeder
│   └── prisma/
│       └── schema.prisma   # Database schema
├── public/                 # Static assets
└── package.json
```

## Author

**Aditya Vani**

## License

MIT
