interface ImportMetaEnv {
  /** Game server address; set for the itch.io build (.env.itch). */
  readonly VITE_SERVER_URL?: string;
  /** Host of the public game server: rooms there are shared as VITE_PUBLIC_URL. */
  readonly VITE_PUBLIC_SERVER?: string;
  /** Page that invite links to the public server point to (the itch.io page). */
  readonly VITE_PUBLIC_URL?: string;
}
