export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number; metadata?: unknown }): Promise<void>;
  delete(key: string): Promise<void>;
  list<M = unknown>(opts?: { prefix?: string; cursor?: string; limit?: number }): Promise<{
    keys: { name: string; metadata?: M }[];
    list_complete: boolean;
    cursor?: string;
  }>;
}

export interface Env {
  /** Workers KV: sottoscrizioni push, bollettini, marcatori di invio. */
  STORE: KV;
  /** Rate limiting binding di Cloudflare (facoltativo: senza, si usa un limite in memoria). */
  RL?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  /** Origini consentite per CORS, separate da virgola (es. https://utente.github.io). */
  ALLOWED_ORIGINS: string;
  /** "true" abilita la generazione automatica dei bollettini dai feed RSS. Default: false. */
  AUTO_BULLETINS?: string;
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string; // secret
  VAPID_SUBJECT: string; // es. mailto:... oppure https://...
  UPLOAD_TOKEN: string; // secret
  /** Solo test/sviluppo: JSON {idFonte: url} per leggere feed locali. Non impostare in produzione. */
  FEED_OVERRIDES?: string;
}
