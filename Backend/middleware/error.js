export function notFound(req, res) {
  res.status(404).json({ message: `No route for ${req.method} ${req.path}.` });
}

// Express 5 sends every error thrown in a controller here.
export function errorHandler(error, req, res, next) {
  // Mongoose validation, for example a missing title.
  if (error.name === 'ValidationError') {
    const fieldErrors = {};
    for (const [path, detail] of Object.entries(error.errors)) {
      const field = path.split('.').pop(); // "education.0.degree" becomes "degree", like the form field.
      fieldErrors[field] = detail.name === 'CastError' ? 'Enter a valid value.' : detail.message;
    }
    return res.status(400).json({ message: Object.values(fieldErrors)[0], fieldErrors });
  }
  // An ID in the URL that is not a valid MongoDB ID.
  if (error.name === 'CastError') return res.status(404).json({ message: 'Resource not found.' });
  // A unique index was violated.
  if (error.code === 11000) return res.status(409).json({ message: 'This already exists.' });
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ message: 'File must be 5 MB or smaller.' });

  const status = error.status ?? 500;
  if (status >= 500) console.error(error);
  res.status(status).json({
    message: status >= 500 ? 'Something went wrong on the server.' : error.message,
    fieldErrors: error.fieldErrors,
  });
}
