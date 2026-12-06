const { v2: cloudinary } = require('cloudinary');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Multer keeps files in memory (Vercel has a read-only disk), so we stream the buffer to Cloudinary
exports.uploadBuffer = (buffer, folder = 'sahulat/providers') =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder, resource_type: 'auto' }, (err, result) =>
      err ? reject(err) : resolve(result)
    );
    stream.end(buffer);
  });
