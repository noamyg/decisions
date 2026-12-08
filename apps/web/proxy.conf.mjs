/**
 * ng serve forwards /api to the local Lens API, so the UI uses one origin locally as hosted Lens does (D-043).
 * Set LENS_API_PORT when the API runs on another port than 3000. changeOrigin keeps the Host header the API's own,
 * which its request guard requires (D-018).
 */
const port = process.env.LENS_API_PORT || '3000';

export default {
  '/api': { target: `http://localhost:${port}`, changeOrigin: true, secure: false },
};
