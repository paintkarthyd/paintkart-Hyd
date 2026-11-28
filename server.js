// PAINTKART HYDERABAD - Web Server & Booking Management System
// Built using Node.js native standard libraries - Zero external npm dependencies required!

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const BOOKINGS_FILE = path.join(DATA_DIR, 'bookings.json');
const ADMIN_FILE = path.join(DATA_DIR, 'admin.json');

// Ensure data folder exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// In-memory sessions map
const sessions = new Map();

// MIME Types Map
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

// Helper: Read Bookings
function getBookings() {
  try {
    if (!fs.existsSync(BOOKINGS_FILE)) {
      fs.writeFileSync(BOOKINGS_FILE, '[]', 'utf8');
      return [];
    }
    const data = fs.readFileSync(BOOKINGS_FILE, 'utf8');
    return JSON.parse(data || '[]');
  } catch (err) {
    console.error('Error reading bookings:', err);
    return [];
  }
}

// Helper: Save Bookings atomically
function saveBookings(bookings) {
  try {
    const tmp = `${BOOKINGS_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(bookings, null, 2), 'utf8');
    fs.renameSync(tmp, BOOKINGS_FILE);
    return true;
  } catch (err) {
    console.error('Error saving bookings:', err);
    return false;
  }
}

// Helper: Read Admin Configuration
function getAdminConfig() {
  try {
    if (!fs.existsSync(ADMIN_FILE)) {
      const defaultAdmin = {
        username: 'admin',
        passwordHash: 'paintkart2026',
        ownerPhone: '+916301965520',
        ownerEmail: 'paintkart.hyd@gmail.com',
        companyName: 'PAINTKART',
        tagline: 'Painting with Purpose. Delivering with Trust.'
      };
      fs.writeFileSync(ADMIN_FILE, JSON.stringify(defaultAdmin, null, 2), 'utf8');
      return defaultAdmin;
    }
    return JSON.parse(fs.readFileSync(ADMIN_FILE, 'utf8'));
  } catch (err) {
    return {
      username: 'admin',
      passwordHash: 'paintkart2026',
      ownerPhone: '+916301965520'
    };
  }
}

// Helper: Save Admin Configuration
function saveAdminConfig(config) {
  fs.writeFileSync(ADMIN_FILE, JSON.stringify(config, null, 2), 'utf8');
}

// Helper: Parse Cookies
function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach(cookie => {
    const parts = cookie.split('=');
    if (parts.length === 2) {
      cookies[parts[0].trim()] = decodeURIComponent(parts[1].trim());
    }
  });
  return cookies;
}

// Helper: Read JSON Body from request
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 2e6) { // 2MB limit
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        // Try urlencoded if JSON parse fails
        try {
          const params = new URLSearchParams(body);
          const obj = {};
          for (const [key, value] of params.entries()) {
            obj[key] = value;
          }
          resolve(obj);
        } catch (e) {
          reject(new Error('Invalid request body'));
        }
      }
    });
    req.on('error', reject);
  });
}

// Helper: Send JSON Response
function sendJson(res, statusCode, data, headers = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    ...headers
  });
  res.end(JSON.stringify(data));
}

// Helper: Authenticate Admin
function isAuthenticated(req) {
  const cookies = parseCookies(req.headers.cookie);
  const authHeader = req.headers.authorization;
  const token = cookies.pk_token || (authHeader ? authHeader.replace(/^Bearer\s+/i, '') : null);

  if (!token || !sessions.has(token)) {
    return false;
  }
  return sessions.get(token);
}

// Main HTTP Request Handler
const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // Handle CORS preflight
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  // ================= API ENDPOINTS =================

  // 1. Submit Booking / Consultation Enquiry
  if (method === 'POST' && pathname === '/api/bookings') {
    try {
      const data = await parseBody(req);
      const {
        name,
        phone,
        email,
        projectType,
        service,
        location,
        areaScope,
        preferredDate,
        notes
      } = data;

      if (!name || !phone || !service || !location) {
        return sendJson(res, 400, { error: 'Name, phone, service, and location are required.' });
      }

      const bookings = getBookings();
      const adminConfig = getAdminConfig();

      // Generate unique ID: PK-YYYYMMDD-XXXX
      const today = new Date();
      const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const bookingId = `PK-${dateStr}-${randomSuffix}`;

      const newBooking = {
        id: bookingId,
        name: String(name).trim(),
        phone: String(phone).trim(),
        email: email ? String(email).trim() : '',
        projectType: projectType ? String(projectType).trim() : 'General Painting',
        service: String(service).trim(),
        location: String(location).trim(),
        areaScope: areaScope ? String(areaScope).trim() : 'Not specified',
        preferredDate: preferredDate ? String(preferredDate).trim() : 'Flexible / Earliest available',
        notes: notes ? String(notes).trim() : '',
        status: 'New',
        adminNotes: '',
        createdAt: new Date().toISOString()
      };

      bookings.unshift(newBooking);
      saveBookings(bookings);

      // Clean owner phone number
      const ownerNumber = (adminConfig.ownerPhone || '916301965520').replace(/[^0-9]/g, '');

      // Construct WhatsApp message text
      const waText = 
`*NEW PAINTING BOOKING / INQUIRY* 🎨
*PAINTKART - Hyderabad*
──────────────────────
📋 *Ref ID:* ${newBooking.id}
👤 *Client Name:* ${newBooking.name}
📞 *Phone:* ${newBooking.phone}
${newBooking.email ? `📧 *Email:* ${newBooking.email}\n` : ''}🏢 *Project Type:* ${newBooking.projectType}
🛠️ *Service Required:* ${newBooking.service}
📍 *Location in Hyderabad:* ${newBooking.location}
📐 *Scope / Area:* ${newBooking.areaScope}
📅 *Preferred Service Date:* ${newBooking.preferredDate}
${newBooking.notes ? `📝 *Requirements / Notes:* ${newBooking.notes}\n` : ''}──────────────────────
_Submitted via Paintkart Portal at ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}_`;

      const waUrl = `https://wa.me/${ownerNumber}?text=${encodeURIComponent(waText)}`;

      const emailSubject = encodeURIComponent(`[New Booking ${newBooking.id}] ${newBooking.name} - ${newBooking.service}`);
      const emailBody = encodeURIComponent(
`NEW PAINTING BOOKING / INQUIRY - PAINTKART HYDERABAD
─────────────────────────────────────────────
Ref ID: ${newBooking.id}
Client Name: ${newBooking.name}
Phone: ${newBooking.phone}
Email: ${newBooking.email || 'N/A'}
Project Type: ${newBooking.projectType || 'General'}
Service Required: ${newBooking.service}
Location in Hyderabad: ${newBooking.location}
Scope / Area: ${newBooking.areaScope || 'N/A'}
Preferred Service Date: ${newBooking.preferredDate || 'Earliest available'}
Notes / Requirements: ${newBooking.notes || 'None provided'}
─────────────────────────────────────────────
Submitted via Paintkart Official Portal`
      );
      const emailUrl = `mailto:${adminConfig.ownerEmail || 'paintkart.hyd@gmail.com'}?subject=${emailSubject}&body=${emailBody}`;

      return sendJson(res, 201, {
        success: true,
        message: 'Your painting booking was recorded successfully!',
        booking: newBooking,
        ownerEmail: adminConfig.ownerEmail || 'paintkart.hyd@gmail.com',
        waUrl: waUrl,
        emailUrl: emailUrl,
        waText: waText
      });
    } catch (err) {
      console.error('Booking submission error:', err);
      return sendJson(res, 500, { error: 'Failed to process booking.' });
    }
  }

  // 2. Admin Login
  if (method === 'POST' && pathname === '/api/auth/login') {
    try {
      const data = await parseBody(req);
      const { username, password } = data;
      const adminConfig = getAdminConfig();

      if (username === adminConfig.username && password === adminConfig.passwordHash) {
        const token = crypto.randomBytes(32).toString('hex');
        sessions.set(token, {
          username: adminConfig.username,
          loggedInAt: new Date().toISOString()
        });

        const cookieValue = `pk_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`;
        return sendJson(res, 200, {
          success: true,
          message: 'Logged in successfully',
          token,
          user: { username: adminConfig.username }
        }, { 'Set-Cookie': cookieValue });
      }

      return sendJson(res, 401, { error: 'Invalid username or password' });
    } catch (err) {
      return sendJson(res, 500, { error: 'Login error' });
    }
  }

  // 3. Admin Logout
  if (method === 'POST' && pathname === '/api/auth/logout') {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies.pk_token;
    if (token) sessions.delete(token);

    const cookieValue = `pk_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
    return sendJson(res, 200, { success: true, message: 'Logged out successfully' }, { 'Set-Cookie': cookieValue });
  }

  // 4. Verify Admin Session
  if (method === 'GET' && pathname === '/api/auth/me') {
    const session = isAuthenticated(req);
    if (session) {
      return sendJson(res, 200, { authenticated: true, user: session });
    }
    return sendJson(res, 200, { authenticated: false });
  }

  // 5. Change Admin Password
  if (method === 'POST' && pathname === '/api/auth/change-password') {
    const session = isAuthenticated(req);
    if (!session) return sendJson(res, 401, { error: 'Unauthorized' });

    try {
      const data = await parseBody(req);
      const { currentPassword, newPassword } = data;
      const config = getAdminConfig();

      if (currentPassword !== config.passwordHash) {
        return sendJson(res, 400, { error: 'Current password does not match' });
      }
      if (!newPassword || newPassword.length < 5) {
        return sendJson(res, 400, { error: 'New password must be at least 5 characters' });
      }

      config.passwordHash = newPassword;
      saveAdminConfig(config);
      return sendJson(res, 200, { success: true, message: 'Password updated successfully' });
    } catch (err) {
      return sendJson(res, 500, { error: 'Failed to update password' });
    }
  }

  // 6. List Bookings (Admin Only)
  if (method === 'GET' && pathname === '/api/bookings') {
    const session = isAuthenticated(req);
    if (!session) return sendJson(res, 401, { error: 'Unauthorized' });

    try {
      let bookings = getBookings();
      const status = parsedUrl.searchParams.get('status');
      const search = parsedUrl.searchParams.get('search');
      const limit = parsedUrl.searchParams.get('limit');

      if (status && status.toLowerCase() !== 'all') {
        bookings = bookings.filter(b => (b.status || '').toLowerCase() === status.toLowerCase());
      }

      if (search) {
        const q = search.toLowerCase().trim();
        bookings = bookings.filter(b => 
          (b.id && b.id.toLowerCase().includes(q)) ||
          (b.name && b.name.toLowerCase().includes(q)) ||
          (b.phone && b.phone.toLowerCase().includes(q)) ||
          (b.email && b.email.toLowerCase().includes(q)) ||
          (b.location && b.location.toLowerCase().includes(q)) ||
          (b.service && b.service.toLowerCase().includes(q)) ||
          (b.projectType && b.projectType.toLowerCase().includes(q))
        );
      }

      if (limit) {
        bookings = bookings.slice(0, parseInt(limit, 10));
      }

      return sendJson(res, 200, {
        success: true,
        total: bookings.length,
        bookings
      });
    } catch (err) {
      return sendJson(res, 500, { error: 'Failed to retrieve bookings' });
    }
  }

  // 7. Update Booking Status & Admin Notes (Admin Only)
  if (method === 'PATCH' && pathname.startsWith('/api/bookings/')) {
    const session = isAuthenticated(req);
    if (!session) return sendJson(res, 401, { error: 'Unauthorized' });

    try {
      const id = pathname.replace('/api/bookings/', '').trim();
      const data = await parseBody(req);
      const { status, adminNotes } = data;

      const bookings = getBookings();
      const index = bookings.findIndex(b => b.id === id);

      if (index === -1) {
        return sendJson(res, 404, { error: 'Booking not found' });
      }

      if (status) bookings[index].status = status;
      if (adminNotes !== undefined) bookings[index].adminNotes = adminNotes;
      bookings[index].updatedAt = new Date().toISOString();

      saveBookings(bookings);

      return sendJson(res, 200, {
        success: true,
        message: 'Booking updated successfully',
        booking: bookings[index]
      });
    } catch (err) {
      return sendJson(res, 500, { error: 'Failed to update booking' });
    }
  }

  // 8. Delete a Booking (Admin Only)
  if (method === 'DELETE' && pathname.startsWith('/api/bookings/')) {
    const session = isAuthenticated(req);
    if (!session) return sendJson(res, 401, { error: 'Unauthorized' });

    try {
      const id = pathname.replace('/api/bookings/', '').trim();
      let bookings = getBookings();
      const initialCount = bookings.length;
      bookings = bookings.filter(b => b.id !== id);

      if (bookings.length === initialCount) {
        return sendJson(res, 404, { error: 'Booking not found' });
      }

      saveBookings(bookings);
      return sendJson(res, 200, { success: true, message: 'Booking deleted successfully' });
    } catch (err) {
      return sendJson(res, 500, { error: 'Failed to delete booking' });
    }
  }

  // 9. Statistics (Admin Only)
  if (method === 'GET' && pathname === '/api/stats') {
    const session = isAuthenticated(req);
    if (!session) return sendJson(res, 401, { error: 'Unauthorized' });

    try {
      const bookings = getBookings();
      const counts = {
        total: bookings.length,
        new: 0,
        contacted: 0,
        scheduled: 0,
        inProgress: 0,
        completed: 0,
        cancelled: 0
      };

      const serviceCounts = {};

      bookings.forEach(b => {
        const st = (b.status || 'new').toLowerCase();
        if (st === 'new') counts.new++;
        else if (st === 'contacted') counts.contacted++;
        else if (st === 'site visit scheduled') counts.scheduled++;
        else if (st === 'work in progress') counts.inProgress++;
        else if (st === 'completed') counts.completed++;
        else if (st === 'cancelled') counts.cancelled++;

        const s = b.service || 'Other';
        serviceCounts[s] = (serviceCounts[s] || 0) + 1;
      });

      return sendJson(res, 200, { success: true, counts, serviceCounts });
    } catch (err) {
      return sendJson(res, 500, { error: 'Failed to calculate statistics' });
    }
  }

  // 10. Export to CSV (Admin Only)
  if (method === 'GET' && pathname === '/api/export-csv') {
    const session = isAuthenticated(req);
    if (!session) return sendJson(res, 401, { error: 'Unauthorized' });

    try {
      const bookings = getBookings();
      const headers = [
        'Booking ID',
        'Created Date',
        'Client Name',
        'Phone Number',
        'Email',
        'Project Type',
        'Service Required',
        'Hyderabad Location',
        'Scope / Area',
        'Preferred Inspection Date',
        'Status',
        'Client Notes',
        'Admin Notes'
      ];

      const esc = (v) => {
        if (v === null || v === undefined) return '""';
        return `"${String(v).replace(/"/g, '""')}"`;
      };

      const rows = bookings.map(b => [
        esc(b.id),
        esc(new Date(b.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })),
        esc(b.name),
        esc(b.phone),
        esc(b.email),
        esc(b.projectType),
        esc(b.service),
        esc(b.location),
        esc(b.areaScope),
        esc(b.preferredDate),
        esc(b.status),
        esc(b.notes),
        esc(b.adminNotes)
      ]);

      const csvData = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');

      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="paintkart-bookings-${Date.now()}.csv"`
      });
      return res.end(csvData);
    } catch (err) {
      return sendJson(res, 500, { error: 'Failed to export CSV' });
    }
  }

  // ================= STATIC FILE SERVING =================
  let filePath = '';

  if (pathname === '/' || pathname === '/index.html') {
    filePath = path.join(PUBLIC_DIR, 'index.html');
  } else if (pathname === '/admin' || pathname === '/admin.html') {
    filePath = path.join(PUBLIC_DIR, 'admin.html');
  } else {
    // Sanitize path to prevent directory traversal
    const safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
    filePath = path.join(PUBLIC_DIR, safePath);
  }

  // Check if file exists
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end('<h1>404 Not Found</h1><p>The requested page or resource could not be found.</p><p><a href="/">Back to Paintkart Home</a></p>');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache'
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
});

server.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(`🎨 PAINTKART - Professional Painting & Contracting`);
  console.log(`🌐 Website URL:  http://localhost:${PORT}`);
  console.log(`🔑 Admin Portal: http://localhost:${PORT}/admin.html`);
  console.log(`📱 Owner Mobile: +91 63019 65520`);
  console.log(`📍 Hyderabad, Telangana`);
  console.log(`===============================================`);
});
