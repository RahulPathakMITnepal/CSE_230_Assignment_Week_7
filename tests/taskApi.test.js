const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const app = require('../app');
const Task = require('../models/Task');

let server;
let baseUrl;
const store = new Map();

// Save original Mongoose methods so we can restore them after tests
const originalMethods = {
  create: Task.create,
  find: Task.find,
  findById: Task.findById,
  findByIdAndUpdate: Task.findByIdAndUpdate,
  findByIdAndDelete: Task.findByIdAndDelete,
};

test.before(async () => {
  // Back Task persistence with real Mongoose Task instances in an in-memory Map
  Task.create = async (data) => {
    const doc = new Task(data);
    await doc.validate();
    doc.createdAt = new Date();
    doc.updatedAt = new Date();
    store.set(doc.id, doc);
    return doc;
  };

  Task.find = (filter = {}) => {
    let results = Array.from(store.values());
    if (filter.isCompleted !== undefined) {
      results = results.filter((doc) => doc.isCompleted === filter.isCompleted);
    }
    return {
      sort: async () =>
        results.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    };
  };

  Task.findById = async (id) => store.get(id) || null;

  Task.findByIdAndUpdate = async (id, updates, options = {}) => {
    const existing = store.get(id);
    if (!existing) return null;

    Object.assign(existing, updates);
    existing.updatedAt = new Date();
    if (options.runValidators) {
      await existing.validate();
    }
    return existing;
  };

  Task.findByIdAndDelete = async (id) => {
    const existing = store.get(id);
    if (!existing) return null;
    store.delete(id);
    return existing;
  };

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  Object.assign(Task, originalMethods);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Task Mongoose schema enforces required title, max 100 chars, trim, and defaults', () => {
  const emptyDoc = new Task({});
  const emptyErr = emptyDoc.validateSync();
  assert.ok(emptyErr.errors.title);

  const longDoc = new Task({ title: 'x'.repeat(101) });
  const longErr = longDoc.validateSync();
  assert.ok(longErr.errors.title);

  const validDoc = new Task({ title: '  Trimmed Title  ' });
  assert.equal(validDoc.validateSync(), undefined);
  const json = validDoc.toJSON();
  assert.equal(json.title, 'Trimmed Title');
  assert.equal(json.isCompleted, false);
  assert.ok(json.id);
  assert.equal(json._id, undefined);
  assert.equal(json.__v, undefined);
});

test('POST /api/tasks creates a task and returns 201', async () => {
  const res = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: '  Test Task 1  ',
      description: 'Verify persistence and defaults',
      dueDate: '2026-12-25T12:00:00.000Z',
    }),
  });

  assert.equal(res.status, 201);
  const body = await res.json();
  assert.ok(body.id);
  assert.equal(body.title, 'Test Task 1');
  assert.equal(body.description, 'Verify persistence and defaults');
  assert.equal(body.isCompleted, false);
  assert.ok(body.createdAt);
  assert.ok(body.updatedAt);
});

test('POST /api/tasks returns 400 when title is missing or exceeds 100 chars', async () => {
  const missingTitleRes = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ description: 'No title' }),
  });
  assert.equal(missingTitleRes.status, 400);

  const longTitleRes = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'a'.repeat(101) }),
  });
  assert.equal(longTitleRes.status, 400);
});

test('POST /api/tasks returns 400 on malformed JSON', async () => {
  const res = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{ invalid json',
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error, 'Bad Request');
});

test('GET /api/tasks returns all tasks and supports ?completed=true|false', async () => {
  const createCompleted = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Completed Task', isCompleted: true }),
  });
  assert.equal(createCompleted.status, 201);
  const completedTask = await createCompleted.json();

  const allRes = await fetch(`${baseUrl}/api/tasks`);
  assert.equal(allRes.status, 200);
  const allTasks = await allRes.json();
  assert.ok(Array.isArray(allTasks));
  assert.ok(allTasks.some((t) => t.id === completedTask.id));

  const completedRes = await fetch(`${baseUrl}/api/tasks?completed=true`);
  assert.equal(completedRes.status, 200);
  const completedTasks = await completedRes.json();
  assert.ok(completedTasks.length >= 1);
  assert.ok(completedTasks.every((t) => t.isCompleted === true));

  const incompleteRes = await fetch(`${baseUrl}/api/tasks?completed=false`);
  assert.equal(incompleteRes.status, 200);
  const incompleteTasks = await incompleteRes.json();
  assert.ok(incompleteTasks.every((t) => t.isCompleted === false));

  const invalidQueryRes = await fetch(`${baseUrl}/api/tasks?completed=maybe`);
  assert.equal(invalidQueryRes.status, 400);
});

test('GET /api/tasks/:id returns 200 for existing task and 404 for missing ID', async () => {
  const targetId = Array.from(store.keys())[0];
  const res = await fetch(`${baseUrl}/api/tasks/${targetId}`);
  assert.equal(res.status, 200);
  const task = await res.json();
  assert.equal(task.id, targetId);

  const nonExistentId = new mongoose.Types.ObjectId().toString();
  const notFoundRes = await fetch(`${baseUrl}/api/tasks/${nonExistentId}`);
  assert.equal(notFoundRes.status, 404);

  const invalidIdRes = await fetch(`${baseUrl}/api/tasks/not-an-object-id`);
  assert.equal(invalidIdRes.status, 400);
});

test('PATCH & PUT /api/tasks/:id update task and return 200, or 404 if missing', async () => {
  const targetId = Array.from(store.keys())[0];

  const patchRes = await fetch(`${baseUrl}/api/tasks/${targetId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isCompleted: true, title: 'Updated Task Title' }),
  });
  assert.equal(patchRes.status, 200);
  const patched = await patchRes.json();
  assert.equal(patched.isCompleted, true);
  assert.equal(patched.title, 'Updated Task Title');

  const putRes = await fetch(`${baseUrl}/api/tasks/${targetId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ description: 'Updated via PUT' }),
  });
  assert.equal(putRes.status, 200);
  const putBody = await putRes.json();
  assert.equal(putBody.description, 'Updated via PUT');

  const nonExistentId = new mongoose.Types.ObjectId().toString();
  const notFoundRes = await fetch(`${baseUrl}/api/tasks/${nonExistentId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isCompleted: true }),
  });
  assert.equal(notFoundRes.status, 404);
});

test('DELETE /api/tasks/:id deletes task and returns 200, then 404 on subsequent requests', async () => {
  const targetId = Array.from(store.keys())[0];

  const delRes = await fetch(`${baseUrl}/api/tasks/${targetId}`, {
    method: 'DELETE',
  });
  assert.equal(delRes.status, 200);

  const getAfterDel = await fetch(`${baseUrl}/api/tasks/${targetId}`);
  assert.equal(getAfterDel.status, 404);

  const delAgain = await fetch(`${baseUrl}/api/tasks/${targetId}`, {
    method: 'DELETE',
  });
  assert.equal(delAgain.status, 404);
});

test('Global error handler returns clean 500 without leaking stack traces on unexpected errors', async () => {
  const stubbedFind = Task.find;
  Task.find = () => {
    throw new Error('Simulated database connection drop');
  };

  try {
    const res = await fetch(`${baseUrl}/api/tasks`);
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.error, 'Internal Server Error');
    assert.equal(body.stack, undefined);
    assert.ok(!JSON.stringify(body).includes('Simulated database connection drop'));
  } finally {
    Task.find = stubbedFind;
  }
});
