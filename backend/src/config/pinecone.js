
import { Pinecone } from '@pinecone-database/pinecone';
import { env } from './env.js';
import { ApiError } from '../utils/ApiError.js';

let pineconeClient = null;

export const getPineconeIndex = () => {
  if (!env.pineconeApiKey || !env.pineconeIndex) {
    throw new ApiError(
      503,
      'Pinecone vector database is not configured. Please set PINECONE_API_KEY and PINECONE_INDEX.'
    );
  }

  if (!pineconeClient) {
    pineconeClient = new Pinecone({ apiKey: env.pineconeApiKey });
  }

  return pineconeClient.index(env.pineconeIndex);
};

export const getPineconeNamespace = () => {
  return getPineconeIndex().namespace(env.pineconeNamespace);
};
