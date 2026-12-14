/**
 * Fallback middleware for unmatched routes.
 */
function notFound(req, res, _next) {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.originalUrl} does not exist`,
  });
}

/**
 * Global error-handling middleware.
 * Translates known validation/parsing errors to 400 Bad Request and
 * catches unexpected runtime or database failures as 500 Internal Server Error
 * without exposing stack traces to the client.
 */
function errorHandler(err, _req, res, _next) {
  // Handle malformed JSON payloads from express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Malformed JSON payload',
    });
  }

  // Handle Mongoose schema validation errors
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      error: 'Validation Error',
      message: details.join('; '),
    });
  }

  // Handle Mongoose invalid ObjectId / type cast errors
  if (err.name === 'CastError') {
    return res.status(400).json({
      error: 'Bad Request',
      message: `Invalid value for ${err.path}`,
    });
  }

  // Log full error internally, but return a sanitized 500 response
  console.error('Unhandled server error:', err.message);

  return res.status(500).json({
    error: 'Internal Server Error',
    message: 'An unexpected error occurred while processing your request.',
  });
}

module.exports = {
  notFound,
  errorHandler,
};
