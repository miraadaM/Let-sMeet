# Let's Meet

Meet with your friends in one click. No group chat chaos.

Let's Meet is a small web app for planning friend hangouts. A host creates a link, friends add availability, and the app helps find the best time. It supports two modes:

- **House hangout**: schedule a simple hangout at someone's place.
- **Outside hangout**: friends add availability, suggest places, vote, and the app combines the best time with the winning place.

## Features

- Shareable host and guest links
- Friend availability grid
- Best-time ranking
- Outside hangout place suggestions and voting
- Copyable poll/final-plan message
- Local JSON storage for development
- MongoDB Atlas support for production

## Project Structure

```text
.
├── index.html      # App markup
├── styles.css      # UI design
├── app.js          # Frontend logic
├── server.js       # Node backend/API
├── package.json    # Start script and dependencies
└── .env.example    # Example environment variables
```

## Run Locally

Install dependencies:

```bash
npm install
```

Start the server:

```bash
node server.js
```

Open:

```text
http://localhost:4173
```

If port `4173` is busy:

```bash
PORT=5173 node server.js
```

## Environment Variables

For local development, the app works without MongoDB and saves data to `data/hangouts.json`.

For production, set:

```text
HOST=0.0.0.0
MONGODB_URI=your_mongodb_atlas_connection_string
MONGODB_DB=organizer_autopilot
```

Use `.env.example` as a reference, but do not commit a real `.env` file.

## Deploy

This app needs a Node web service because it has a backend API.

Recommended setup:

1. Push this repo to GitHub.
2. Create a MongoDB Atlas cluster.
3. Create a Render **Web Service**.
4. Connect the GitHub repo.
5. Set:

```text
Build Command: npm install
Start Command: npm start
```

6. Add environment variables in Render:

```text
HOST=0.0.0.0
MONGODB_URI=your_mongodb_atlas_connection_string
MONGODB_DB=organizer_autopilot
```

## Updating The Live App

After making code changes:

```bash
git add .
git commit -m "Describe the update"
git push
```

If Render is connected to the repo, it can redeploy automatically after each push.

## Notes

- Host links include a private `host` token. Do not share the host link with everyone.
- Guest links only include the `hangout` id.
- Local data in `data/` is ignored by Git.
