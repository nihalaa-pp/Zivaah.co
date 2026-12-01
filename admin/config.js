window.ZIVAAH_API_BASE =
  window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost'
    ? 'http://127.0.0.1:8000'
    : 'https://zivaah-backend.onrender.com';

window.ZIVAAH_STORE_URL =
  window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost'
    ? 'http://127.0.0.1:3000/index.html'
    : 'https://zivaah-store.vercel.app/index.html';
