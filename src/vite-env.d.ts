/** Set from GitHub variables when the site is built. None are secret. */
interface ImportMetaEnv {
  readonly VITE_MEDIA_URL?: string
  readonly VITE_API_URL?: string
  readonly VITE_USER_POOL_ID?: string
  readonly VITE_USER_POOL_CLIENT_ID?: string
  /** Cloudflare Turnstile's public site key, for the contact form. */
  readonly VITE_TURNSTILE_SITE_KEY?: string
}
