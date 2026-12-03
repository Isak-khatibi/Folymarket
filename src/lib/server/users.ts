import "server-only";
import { getDB, newId } from "./db";

// Finds the user for a Google account, or creates them on their first login.
// Name and picture are refreshed every login, in case they changed on Google.
export async function upsertGoogleUser(google: {
  sub: string;
  email: string;
  name: string;
  picture: string | null;
}): Promise<string> {
  const db = await getDB();
  const row = await db
    .prepare(
      `INSERT INTO users (id, google_id, email, name, avatar_url)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (google_id) DO UPDATE SET
         email = excluded.email, name = excluded.name, avatar_url = excluded.avatar_url
       RETURNING id`,
    )
    .bind(newId(), google.sub, google.email, google.name, google.picture)
    .first<{ id: string }>();
  return row!.id;
}
