import multer from 'multer';

// Keeps the uploaded resume in memory (req.file). The controller then saves it to MongoDB.
export const uploadResume = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  defParamCharset: 'utf8',
}).single('file');
