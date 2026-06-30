const fs = require('fs')
const path = require('path')

// Cek .env file
if (!fs.existsSync('.env')) {
    console.log('----------\n> .env is not found\n> EXITED\n----------')
    process.exit(0)
}

require('dotenv').config()

const express = require('express');
const app = express();
const http = require('http');
const server = http.createServer(app);
const port = process.env.PORT || 3000;
const wa = require('./server/whatsapp');
const bodyParser = require('body-parser')

const origin = process.env.ORIGIN || '*';
const io = require('socket.io')(server, {
    cors: {
        origin: origin,
        methods: ["GET", "POST"],
        credentials: true
    },
    maxHttpBufferSize: 10e6 // 10MB untuk handling large payload
});

// Increase listeners untuk multi instance
io.setMaxListeners(0);

// Body parser dengan limit yang lebih besar
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

// Middleware untuk attach io ke request
app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    req.io = io
    next()
})

// Static files
app.use(express.static('public'));

// Routes
app.use(require('./server/router'));

// Root endpoint
app.get('/', (req, res) => {
    res.sendFile(__dirname + '/public/index.html');
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        sessions: wa.getAllSessions ? wa.getAllSessions() : []
    });
});

// Start server
server.listen(port, () => {
    console.log(`🚀 Server running on port ${port}`);
    console.log(`📡 Socket.IO origin: ${origin}`);
    console.log(`📂 Auth folder: ${path.join(__dirname, 'auth')}`);
});

// ===================== AUTO RECONNECT LOGIC =====================

/**
 * Auto reconnect semua session yang ada
 * Menggunakan fungsi reconnectExistingSessions dari whatsapp.js
 */
async function startAutoReconnect() {
    try {
        console.log('🚦 Starting auto-reconnect for existing sessions...');
        
        // Gunakan fungsi dari whatsapp.js untuk auto reconnect
        if (wa.reconnectExistingSessions) {
            await wa.reconnectExistingSessions(io);
            console.log('✅ Auto-reconnect completed');
        } else {
            console.log('⚠️ reconnectExistingSessions function not available in whatsapp module');
            await legacyAutoReconnect();
        }
    } catch (error) {
        console.error('❌ Error in auto-reconnect:', error);
    }
}

// ===================== STARTUP =====================

// Tampilkan informasi server setiap 10 menit
setInterval(() => {
    console.log('\n📊 Server Information:');
    console.log(`   Port: ${port}`);
    console.log(`   Origin: ${origin}`);
    console.log(`   Auth Path: ${path.join(__dirname, 'auth')}`);
    console.log(`   Node.js: ${process.version}`);
    console.log(`   Platform: ${process.platform}`);
    console.log('═══════════════════════════════════════\n');
    
    // Start auto reconnect
    startAutoReconnect();
}, 10 * 60 * 1000); // 10 menit = 600,000 milidetik

// Tampilkan informasi pertama kali setelah 10 menit
setTimeout(() => {
    console.log('\n📊 Server Information:');
    console.log(`   Port: ${port}`);
    console.log(`   Origin: ${origin}`);
    console.log(`   Auth Path: ${path.join(__dirname, 'auth')}`);
    console.log(`   Node.js: ${process.version}`);
    console.log(`   Platform: ${process.platform}`);
    console.log('═══════════════════════════════════════\n');
    
    // Start auto reconnect
    startAutoReconnect();
}, 10 * 1000);