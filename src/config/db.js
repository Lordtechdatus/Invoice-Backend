import pg from "pg";
import env from "./env.js";


const pool = new pg.Pool(env.PG);


pool.on("error", (err) => {
console.error("Unexpected Postgres error:", err);
process.exit(1);
});


export async function query(text, params) {
return pool.query(text, params);
}


export async function getClient() {
return pool.connect();
}