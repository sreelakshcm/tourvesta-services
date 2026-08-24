# 🚀 Tourvesta Services

<p align="center">
  <b>The powerful backend API behind the Tourvesta travel experience.</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/JWT-Authentication-000000?logo=jsonwebtokens&logoColor=white" alt="JWT" />
  <img src="https://img.shields.io/badge/License-MIT-green.svg" alt="MIT License" />
</p>

## 🌍 About the Project

**Tourvesta Services** is a secure REST API that powers the Tourvesta tour discovery and booking platform.

It handles authentication, users, role management, tours, reviews, reservations, profile image uploads, and administrative workflows.

## ✨ Features

- 🔐 JWT authentication with refresh-token support
- 👤 Signup, login, logout, password reset, and password updates
- 🖼️ Profile photo uploads with Cloudinary
- 🧑‍💼 Role-based access for users, guides, lead guides, and administrators
- 🗺️ Tour creation, editing, deletion, statistics, and geospatial search
- 🎟️ Tour reservation and booking management
- 🧭 Guide booking assignments and rejection-request workflow
- ⭐ Tour reviews with ownership protection
- 📧 Password-reset email support
- 🛡️ Security headers, rate limiting, sanitization, and validation
- ☁️ Vercel-ready serverless deployment support

## 🛠️ Tech Stack

| Category | Technologies |
| --- | --- |
| Runtime | Node.js |
| Framework | Express |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens |
| File Uploads | Multer, Cloudinary |
| Email | Nodemailer |
| Security | Helmet, CORS, Express Rate Limit, HPP |
| Testing | Node.js Test Runner |
| Deployment | Vercel |

## 🚀 Getting Started

### 📋 Prerequisites

You will need:

- Node.js 18 or newer
- npm
- MongoDB or MongoDB Atlas
- Cloudinary account for image uploads

### 📦 Installation

```bash
git clone https://github.com/sreelakshcm/tourvesta-services.git
cd tourvesta-services
npm install
```

### ⚙️ Environment Configuration

Create a `config.env` file in the root directory.

You can use `config.env.example` as a starting point:

```env
NODE_ENV=development
PORT=5001

DATABASE=mongodb+srv://<USERNAME>:<DATABASE_PASSWORD>@<CLUSTER>/<DATABASE>?retryWrites=true&w=majority
DATABASE_PASSWORD=your_database_password

JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=90d

REFRESH_TOKEN_SECRET=your_refresh_token_secret
REFRESH_TOKEN_EXPIRES_IN=1d

FRONTEND_URL=http://localhost:5173
```

> ⚠️ Never commit real environment variables, database passwords, JWT secrets, or Cloudinary credentials.

### ▶️ Run the API

```bash
npm run dev
```

The API will usually run at:

```text
http://localhost:5001
```

## 📜 Available Commands

```bash
npm run dev
```

Starts the server in development mode.

```bash
npm run start:prod
```

Runs the service in production mode.

```bash
npm run lint
```

Runs ESLint checks.

```bash
npm test
```

Runs the automated test suite.

## ❤️ Health Check

Use these endpoints to confirm that the service is running:

```text
GET /
GET /api/health
GET /api/v1
```

## 📡 API Endpoints

Base URL:

```text
/api/v1
```

### 🔐 Authentication & Users

```text
POST  /users/signup
POST  /users/login
POST  /users/logout
POST  /users/forgotPassword
PATCH /users/resetPassword/:token

PATCH  /users/updatePassword
GET    /users/me
PATCH  /users/updateMe
DELETE /users/deleteMyPhoto
DELETE /users/deleteMe
POST   /users/apply-for-guide
```

### 🧑‍💼 Administrator Actions

```text
POST  /users/invitations
GET   /users/guide-applications
PATCH /users/:id/role
GET   /users
GET   /users/:id
PATCH /users/:id
DELETE /users/:id
```

### 🗺️ Tours

```text
GET    /tours
POST   /tours
GET    /tours/:id
PATCH  /tours/:id
DELETE /tours/:id

GET /tours/top-5-cheap
GET /tours/tour-stats
GET /tours/monthly-plan/:year
GET /tours/tours-within/:distance/center/:latlng/unit/:unit
GET /tours/distances/:latlng/unit/:unit
```

### ⭐ Reviews

```text
GET    /reviews
POST   /reviews
GET    /reviews/me
GET    /reviews/user/:id
GET    /reviews/:id
PATCH  /reviews/:id
DELETE /reviews/:id
```

Tour-specific reviews:

```text
GET  /tours/:tourId/reviews
POST /tours/:tourId/reviews
```

### 🎟️ Bookings

```text
GET    /bookings/me
PATCH  /bookings/me/:id
DELETE /bookings/me/:id
POST   /bookings/:tourId

GET   /bookings/assigned
PATCH /bookings/:id/rejection-request

GET   /bookings/rejection-requests
PATCH /bookings/:id/rejection-request/review
```

## 🛡️ Security Measures

Tourvesta Services includes several security protections:

- 🪖 Helmet HTTP security headers
- 🚦 API and authentication rate limiting
- 🧼 NoSQL injection prevention
- ✨ XSS sanitization
- 🚫 HTTP parameter-pollution prevention
- 🍪 Secure cookie parsing
- 🔒 JWT-protected routes
- 👮 Role-based authorization
- 🌐 Configurable CORS policy

## ☁️ Deployment

The project is ready for Vercel serverless deployment.

Before deploying, add all required environment variables to your Vercel project settings, including database, JWT, email, Cloudinary, and frontend URL settings.

## 🔗 Related Repository

Frontend application:

👉 [Tourvesta Web](https://github.com/sreelakshcm/tourvesta-web)

## 🤝 Contributing

Contributions are welcome! 🌟

```bash
git checkout -b feature/your-feature
git commit -m "Add your feature"
git push origin feature/your-feature
```

Then open a pull request with a clear description of your changes.

## 📄 License

Distributed under the MIT License. See [LICENSE](LICENSE) for more information.

---

<p align="center">
  Built with ❤️ for seamless travel experiences.
</p>
