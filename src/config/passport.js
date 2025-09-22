// import { Strategy as GoogleStrategy } from "passport-google-oauth20";
// import env from "./env.js";
// import { query } from "./db.js";


// export function configureGoogleStrategy(passport) {
// passport.use(
// new GoogleStrategy(
// {
// clientID: env.GOOGLE.clientID,
// clientSecret: env.GOOGLE.clientSecret,
// callbackURL: env.GOOGLE.callbackURL,
// },
// async (_accessToken, _refreshToken, profile, done) => {
// try {
// const googleId = profile.id;
// const email = profile.emails?.[0]?.value || null;
// const name = profile.displayName || "";


// // 1) By google_id
// const byGoogle = await query("SELECT * FROM users WHERE google_id = $1", [googleId]);
// if (byGoogle.rows.length) return done(null, byGoogle.rows[0]);


// // 2) Link by email
// if (email) {
// const byEmail = await query("SELECT * FROM users WHERE email = $1", [email]);
// if (byEmail.rows.length) {
// const linked = await query(
// "UPDATE users SET google_id = $1, name = COALESCE(name, $2) WHERE id = $3 RETURNING *",
// [googleId, name, byEmail.rows[0].id]
// );
// return done(null, linked.rows[0]);
// }
// }


// // 3) Create new
// const created = await query(
// "INSERT INTO users (google_id, email, name) VALUES ($1, $2, $3) RETURNING *",
// [googleId, email, name]
// );
// return done(null, created.rows[0]);
// } catch (err) {
// return done(err, null);
// }
// }
// )
// );
// }

import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import env from "./env.js";
import { query } from "./db.js";

export function configureGoogleStrategy(passport) {
  const { clientID, clientSecret, callbackURL } = env.GOOGLE || {};

  // If env vars are missing, log a warning and skip strategy registration
  if (!clientID || !clientSecret || !callbackURL) {
    console.warn(
      "[auth] Google OAuth not configured — missing GOOGLE_CLIENT_ID/SECRET/CALLBACK_URL"
    );
    return;
  }

  passport.use(
    new GoogleStrategy(
      { clientID, clientSecret, callbackURL },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const googleId = profile.id;
          const email = profile.emails?.[0]?.value || null;
          const name = profile.displayName || "";

          const byGoogle = await query("SELECT * FROM users WHERE google_id = $1", [googleId]);
          if (byGoogle.rows.length) return done(null, byGoogle.rows[0]);

          if (email) {
            const byEmail = await query("SELECT * FROM users WHERE email = $1", [email]);
            if (byEmail.rows.length) {
              const linked = await query(
                "UPDATE users SET google_id = $1, name = COALESCE(name, $2) WHERE id = $3 RETURNING *",
                [googleId, name, byEmail.rows[0].id]
              );
              return done(null, linked.rows[0]);
            }
          }

          const created = await query(
            "INSERT INTO users (google_id, email, name) VALUES ($1, $2, $3) RETURNING *",
            [googleId, email, name]
          );
          return done(null, created.rows[0]);
        } catch (err) {
          return done(err, null);
        }
      }
    )
  );
}
