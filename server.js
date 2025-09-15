// // File: server.js
// import express from "express";
// import pg from "pg";
// import dotenv from "dotenv";
// import bcrypt from "bcrypt";
// import jwt from "jsonwebtoken";
// import cors from "cors";
// import bodyParser from "body-parser";
// import passport from "passport";
// import { Strategy as GoogleStrategy } from "passport-google-oauth20";

// dotenv.config();

// const app = express();
// const port = process.env.PORT || 5000;

// const JWT_SECRET = process.env.JWT_SECRET || "default_secret_fallback";

// // PostgreSQL Setup
// const db = new pg.Client({
//   user: process.env.PG_USER,
//   host: process.env.PG_HOST,
//   database: process.env.PG_DATABASE,
//   password: process.env.PG_PASSWORD,
//   port: process.env.PG_PORT,
//   // If you use a managed DB that requires SSL, uncomment below:
//   // ssl: { rejectUnauthorized: false },
// });

// db.connect().catch((err) => {
//   console.error("Failed to connect to Postgres:", err);
//   process.exit(1);
// });

// app.use(
//   cors({
//     origin: process.env.CORS_ORIGINS,
//     credentials: true,
//   })
// );
// app.use(bodyParser.json());
// app.use(passport.initialize());

// // ---- JWT helpers ----
// function generateToken(user) {
//   return jwt.sign(
//     { id: user.id, email: user.email, name: user.name },
//     JWT_SECRET,
//     { expiresIn: "1d" }
//   );
// }

// function verifyToken(req, res, next) {
//   const authHeader = req.headers.authorization;
//   if (!authHeader) return res.status(401).json({ error: "Missing token" });

//   const token = authHeader.split(" ")[1];
//   try {
//     const decoded = jwt.verify(token, JWT_SECRET);
//     req.user = decoded;
//     next();
//   } catch (err) {
//     res.status(401).json({ error: "Invalid token" });
//   }
// }

// // ---- Google OAuth Strategy ----
// // Fixes:
// //  - Use profile.emails[0].value (not profile.email)
// //  - Link an existing local user by email if found, else create a new user
// passport.use(
//   new GoogleStrategy(
//     {
//       clientID: process.env.GOOGLE_CLIENT_ID,
//       clientSecret: process.env.GOOGLE_CLIENT_SECRET,
//       callbackURL: process.env.GOOGLE_CALLBACK_URL, // e.g. http://localhost:5000/auth/google/callback
//     },
//     async (_accessToken, _refreshToken, profile, done) => {
//       try {
//         const googleId = profile.id;
//         const email = profile.emails?.[0]?.value || null;
//         const name = profile.displayName || "";

//         // 1) If a user with this google_id already exists, return it
//         const byGoogle = await db.query(
//           "SELECT * FROM users WHERE google_id = $1",
//           [googleId]
//         );
//         if (byGoogle.rows.length) {
//           return done(null, byGoogle.rows[0]);
//         }

//         // 2) If a user exists with the same email, link the google_id
//         if (email) {
//           const byEmail = await db.query(
//             "SELECT * FROM users WHERE email = $1",
//             [email]
//           );
//           if (byEmail.rows.length) {
//             const linked = await db.query(
//               "UPDATE users SET google_id = $1, name = COALESCE(name, $2) WHERE id = $3 RETURNING *",
//               [googleId, name, byEmail.rows[0].id]
//             );
//             return done(null, linked.rows[0]);
//           }
//         }

//         // 3) Otherwise create a new user
//         const created = await db.query(
//           "INSERT INTO users (google_id, email, name) VALUES ($1, $2, $3) RETURNING *",
//           [googleId, email, name]
//         );
//         return done(null, created.rows[0]);
//       } catch (err) {
//         return done(err, null);
//       }
//     }
//   )
// );

// // ---- Routes ----
// app.get("/", (req, res) => res.send("Invoice App API is running"));

// // Register
// app.post("/signup", async (req, res) => {
//   const { username, email, password } = req.body;
//   try {
//     const hashed = await bcrypt.hash(password, 10);
//     const result = await db.query(
//       "INSERT INTO users (username, email, password) VALUES ($1, $2, $3) RETURNING *",
//       [username, email, hashed]
//     );
//     const token = generateToken(result.rows[0]);
//     res.json({ token });
//   } catch (err) {
//     console.error(err);
//     // You can check err.code === '23505' for unique constraint violations, etc.
//     res.status(500).json({ error: "Registration failed" });
//   }
// });

// // Login (email/password)
// app.post("/login", async (req, res) => {
//   const { email, password } = req.body;
//   try {
//     const result = await db.query("SELECT * FROM users WHERE email = $1", [
//       email,
//     ]);
//     if (result.rows.length === 0)
//       return res.status(401).json({ error: "Invalid credentials" });

//     const user = result.rows[0];
//     const isMatch = await bcrypt.compare(password, user.password);
//     if (!isMatch) return res.status(401).json({ error: "Invalid credentials" });

//     const token = generateToken(user);
//     res.json({ token });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: "Login failed" });
//   }
// });

// // Google OAuth login
// app.get(
//   "/auth/google",
//   passport.authenticate("google", { scope: ["email", "profile"] })
// );

// app.get(
//   "/auth/google/callback",
//   passport.authenticate("google", {
//     session: false,
//     failureRedirect: "/auth/google/failure",
//   }),
//   (req, res) => {
//     const token = generateToken(req.user);
//     // Redirect back to your frontend with the JWT
//     res.redirect(`http://localhost:5173/auth-success?token=${token}`);
//   }
// );

// app.get("/auth/google/failure", (_req, res) => {
//   res.status(401).send("Google authentication failed");
// });

// // Example protected route
// app.get("/api/protected", verifyToken, (req, res) => {
//   res.json({ message: "Welcome to protected route", user: req.user });
// });

// app.get("/api/ping", (_req, res) => {
//   res.json({ message: "pong from server" });
// });

// app.listen(port, () => console.log(`Server running on port ${port}`));



// File: server.js
import express from "express";
import pg from "pg";
import dotenv from "dotenv";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import cors from "cors";
import bodyParser from "body-parser";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

const JWT_SECRET = process.env.JWT_SECRET || "default_secret_fallback";
const FRONTEND_URL = process.env.CORS_ORIGINS || "http://localhost:5173";

// PostgreSQL Setup
const db = new pg.Client({
  user: process.env.PG_USER,
  host: process.env.PG_HOST,
  database: process.env.PG_DATABASE,
  password: process.env.PG_PASSWORD,
  port: process.env.PG_PORT,
  // If you use a managed DB that requires SSL, uncomment below:
  // ssl: { rejectUnauthorized: false },
});

db.connect().catch((err) => {
  console.error("Failed to connect to Postgres:", err);
  process.exit(1);
});

app.use(
  cors({
    origin: process.env.CORS_ORIGINS,
    credentials: true,
  })
);
app.use(bodyParser.json());
app.use(passport.initialize());

// ---- JWT helpers ----
function generateToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name },
    JWT_SECRET,
    { expiresIn: "1d" }
  );
}

function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: "Missing token" });

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: "Invalid token" });
  }
}

// ---- Google OAuth Strategy ----
// - Uses profile.emails[0].value
// - Links existing local user by email if found; otherwise creates a new user
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL, // e.g. http://localhost:5000/auth/google/callback
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const googleId = profile.id;
        const email = profile.emails?.[0]?.value || null;
        const name = profile.displayName || "";

        // 1) If a user with this google_id already exists, return it
        const byGoogle = await db.query("SELECT * FROM users WHERE google_id = $1", [googleId]);
        if (byGoogle.rows.length) {
          return done(null, byGoogle.rows[0]);
        }

        // 2) If a user exists with the same email, link the google_id
        if (email) {
          const byEmail = await db.query("SELECT * FROM users WHERE email = $1", [email]);
          if (byEmail.rows.length) {
            const linked = await db.query(
              "UPDATE users SET google_id = $1, name = COALESCE(name, $2) WHERE id = $3 RETURNING *",
              [googleId, name, byEmail.rows[0].id]
            );
            return done(null, linked.rows[0]);
          }
        }

        // 3) Otherwise create a new user
        const created = await db.query(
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

// ---- Routes ----
app.get("/", (req, res) => res.send("Invoice App API is running"));

// Register
app.post("/signup", async (req, res) => {
  const { username, email, password } = req.body;
  try {
    const hashed = await bcrypt.hash(password, 10);
    const result = await db.query(
      "INSERT INTO users (username, email, password) VALUES ($1, $2, $3) RETURNING *",
      [username, email, hashed]
    );
    const token = generateToken(result.rows[0]);
    res.json({ token });
  } catch (err) {
    console.error(err);
    // You can check err.code === '23505' for unique constraint violations, etc.
    res.status(500).json({ error: "Registration failed" });
  }
});

// Login (email/password)
app.post("/login", async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await db.query("SELECT * FROM users WHERE email = $1", [email]);
    if (result.rows.length === 0)
      return res.status(401).json({ error: "Invalid credentials" });

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ error: "Invalid credentials" });

    const token = generateToken(user);
    res.json({ token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Login failed" });
  }
});

// ---- Logout (JWT stateless) ----
app.post("/logout", (req, res) => {
  // If you ever move tokens to cookies, clear them here:
  // res.clearCookie("token", { httpOnly: true, secure: true, sameSite: "lax" });

  // Optionally record this token to a blacklist to immediately invalidate it:
  // const token = req.headers.authorization?.split(" ")[1];
  // await blacklistToken(token, expiresAt);

  res.json({ message: "Logged out successfully" });
});

// ---- Google OAuth (via app.use) ----
app.use(
  "/auth/google",
  passport.authenticate("google", { scope: ["email", "profile"] })
);

app.use(
  "/auth/google/callback",
  passport.authenticate("google", {
    session: false,
    failureRedirect: "/auth/google/failure",
  }),
  (req, res) => {
    const token = generateToken(req.user);
    // Redirect back to your frontend with the JWT
    res.redirect(`${FRONTEND_URL}/auth-success?token=${token}`);
  }
);

app.get("/auth/google/failure", (_req, res) => {
  res.status(401).send("Google authentication failed");
});

// Example protected route
app.get("/api/protected", verifyToken, (req, res) => {
  res.json({ message: "Welcome to protected route", user: req.user });
});

app.get("/api/ping", (_req, res) => {
  res.json({ message: "pong from server" });
});

app.listen(port, () => console.log(`Server running on port ${port}`));
