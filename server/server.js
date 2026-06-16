const express = require('express');
const multer = require('multer');
const fs = require('fs/promises');
const path = require('path');
const OpenAI = require('openai');

const app = express();
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const UPLOAD_DIR = path.join(__dirname, 'uploads');

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

async function removeUploadedFile(filePath) {
  if (!filePath) return;

  try {
    await fs.unlink(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error('Failed to remove uploaded file', err);
    }
  }
}

const upload = multer({
  dest: UPLOAD_DIR,
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES
  },
  fileFilter(req, file, cb) {
    if (!file.mimetype || !file.mimetype.startsWith('image/')) {
      cb(badRequest('Only image uploads are supported'));
      return;
    }

    cb(null, true);
  }
});

// configure with your DashScope (Qwen) API key
const client = new OpenAI({
  apiKey: process.env.DASHSCOPE_API_KEY,
  baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1'
});

app.post('/analyze', upload.single('image'), async (req, res) => {
  const imagePath = req.file && req.file.path;

  try {
    if (!req.file) {
      res.status(400).json({ error: 'Image file is required' });
      return;
    }

    const imageData = await fs.readFile(imagePath);
    const base64Image = imageData.toString('base64');

    const completion = await client.chat.completions.create({
      model: 'qwen-vl-plus',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful assistant that estimates food calories from an image.'
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Please estimate the calories in this meal. Only return a number in kcal.'
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:${req.file.mimetype};base64,${base64Image}`
              }
            }
          ]
        }
      ]
    });

    const responseText = completion.choices[0].message.content.trim();
    res.json({ calorie: responseText });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to analyze image' });
  } finally {
    await removeUploadedFile(imagePath);
  }
});

app.use((err, req, res, next) => {
  if (err.statusCode === 400) {
    res.status(400).json({ error: err.message });
    return;
  }

  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({ error: 'Image file must be 5MB or smaller' });
    return;
  }

  next(err);
});

if (require.main === module) {
  app.listen(3000, () => {
    console.log('Server running on port 3000');
  });
}

module.exports = app;
