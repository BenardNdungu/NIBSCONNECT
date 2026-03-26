require('dotenv').config();
const app = require('./app');
const { testConnection } = require('./config/db');
const { port } = require('./config/environment');

// Test database connection
testConnection();

// Start server
const server = app.listen(port, () => {
    console.log(`🚀 Server running in ${process.env.NODE_ENV} mode on port ${port}`);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
    console.log('❌ Unhandled Rejection:', err.message);
    server.close(() => process.exit(1));
});