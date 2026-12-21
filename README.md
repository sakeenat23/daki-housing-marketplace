# Daki — Kano Housing Marketplace

A mobile-first full-stack starter for connecting tenants, landlords, agents and roommates in Kano.

## Stack
- Frontend: React + Vite + React Router
- Backend: Node.js + Express
- Database: SQLite (`better-sqlite3`)
- Authentication: bcrypt password hashing + JWT

## Requirements
Node.js 20+ and npm.

## Run locally
Open two terminals.

### 1. Backend
```bash
cd server
npm install
cp .env.example .env
npm run dev
```
The API runs at http://localhost:5000. The SQLite database is created automatically.

### 2. Frontend
```bash
cd client
npm install
npm run dev
```
Open the local URL printed by Vite (normally http://localhost:5173).

## Included
- Registration and login
- Tenant, landlord and agent account roles
- Landlord/agent verification status and listing gate
- House listings with location, rent, rooms, amenities and house rules
- House search filters
- Roommate and apartment-takeover posts
- Like/unlike roommate posts
- Contact form
- Responsive navigation and mobile-friendly layout
- Seed/demo listings and roommate posts

## Important production work before launch
This is a functional MVP starter, not a production-certified property transaction service.
1. Replace the demo JWT secret and configure HTTPS.
2. Add a real identity/phone verification provider and admin review dashboard. The current verification endpoint is a development placeholder and must not be treated as proof of identity.
3. Add image upload storage (e.g. S3 or Cloudinary), malware scanning and image moderation.
4. Add email/SMS verification, password reset, rate limiting, audit logs and stronger validation.
5. Add privacy policy, terms, data retention rules and consent flows.
6. Review Nigerian data protection requirements and obtain legal advice before collecting identity documents.
7. Add moderation/reporting, dispute handling and property ownership/authority checks.
8. Use managed database/backups and monitoring for deployment.

## Demo behaviour
New landlord/agent accounts start as `pending`. They can submit a verification request, but a real administrator must approve them before they can publish. For local demonstration only, the seeded demo landlord is already verified.
