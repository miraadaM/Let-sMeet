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
