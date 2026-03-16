# 📧 Tech IT Easy Email Checker

> 🚀 Automated daily email delivery testing dashboard powered by Cloudflare Pages, Gmail API & D1

🌐 **Live:** [techiteasyemailchecker.pages.dev](https://techiteasyemailchecker.pages.dev)

![Hero Banner](public/hero.png)

---

## ✨ Features

- 🔐 **Gmail OAuth2** — Connect multiple Gmail accounts securely via OAuth (no app passwords!)
- 📬 **Styled HTML Emails** — Beautiful, dark-themed HTML test emails with delivery confirmation
- ✅ **Send Matrix** — Checkbox grid to control which recipients each account sends to
- ⏰ **Scheduled Sending** — Automated daily emails at configurable times (default: 9:00 AM & 1:00 PM HKT)
- 📊 **Admin Dashboard** — Real-time stats, live log, send history, and account management
- 🔒 **Encrypted Tokens** — Refresh tokens encrypted with AES-256-GCM at rest
- 🌏 **Hong Kong Time** — All timestamps in GMT+8 (Asia/Hong_Kong)

---

## 🏗️ Tech Stack (In Detail)

### ☁️ Cloudflare Pages
The frontend and API are hosted on [Cloudflare Pages](https://pages.cloudflare.com/), a JAMstack platform with global CDN distribution. Pages serves the static HTML/CSS/JS SPA and runs serverless **Pages Functions** for the backend API — no servers to manage, automatic HTTPS, and near-instant global deploys.

### ⚡ Cloudflare Pages Functions
The backend API is built with [Pages Functions](https://developers.cloudflare.com/pages/functions/), which are Cloudflare Workers running on the edge. Each API endpoint is a separate JavaScript file under `functions/api/`. They handle:
- OAuth2 flows (redirect → Google → callback → token exchange)
- CRUD operations for accounts, recipients, and the send matrix
- Email sending via the Gmail REST API
- Schedule configuration

### 🗄️ Cloudflare D1
[D1](https://developers.cloudflare.com/d1/) is Cloudflare's serverless SQLite database running on the edge. It stores:
- **sender_accounts** — Connected Gmail accounts with encrypted refresh tokens
- **recipients** — Email recipients with active/inactive status
- **account_recipients** — The many-to-many checkbox matrix
- **send_runs** & **send_attempts** — Complete send history with per-recipient status
- **app_settings** — Schedule configuration (times, timezone, enabled)
- **oauth_states** — CSRF protection for OAuth flows

### 📧 Gmail API (OAuth2)
Instead of SMTP (which Cloudflare Workers can't do), we use the [Gmail REST API](https://developers.google.com/gmail/api) with OAuth2:
1. User clicks "Connect Gmail" → redirected to Google consent screen
2. Google returns an authorization code → exchanged for access + refresh tokens
3. Refresh token is **AES-256-GCM encrypted** and stored in D1
4. To send: refresh token → access token → `POST /gmail/v1/users/me/messages/send`
5. Emails are constructed as RFC 2822 MIME messages, base64url-encoded, and sent as styled HTML

### 🔐 AES-256-GCM Encryption
Refresh tokens are encrypted using the [Web Crypto API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API) available in Workers:
- Key derivation: **PBKDF2** with 100,000 iterations from `ENCRYPTION_KEY` env var
- Encryption: **AES-256-GCM** with random 12-byte IV per token
- Storage: `base64(IV + ciphertext + auth_tag)` in D1

### ⏰ Cron Worker
A separate [Cloudflare Worker](https://developers.cloudflare.com/workers/) with a [Cron Trigger](https://developers.cloudflare.com/workers/configuration/cron-triggers/) runs every 5 minutes. It:
1. Reads schedule settings from D1 (send times + timezone)
2. Checks if current local time matches a scheduled slot (within 5-min window)
3. If matched: fetches active accounts → refreshes tokens → sends styled HTML emails → logs results

### 🎨 Frontend SPA
A single-page application built with **vanilla HTML/CSS/JS** — zero dependencies, zero build step:
- Hash-based routing (`#dashboard`, `#accounts`, `#matrix`, `#schedule`, `#logs`)
- Glassmorphism UI with backdrop blur effects
- AI-generated hero banner and background texture
- Real-time HKT clock
- Toast notifications
- Responsive design

---

## 📁 Project Structure

```
email-checker/
├── 📄 public/
│   ├── index.html              # 🖥️  Full SPA (dashboard + admin)
│   ├── hero.png                # 🎨 AI-generated hero banner
│   └── bg-pattern.png          # 🎨 AI-generated background texture
├── ⚡ functions/
│   ├── lib/
│   │   ├── auth.js             # 🔑 Admin password auth
│   │   ├── crypto.js           # 🔐 AES-256-GCM encrypt/decrypt
│   │   ├── gmail.js            # 📧 Gmail API (token refresh + send)
│   │   └── email-template.js   # 💅 Styled HTML email template
│   └── api/
│       ├── auth/               # 🔒 Login / logout / check
│       ├── oauth/              # 🔗 Google OAuth start + callback
│       ├── accounts.js         # 👤 List Gmail accounts
│       ├── accounts/[id].js    # ✏️  Edit / delete account
│       ├── recipients.js       # 📋 List / add recipients
│       ├── recipients/[id].js  # ✏️  Edit / delete recipient
│       ├── matrix.js           # ✅ Send matrix (GET/PUT)
│       ├── schedule.js         # ⏰ Schedule settings (GET/PUT)
│       ├── send.js             # 🚀 Trigger email send
│       └── runs.js             # 📊 Send history
├── ⏰ worker-cron/
│   ├── index.js                # 🤖 Cron worker (every 5 min)
│   ├── lib-crypto.js           # 🔐 Crypto (standalone copy)
│   └── wrangler.toml           # ⚙️  Cron worker config
├── 🗄️  schema.sql               # 📐 D1 database schema
├── ⚙️  wrangler.toml             # ☁️  Cloudflare Pages config
├── 📦 package.json
└── 📖 README.md                 # 👈 You are here!
```

---

## 🚀 Setup Guide

### 1️⃣ Prerequisites
- [Node.js](https://nodejs.org/) 18+
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/) (`npm install -g wrangler`)
- A [Cloudflare account](https://dash.cloudflare.com/)
- A [Google Cloud project](https://console.cloud.google.com/) with Gmail API enabled

### 2️⃣ Google Cloud Setup
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a project → Enable **Gmail API**
3. Go to **APIs & Services → OAuth consent screen**
   - User type: External
   - Add scopes: `gmail.send`, `openid`, `email`
   - Add test users (Gmail addresses you'll connect)
4. Go to **Credentials → Create OAuth Client ID**
   - Type: **Web application**
   - Redirect URI: `https://your-app.pages.dev/api/oauth/callback`

### 3️⃣ Deploy

```bash
# Install deps
npm install

# Create D1 database
npm run db:create
# ➡️ Copy the database_id into wrangler.toml

# Init schema
npm run db:init

# Deploy Pages
npm run deploy

# Set secrets
npx wrangler pages secret put GOOGLE_CLIENT_ID --project-name techiteasyemailchecker
npx wrangler pages secret put GOOGLE_CLIENT_SECRET --project-name techiteasyemailchecker
npx wrangler pages secret put ENCRYPTION_KEY --project-name techiteasyemailchecker
npx wrangler pages secret put ADMIN_PASSWORD --project-name techiteasyemailchecker
npx wrangler pages secret put APP_URL --project-name techiteasyemailchecker
```

### 4️⃣ Deploy Cron Worker

```bash
cd worker-cron

# Set the same secrets
wrangler secret put GOOGLE_CLIENT_ID
wrangler secret put GOOGLE_CLIENT_SECRET
wrangler secret put ENCRYPTION_KEY

# Deploy
wrangler deploy
```

### 5️⃣ Configure
1. Visit your app URL → log in with your admin password
2. **Accounts** → Connect Gmail accounts via OAuth
3. **Recipients** → Add email addresses
4. **Send Matrix** → Check which accounts send to which recipients
5. **Schedule** → Set daily send times (default: 9:00 AM & 1:00 PM HKT)
6. **Dashboard** → Hit "Send All" to test immediately! 🎉

---

## ⏰ Default Schedule

| Time (HKT) | UTC Equivalent | Description |
|-------------|----------------|-------------|
| 🌅 09:00 AM | 01:00 AM UTC | Morning check |
| 🌞 01:00 PM | 05:00 AM UTC | Afternoon check |

Both times are configurable from the **Schedule** tab in the admin dashboard.

---

## 🔒 Security

- ✅ Admin password authentication with secure cookies
- ✅ OAuth2 with `prompt=consent` for guaranteed refresh tokens
- ✅ AES-256-GCM encrypted refresh tokens (PBKDF2 key derivation)
- ✅ CSRF protection via OAuth state parameter
- ✅ All secrets stored as Cloudflare encrypted environment variables
- ✅ No SMTP credentials stored — pure OAuth2

---

## 📧 Sample Email

The daily test emails are sent as **styled HTML** with a dark theme matching the dashboard:

- ✉️ Header with "Tech IT Easy" branding
- ✅ Green "DELIVERED SUCCESSFULLY" badge
- 📋 Info card showing sender, recipient, timestamp, and timezone
- 🏷️ Footer with platform credits

---

## 🛠️ Tech Summary

| Layer | Technology | Purpose |
|-------|-----------|---------|
| 🖥️ Frontend | Vanilla HTML/CSS/JS SPA | Zero-dependency admin dashboard |
| ⚡ API | Cloudflare Pages Functions | Serverless edge API endpoints |
| 🗄️ Database | Cloudflare D1 (SQLite) | Accounts, recipients, matrix, logs |
| 📧 Email | Gmail REST API + OAuth2 | Send styled HTML emails |
| 🔐 Crypto | Web Crypto API (AES-256-GCM) | Token encryption at rest |
| ⏰ Scheduler | Cloudflare Worker + Cron | Automated daily sends |
| 🎨 Images | AI-generated (Nano Banana Pro) | Hero banner + background texture |

---

## 📄 License

MIT

---

*Built with ❤️ by Tech IT Easy — Powered by Cloudflare + Gmail API + Claude AI*
