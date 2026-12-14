# Database Setup & Verification Guide

This project uses **MongoDB** with **Mongoose** for persistent storage of To-Do tasks.

## 1. Environment Configuration

1. Copy `.env.example` to `.env` in the project root:
   ```bash
   cp .env.example .env
   ```
2. Update `.env` with your MongoDB connection string (`MONGODB_URI`) and desired `PORT`:
   ```env
   PORT=5000
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/todo_app?retryWrites=true&w=majority
   NODE_ENV=development
   ```

### Option A: MongoDB Atlas (Cloud)
1. Create or sign in to a [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) account and open your cluster.
2. Under **Network Access**, ensure your current IP address (or `0.0.0.0/0` for development) is whitelisted.
3. Under **Database Access**, ensure your database user has read/write permissions.
4. Copy the driver connection string (`mongodb+srv://...`) into `MONGODB_URI` in `.env`, specifying a database name (e.g., `todo_app`) before the `?` query string.

### Option B: Local MongoDB Instance
1. Start your local `mongod` service:
   ```bash
   sudo systemctl start mongod
   ```
2. Set `MONGODB_URI` in `.env` to:
   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/todo_app
   ```

## 2. Installing Dependencies & Running the Server

```bash
npm install
npm start
```

When connected successfully, the console outputs:
```text
MongoDB connected: <cluster-host>
Server is running on http://localhost:5000
```

## 3. Testing the Live Endpoints

You can test the API using:
- **Postman**: Import `postman_collection.json` and run the requests in order.
- **VS Code REST Client**: Open `api.http` and click **Send Request** above any endpoint.
- **Automated Test Suite**: Run `npm test` to verify all CRUD endpoints, validation, 404 handling, and global 500 error handling.
