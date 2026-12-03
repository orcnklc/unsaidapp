// Phone: the session lives in SQLite (expo-sqlite's key-value store), next to the app's own data.
import Storage from 'expo-sqlite/kv-store';
export const authStorage = Storage;
