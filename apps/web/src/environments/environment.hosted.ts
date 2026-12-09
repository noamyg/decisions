/**
 * Hosted on AWS (M8, D-043): CloudFront serves the UI and /api on one domain, so the UI calls /api on its own origin.
 * Built with `ng build --configuration production,hosted`.
 */
export const environment = {
  apiUrl: '/api',
  /** The API is Lens's own, not one on the reader's computer. */
  hosted: true,
};
