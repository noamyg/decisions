/**
 * Local development: the UI calls /api on its own origin, as hosted Lens will (D-043), and the dev server
 * forwards it to the local API (proxy.conf.mjs; LENS_API_PORT picks the port, 3000 by default).
 */
export const environment = {
  apiUrl: '/api',
  hosted: false,
};
