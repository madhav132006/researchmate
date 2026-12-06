import multer from 'multer';
import path from 'path';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.txt', '.md']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'text/markdown',
  'application/octet-stream', // some browsers send octet-stream for .md
]);

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

const storage = multer.memoryStorage();

const uploader = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return cb(
        new Error(
          `Unsupported file format "${ext || file.mimetype}". Supported formats: PDF (.pdf), Plain Text (.txt), Markdown (.md).`
        )
      );
    }
    if (file.mimetype && !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      // Still allow if extension is explicitly .md/.txt/.pdf and mimetype is text/*
      if (!file.mimetype.startsWith('text/')) {
        return cb(
          new Error(`Unsupported file MIME type "${file.mimetype}". Please upload a valid PDF, TXT, or MD file.`)
        );
      }
    }
    cb(null, true);
  },
});

export function uploadSingleDocument(req, res, next) {
  uploader.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File exceeds the 15 MB upload limit.' });
    }
    return res.status(400).json({ error: err.message || 'Invalid file upload.' });
  });
}
