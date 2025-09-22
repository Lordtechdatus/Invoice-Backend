import jwt from "jsonwebtoken";
import env from "../config/env.js";


export function generateToken(user) {
return jwt.sign(
{ id: user.id, email: user.email, name: user.name },
env.JWT_SECRET,
{ expiresIn: "1d" }
);
}