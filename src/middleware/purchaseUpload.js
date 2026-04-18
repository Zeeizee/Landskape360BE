import fs from 'fs';
import path from 'path';
import multer from 'multer';

const uploadRoot = path.join(process.cwd(), 'uploads', 'purchases');

function ensureDir() {
  fs.mkdirSync(uploadRoot, { recursive: true });
}

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureDir();
    cb(null, uploadRoot);
  },
  filename(_req, file, cb) {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safe}`);
  },
});

const allowed = /\.(jpe?g|png|bmp|docx?|pdf)$/i;

export const purchaseAttachmentUpload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (!allowed.test(file.originalname)) {
      return cb(new Error('Allowed files: JPG, JPEG, PNG, BMP, DOC, DOCX, PDF'));
    }
    cb(null, true);
  },
});

export function relativeUploadPath(filename) {
  return `purchases/${filename}`;
}
