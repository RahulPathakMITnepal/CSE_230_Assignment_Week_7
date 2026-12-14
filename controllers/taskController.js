const mongoose = require('mongoose');
const Task = require('../models/Task');

const ALLOWED_FIELDS = ['title', 'description', 'isCompleted', 'dueDate'];

/**
 * Extracts only permitted task fields from a request body.
 */
function pickTaskFields(body) {
  const payload = {};
  for (const field of ALLOWED_FIELDS) {
    if (body[field] !== undefined) {
      payload[field] = body[field];
    }
  }
  return payload;
}

/**
 * POST /api/tasks
 * Creates a new task after validating required fields.
 */
async function createTask(req, res, next) {
  try {
    if (!req.body || typeof req.body !== 'object') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Request body must be a valid JSON object',
      });
    }

    const { title } = req.body;
    if (typeof title !== 'string' || title.trim().length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Task title is required and must be a non-empty string',
      });
    }

    const taskData = pickTaskFields(req.body);
    const task = await Task.create(taskData);

    return res.status(201).json(task);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/tasks
 * Retrieves all tasks, with optional ?completed=true|false filtering.
 */
async function getAllTasks(req, res, next) {
  try {
    const filter = {};
    const { completed } = req.query;

    if (completed !== undefined) {
      if (completed !== 'true' && completed !== 'false') {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Query parameter "completed" must be "true" or "false"',
        });
      }
      filter.isCompleted = completed === 'true';
    }

    const tasks = await Task.find(filter).sort({ createdAt: -1 });
    return res.status(200).json(tasks);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/tasks/:id
 * Retrieves a single task by its unique ID.
 */
async function getTaskById(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid task ID format',
      });
    }

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({
        error: 'Not Found',
        message: `Task with ID ${id} was not found`,
      });
    }

    return res.status(200).json(task);
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/tasks/:id & PATCH /api/tasks/:id
 * Updates an existing task and returns the updated document.
 */
async function updateTask(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid task ID format',
      });
    }

    if (!req.body || typeof req.body !== 'object') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Request body must be a valid JSON object',
      });
    }

    const updates = pickTaskFields(req.body);
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Provide at least one valid field to update (title, description, isCompleted, dueDate)',
      });
    }

    if (
      updates.title !== undefined &&
      (typeof updates.title !== 'string' || updates.title.trim().length === 0)
    ) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Task title must be a non-empty string',
      });
    }

    const updatedTask = await Task.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!updatedTask) {
      return res.status(404).json({
        error: 'Not Found',
        message: `Task with ID ${id} was not found`,
      });
    }

    return res.status(200).json(updatedTask);
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/tasks/:id
 * Removes a task from the database by its unique ID.
 */
async function deleteTask(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid task ID format',
      });
    }

    const deletedTask = await Task.findByIdAndDelete(id);
    if (!deletedTask) {
      return res.status(404).json({
        error: 'Not Found',
        message: `Task with ID ${id} was not found`,
      });
    }

    return res.status(200).json({
      message: 'Task deleted successfully',
      id: deletedTask.id,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createTask,
  getAllTasks,
  getTaskById,
  updateTask,
  deleteTask,
};
