const test = require('node:test');
const assert = require('assert');
const request = require('supertest');
process.env.DASHSCOPE_API_KEY = 'test';
const app = require('../server');

test('POST /analyze without image returns 400', async () => {
  const res = await request(app).post('/analyze');
  assert.strictEqual(res.statusCode, 400);
  assert.deepStrictEqual(res.body, { error: 'Image file is required' });
});

test('POST /analyze rejects non-image uploads', async () => {
  const res = await request(app)
    .post('/analyze')
    .attach('image', Buffer.from('not an image'), {
      filename: 'notes.txt',
      contentType: 'text/plain'
    });

  assert.strictEqual(res.statusCode, 400);
  assert.deepStrictEqual(res.body, { error: 'Only image uploads are supported' });
});

test('POST /analyze rejects oversized image uploads', async () => {
  const res = await request(app)
    .post('/analyze')
    .attach('image', Buffer.alloc(5 * 1024 * 1024 + 1), {
      filename: 'large.jpg',
      contentType: 'image/jpeg'
    });

  assert.strictEqual(res.statusCode, 400);
  assert.deepStrictEqual(res.body, { error: 'Image file must be 5MB or smaller' });
});
