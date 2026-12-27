# SkillBridge Backend

REST API for the SkillBridge frontend, built with **Node.js, Express and MongoDB (Mongoose)**.

## Run it

You need Node.js 20.19 or newer, and MongoDB running on your computer (or a MongoDB Atlas address).

```bash
npm install
cp .env.example .env     # then set JWT_SECRET inside .env
npm run seed             # loads the demo data (first time only)
npm run dev              # http://localhost:5000/api/v1
```

Then start the frontend in a second terminal: `cd ../Project`, copy `.env.example` to `.env.local`, and run `npm run dev`.

| Command | Purpose |
|---|---|
| `npm run dev` | Start, and restart when a file changes |
| `npm start` | Start normally |
| `npm run seed` | Load demo data into an empty database |
| `npm run seed -- --reset` | **Erase everything**, then load the demo data |

## Demo accounts

The password for all of them is `password123`.

| Login page | Type | Email |
|---|---|---|
| Candidate | Student | `aarav.sharma@iitd.ac.in` |
| Candidate | Working professional | `rohan.verma@example.com` |
| Candidate | Faculty | `meera.iyer@deccantech.example` |
| Recruiter | IT company | `talent@neuralpulse.example` |
| Recruiter | University | `industry@deccan.example` |

## How it is organized

```
server.js       Starts the app
config/         Database connection and fixed values (roles, statuses)
routes/         index.js lists every API address in one place
middleware/     Login check, file upload, error handling
controllers/    What each address does, one file per area
models/         MongoDB collections (Mongoose schemas)
utils/          Shared helpers, skill matching, response formatting
seed/           Demo data
```

A request goes: `server.js` → `loadUser` (reads the token) → `routes` → `allow()` (checks the account type) → **controller** → **model** → JSON response.

To report a problem, a controller throws `new ApiError(404, 'Not found.')`, and `middleware/error.js` turns it into a JSON response.

## Good to know

- **Login:** passwords are hashed with bcrypt. Logging in returns a JWT that is valid for one day, which the frontend sends as `Authorization: Bearer <token>`.
- **Resumes** are stored inside MongoDB (`documents` collection), so no upload folder is needed.
- **Forgot password:** no email service is connected yet. In development, the reset link is printed in this terminal. To send real emails, replace the `TODO` in `controllers/authController.js`.
- **Verification:** when an organization asks to be verified, it stays `PENDING`. There is no admin page, so change `verificationStatus` to `VERIFIED` in MongoDB.
- **Going live:** set `NODE_ENV=production`, a new `JWT_SECRET`, and your real `CLIENT_URL`. If the API runs behind a proxy (Render, Railway, Nginx), also add `app.set('trust proxy', 1)` to `server.js`, so the login limit counts each visitor separately.
