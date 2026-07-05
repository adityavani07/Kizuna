const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure upload directories exist
const dirs = ['uploads/avatars', 'uploads/banners', 'uploads/posts'];
dirs.forEach(dir => {
  const fullPath = path.join(__dirname, '../../', dir);
  if (!fs.existsSync(fullPath)) fs.mkdirSync(fullPath, { recursive: true });
});

function createStorage(subDir) {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, path.join(__dirname, '../../uploads/', subDir));
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      const name = `${req.userId}-${Date.now()}${ext}`;
      cb(null, name);
    },
  });
}

const fileFilter = (req, file, cb) => {
  const allowed = /\.(jpg|jpeg|png|gif|webp)$/i;
  if (allowed.test(path.extname(file.originalname))) {
    cb(null, true);
  } else {
    cb(new Error('Only image files (jpg, png, gif, webp) are allowed'), false);
  }
};

const avatarUpload = multer({
  storage: createStorage('avatars'),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter,
}).single('avatar');

const bannerUpload = multer({
  storage: createStorage('banners'),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter,
}).single('banner');

const postImageUpload = multer({
  storage: createStorage('posts'),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter,
}).array('images', 4); // up to 4 images

module.exports = { avatarUpload, bannerUpload, postImageUpload };
