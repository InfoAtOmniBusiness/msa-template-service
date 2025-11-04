// msa-template-service.js
const express = require('express');
const multer = require('multer');
const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');

const upload = multer();
const app = express();

app.use(express.json());

// Simple health endpoint
app.get('/', (req, res) => {
  res.send('MSA Template Service OK');
});

// POST /fill-docx
// - expects multipart/form-data with:
//    - file: the .docx file binary
//    - data: JSON string containing { placeholders: {key: value, ...} }
// - protected with a simple API key in header 'x-api-key'
app.post('/fill-docx', upload.single('file'), (req, res) => {
  try {
    // Simple API key check
    const apiKey = process.env.SECRET_API_KEY || '';
    const provided = req.header('x-api-key') || '';
    if (!apiKey || provided !== apiKey) {
      return res.status(401).send('Unauthorized');
    }

    if (!req.file) {
      return res.status(400).send('Missing file');
    }

    if (!req.body.data) {
      return res.status(400).send('Missing data field (placeholders JSON)');
    }

    const parsed = JSON.parse(req.body.data);
    const placeholders = parsed.placeholders || {};

    const fileBuffer = req.file.buffer;

    // Load DOCX
    const zip = new PizZip(fileBuffer);
    const doc = new Docxtemplater(zip, { paragraphLoop: true, linebreaks: true });

    // Set data and render
    doc.setData(placeholders);
    try {
      doc.render();
    } catch (error) {
      // Provide helpful error message
      const e = {
        message: error.message,
        name: error.name,
        properties: error.properties,
      };
      console.error('Docx render error:', e);
      return res.status(500).json({ error: 'Error rendering template', details: e });
    }

    const outputBuffer = doc.getZip().generate({ type: 'nodebuffer' });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="filled.docx"');
    res.send(outputBuffer);
  } catch (err) {
    console.error('Server error:', err);
    res.status(500).send('Internal server error');
  }
});

// Listen on port from env
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`MSA Template Service listening on port ${PORT}`);
});
