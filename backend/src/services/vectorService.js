
import { getPineconeNamespace } from '../config/pinecone.js';
import { ApiError } from '../utils/ApiError.js';

const UPSERT_BATCH_SIZE = 50;

export const upsertDocumentChunks = async ({
  documentId,
  title,
  fileName,
  category,
  chunks,
}) => {
  try {
    const namespace = getPineconeNamespace();

    const records = chunks.map((chunkText, index) => ({
      _id: `${String(documentId)}_chunk_${index}`,
      chunk_text: chunkText,
      title,
      documentId: String(documentId),
      fileName,
      category,
      chunkIndex: index,
    }));

    for (let i = 0; i < records.length; i += UPSERT_BATCH_SIZE) {
      await namespace.documents.upsert({
        documents: records.slice(i, i + UPSERT_BATCH_SIZE),
      });
    }

    return records.map((record) => record._id);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      503,
      `Pinecone document storage failed: ${error.message || 'Service unavailable'}`
    );
  }
};

export const querySimilarChunks = async ({ query, topK = 4, category }) => {
  try {
    const namespace = getPineconeNamespace();

    const queryPayload = {
      scoreBy: [{ type: 'embed', field: 'chunk_text', query }],
      topK,
      includeFields: [
        'chunk_text',
        'title',
        'documentId',
        'fileName',
        'category',
        'chunkIndex',
      ],
    };

    if (category) {
      queryPayload.filter = { category: { $eq: category } };
    }

    const result = await namespace.documents.search(queryPayload);

    return (result?.matches || []).map((match) => ({
      id: match._id,
      score: Number((match._score ?? 0).toFixed(4)),
      documentId: match.documentId || '',
      title: match.title || 'Untitled Document',
      fileName: match.fileName || '',
      category: match.category || 'Other',
      chunkIndex: match.chunkIndex ?? 0,
      text: match.chunk_text || '',
    }));
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      503,
      `Pinecone document search failed: ${error.message || 'Service unavailable'}`
    );
  }
};

export const deleteDocumentVectors = async (vectorIds) => {
  if (!Array.isArray(vectorIds) || vectorIds.length === 0) return;

  try {
    const namespace = getPineconeNamespace();
    await namespace.documents.delete({ ids: vectorIds });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      503,
      `Pinecone document deletion failed: ${error.message || 'Service unavailable'}`
    );
  }
};
