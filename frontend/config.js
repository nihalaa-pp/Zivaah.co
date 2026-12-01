// Point to your local Django server during development, or your Render URL in production!
window.ZIVAAH_API_BASE =
  window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost'
    ? 'http://127.0.0.1:8000'
    : 'https://zivaah-backend.onrender.com';

window.ZIVAAH_ADMIN_URL =
  window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost'
    ? 'http://127.0.0.1:3001/login.html'
    : 'https://zivaah-admin.vercel.app/login.html';

