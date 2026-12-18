import dns from "node:dns";
import mongoose from "mongoose";
import { getEnv } from "./env.js";

export async function connectDatabase() {
  const { MONGODB_URI, MONGODB_DNS_SERVERS } = getEnv();
  const dnsServers = MONGODB_DNS_SERVERS.split(",").map((server) => server.trim()).filter(Boolean);
  if (dnsServers.length > 0) dns.setServers(dnsServers);

  await mongoose.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  console.log("Connected to MongoDB");
}
