# PulseWorks Backend

A small Express and MongoDB API for the PulseWorks AI workspace. It uses CommonJS and does not include authentication.

## Requirements

- Node.js and npm
- MongoDB running locally, or a MongoDB connection string

## Install and configure

From this directory, install dependencies and copy the example environment file:

```sh
npm install
Copy-Item .env.example .env
```

In `.env`, set `MONGO_URI` to your MongoDB connection string, `FRONTEND_URL` to the exact origin of the frontend, and the three Cloudinary values from your Cloudinary dashboard. The default local values use MongoDB at `127.0.0.1:27017` and Vite at `http://localhost:5173`.

Create a free Cloudinary account, then copy the cloud name, API key, and API secret from the Cloudinary dashboard into `.env`. Keep `.env` private; only the backend uses the API secret. `.env.example` contains placeholders.

## Start the server

```sh
npm run dev
```

Use `npm start` for a normal start. The API listens on port 5000 by default and starts only after MongoDB connects.

## Routes

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check server status |
| GET, POST | `/api/users` | List or create users |
| GET, PUT, DELETE | `/api/users/:id` | Read, update, or delete one user |
| GET, POST | `/api/tasks` | List or create tasks |
| GET, PUT, DELETE | `/api/tasks/:id` | Read, update, or delete one task |
| POST | `/api/tasks/:id/attachments` | Upload one JPEG, PNG, or WEBP image (maximum 5 MB) |

JSON writes accept only documented fields. User roles are `Admin`, `Manager`, and `Member` (default: `Member`). Task statuses are `Todo`, `In Progress`, `Review`, and `Completed`; priorities are `Low`, `Medium`, `High`, and `Urgent`. A task's `assignedTo` value must be an existing user's MongoDB ID.

## Uploading a task attachment

Use Postman to send a `POST` request to `http://localhost:5000/api/tasks/<task-id>/attachments`, replacing `<task-id>` with an existing MongoDB task ID. Select **Body → form-data**, add a field named `attachment`, change its type to **File**, and choose a JPEG, PNG, or WEBP image. A successful response includes `data.attachmentUrl` (an HTTPS Cloudinary URL) and `data.attachmentPublicId`. The task's normal `GET /api/tasks/:id` response includes these fields too. Requests without a file, with an unsupported or invalid image, or with an image over 5 MB return a validation error.

## Main files

- `server.js` configures middleware, mounts routes, and waits for MongoDB before listening.
- `config/db.js` owns the Mongoose connection.
- `models/User.js` and `models/Task.js` define document fields and schema validation.
- `routes/` contains the validated CRUD endpoints and picks allowed fields explicitly.
- `middleware/` returns JSON for missing routes and centralized errors.
- `.env.example` documents local configuration. `.env` is ignored by Git.
