const express = require('express');
const QRCode = require('qrcode');
const os = require('os');
const { authenticate, requireAdmin } = require('../middleware/auth');
const router = express.Router();

// Helper function to get machine IP from request
const getMachineIP = (req) => {
  // First check environment variable
  if (process.env.CLIENT_URL) {
    return process.env.CLIENT_URL;
  }

  // Get machine network IP (for phone access)
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      // Get first IPv4 address that's not internal
      if (iface.family === 'IPv4' && !iface.internal) {
        return `http://${iface.address}:5173`;
      }
    }
  }

  // Fallback to localhost if no network IP found
  return 'http://localhost:5173';
};

// Generate QR for a table or general ordering
router.get('/generate', async (req, res) => {
  try {
    const { table, type = 'general' } = req.query;
    const clientUrl = getMachineIP(req);

    let targetUrl;
    if (type === 'table' && table) {
      targetUrl = `${clientUrl}/menu?table=${table}&type=dine-in`;
    } else {
      targetUrl = `${clientUrl}/menu`;
    }

    console.log(`📱 QR Code URL: ${targetUrl}`);

    const qrDataUrl = await QRCode.toDataURL(targetUrl, {
      width: 300,
      margin: 2,
      color: { dark: '#1a1a2e', light: '#ffffff' },
    });

    res.json({ qrCode: qrDataUrl, url: targetUrl, table, type });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Generate QR as SVG for printing
router.get('/svg', async (req, res) => {
  try {
    const { table, type = 'general' } = req.query;
    const clientUrl = getMachineIP(req);

    let targetUrl;
    if (type === 'table' && table) {
      targetUrl = `${clientUrl}/menu?table=${table}&type=dine-in`;
    } else {
      targetUrl = `${clientUrl}/menu`;
    }

    const svg = await QRCode.toString(targetUrl, { type: 'svg' });
    res.setHeader('Content-Type', 'image/svg+xml');
    res.send(svg);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
