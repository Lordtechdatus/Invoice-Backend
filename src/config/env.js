import dotenv from "dotenv";
dotenv.config();


const env = {
NODE_ENV: process.env.NODE_ENV || "development",
PORT: process.env.PORT || 5000,
JWT_SECRET: process.env.JWT_SECRET || "default_secret_fallback",
CORS_ORIGINS: (process.env.CORS_ORIGINS || "http://localhost:5173"),
FRONTEND_URL: process.env.FRONTEND_URL || process.env.CORS_ORIGINS || "http://localhost:5173",
PG: {
user: process.env.PG_USER,
host: process.env.PG_HOST,
database: process.env.PG_DATABASE,
password: process.env.PG_PASSWORD,
port: Number(process.env.PG_PORT) || 5432,
// ssl: { rejectUnauthorized: false }, // uncomment if your DB requires SSL
},
GOOGLE: {
clientID: process.env.GOOGLE_CLIENT_ID,
clientSecret: process.env.GOOGLE_CLIENT_SECRET,
callbackURL: process.env.GOOGLE_CALLBACK_URL,
},
};


export default env;