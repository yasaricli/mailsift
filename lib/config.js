function need(name) {
  const value = process.env[name];
  if (!value) throw new Error(`missing env ${name}`);
  return value;
}

export const MONGODB_URI = need("MONGODB_URI");
export const PORT = Number(need("PORT"));
// encrypts the mailbox app passwords and the AI key at rest
export const SECRET_KEY = need("SECRET_KEY");
