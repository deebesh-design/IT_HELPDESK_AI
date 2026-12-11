import { Pinecone } from "@pinecone-database/pinecone";
import { env } from "./src/config/env.js";

const pc = new Pinecone({ apiKey: env.pineconeApiKey });
const details = await pc.indexes.describe(env.pineconeIndex);

console.log(JSON.stringify({
  name: details.name,
  dimension: details.dimension,
  schema: details.schema?.fields,
  status: details.status
}, null, 2));
