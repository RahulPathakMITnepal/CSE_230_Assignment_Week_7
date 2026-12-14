const express = require('express');
const taskRoutes = require('./routes/taskRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Parse incoming JSON request bodies safely
app.use(express.json());

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Mount task REST API routes
app.use('/api/tasks', taskRoutes);

// 404 & global error-handling middleware
app.use(notFound);
app.use(errorHandler);

module.exports = app;
