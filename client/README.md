# BritDelivery

A React/Vite delivery app for local grocery stores, meals, drivers, and order tracking, with a Node.js API and JSON persistence.

## Start the app

Run the frontend and API in separate terminals:

```sh
cd client
npm install
npm run dev
```

```sh
cd server
npm start
```

The API runs at `http://localhost:4000`; Vite forwards `/api` requests to it. Application state is stored in `server/Data.json`. Build the frontend with `cd client && npm run build`. After building, the server can serve `client/dist`.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | admin@brit.test | admin123 |
| Driver | ali@brit.test | driver123 |
| Customer | customer@brit.test | customer123 |

This is a local demo. Demo account passwords are stored in the JSON data file as plain text.
