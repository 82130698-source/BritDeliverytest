# BritDelivery

BritDelivery is a local delivery and store management web application. It includes a React customer and admin interface, a Node.js API, and a MySQL database.

## Requirements

- Windows with [XAMPP](https://www.apachefriends.org/) installed (the MySQL service is required; Apache is optional).
- Node.js **22.13.0 or later** and npm.
- A modern web browser.

## Set up the database

1. Open the XAMPP Control Panel and start **MySQL**.
2. Open phpMyAdmin at `http://localhost/phpmyadmin`.
3. Choose **Import**, select `britdelivery_database.sql` from this project folder, and run the import. The script creates and seeds the `britdelivery` database.

The backend defaults to MySQL at `localhost:3306`, with user `root`, an empty password, and database `britdelivery`. If your XAMPP MySQL settings are different, set the environment variables in the same PowerShell window before starting the backend:

```powershell
$env:DB_HOST = "localhost"
$env:DB_PORT = "3306"
$env:DB_USER = "root"
$env:DB_PASSWORD = ""
$env:DB_NAME = "britdelivery"
```

## Run for development

Use two PowerShell windows.

### 1. Start the API

```powershell
cd C:\Users\DELL\Desktop\britdelivery\server
npm install
npm start
```

The API listens at `http://localhost:4000`. Check that it can start and connect to MySQL at `http://localhost:4000/api/health`.

### 2. Start the frontend

```powershell
cd C:\Users\DELL\Desktop\britdelivery\client
npm install
npm run dev
```

Open the local address printed by Vite, usually `http://localhost:5173`. In development, Vite forwards `/api` requests to the backend on port 4000.

## Run the built application

To serve the built frontend and API together from the Node server:

```powershell
cd C:\Users\DELL\Desktop\britdelivery\client
npm install
npm run build

cd ..\server
npm install
npm start
```

Then open `http://localhost:4000`.

## Project folders

```text
britdelivery/
├── britdelivery_database.sql   # MySQL schema and starter data
├── client/                     # React frontend and Vite configuration
└── server/                     # Node.js API and MySQL data access
```

## Submission notes

Submit the project source, including `britdelivery_database.sql` and this README. Do not include `node_modules`, generated `client/dist`, or real database passwords. The SQL file contains starter/demo data for local evaluation.
