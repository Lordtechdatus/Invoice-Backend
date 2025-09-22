import bcrypt from "bcrypt";
import { query } from "../config/db.js";
import { generateToken } from "../utils/jwt.js";


export async function signup(req, res) {
const { username, email, password } = req.body;
try {
const hashed = await bcrypt.hash(password, 10);
const result = await query(
"INSERT INTO users (username, email, password) VALUES ($1, $2, $3) RETURNING *",
[username, email, hashed]
);
const token = generateToken(result.rows[0]);
res.json({ token });
} catch (err) {
console.error(err);
if (err.code === "23505") {
return res.status(409).json({ error: "Email already in use" });
}
res.status(500).json({ error: "Registration failed" });
}
}


export async function login(req, res) {
const { email, password } = req.body;
try {
const result = await query("SELECT * FROM users WHERE email = $1", [email]);
if (result.rows.length === 0) return res.status(401).json({ error: "Invalid credentials" });


const user = result.rows[0];
const isMatch = await bcrypt.compare(password, user.password || "");
if (!isMatch) return res.status(401).json({ error: "Invalid credentials" });


const token = generateToken(user);
res.json({ token });
} catch (err) {
console.error(err);
res.status(500).json({ error: "Login failed" });
}
}


export async function logout(_req, res) {
// For stateless JWT, just respond; optionally implement a token blacklist.
res.json({ message: "Logged out successfully" });
}