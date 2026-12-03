// What kind of build this is. LIVE: the sky and the account talk to the real server; the demo-only
// tools (time travel of the clock, fake payments, "Demo: onayla") are hidden.
export const LIVE = true;

export const SUPABASE_URL = 'https://zwoizzyjhizpkrdlcgjs.supabase.co';
/** the publishable key: safe to ship inside the app (every rule lives on the server) */
export const SUPABASE_KEY = 'sb_publishable_O1eAnfT8Mgy815jiHc3xOQ_aKFNyGG1';

/** the small web site: the page a recipient opens, the privacy policy, support */
export const SITE_URL = 'https://unsaidapp.expo.app';
