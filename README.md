# CareConnect - Hospital Appointment System

CareConnect is a comprehensive hospital appointment booking and management system. It provides a seamless interface with separate portals for Patients, Doctors, and Administrators.

## Tech Stack
- **Frontend:** React, Vite, TypeScript, Tailwind CSS, Shadcn UI
- **Backend:** Node.js, Express, TypeScript
- **Database:** MySQL

## Features

* **Patient Portal:** Register accounts, search for doctors by specialization, book/manage appointments, and view appointment history.
* **Doctor Dashboard:** View daily active schedules grouped dynamically by dates, mark appointments as completed, and add patient consultation notes.
* **Admin Panel:** Oversee platform statistics, manage doctor profiles, and configure hospital departments.

## Getting Started

Follow these instructions to set up the project on your local machine.

### Prerequisites
- [Node.js](https://nodejs.org/) (v16 or higher recommended)
- [MySQL](https://www.mysql.com/)

### 1. Database Setup
1. Create a MySQL database (e.g., `care_connect`).
2. Run the provided SQL scripts from the `backend` folder to build the schema and insert mock data:
   ```bash
   cd backend
   mysql -u root -p care_connect < schema.sql
   mysql -u root -p care_connect < seed.sql
   ```

### 2. Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file in the `backend` directory with your database credentials:
   ```env
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=care_connect
   PORT=5000
   ```
4. Start the application backend:
   ```bash
   npx tsx server.ts
   ```

### 3. Frontend Setup
1. Open a new terminal and navigate to the frontend directory:
   ```bash
   cd care-connect-main
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. The application will be accessible at: `http://localhost:8080/`

## Project Structure
- `/backend/` - Node.js Express server handling API requests, authentication, and database connections.
- `/care-connect-main/` - React frontend containing all UI components, state management (Context), and page routing.
