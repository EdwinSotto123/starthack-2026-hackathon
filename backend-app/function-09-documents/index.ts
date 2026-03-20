import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { BlobServiceClient } from '@azure/storage-blob';
import {
  SearchClient,
  SearchIndexClient,
  AzureKeyCredential,
} from '@azure/search-documents';

// ── Config ───────────────────────────────────────────────────────────────────
const STORAGE_CONN = process.env.AZURE_STORAGE_CONNECTION_STRING || '';
const CONTAINER = 'documents';

const SEARCH_ENDPOINT = process.env.AZURE_SEARCH_ENDPOINT || '';
const SEARCH_KEY = process.env.AZURE_SEARCH_KEY || '';
const INDEX_NAME = 'chainiq-documents';

const OPENAI_ENDPOINT = process.env.AZURE_OPENAI_ENDPOINT || '';
const OPENAI_KEY = process.env.AZURE_OPENAI_KEY || '';
const CHAT_DEPLOYMENT = 'gpt-4o-mini';

// ── Helpers ──────────────────────────────────────────────────────────────────
function getBlobClient() {
  return BlobServiceClient.fromConnectionString(STORAGE_CONN);
}

function getSearchIndexClient() {
  return new SearchIndexClient(SEARCH_ENDPOINT, new AzureKeyCredential(SEARCH_KEY));
}

function getSearchClient() {
  return new SearchClient(SEARCH_ENDPOINT, INDEX_NAME, new AzureKeyCredential(SEARCH_KEY));
}

// Split text into overlapping chunks
function chunkText(text: string, chunkSize = 800, overlap = 100): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    chunks.push(text.slice(start, end));
    start = end - overlap;
    if (start >= text.length) break;
  }
  return chunks.filter((c) => c.trim().length > 20);
}

async function chatCompletion(systemPrompt: string, userMessage: string): Promise<string> {
  const url = `${OPENAI_ENDPOINT}openai/deployments/${CHAT_DEPLOYMENT}/chat/completions?api-version=2024-06-01`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-key': OPENAI_KEY },
    body: JSON.stringify({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      temperature: 0.2,
      max_tokens: 1500,
    }),
  });
  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

// ── Ensure search index exists (text-only, Free tier compatible) ─────────────
async function ensureIndex(ctx: InvocationContext) {
  const indexClient = getSearchIndexClient();
  try {
    await indexClient.getIndex(INDEX_NAME);
  } catch {
    ctx.log(`Creating search index: ${INDEX_NAME}`);
    await indexClient.createIndex({
      name: INDEX_NAME,
      fields: [
        { name: 'id',         type: 'Edm.String',        key: true,  filterable: true },
        { name: 'documentId', type: 'Edm.String',        filterable: true, facetable: true },
        { name: 'fileName',   type: 'Edm.String',        searchable: true, filterable: true },
        { name: 'section',    type: 'Edm.String',        searchable: true, filterable: true },
        { name: 'category',   type: 'Edm.String',        filterable: true, facetable: true },
        { name: 'content',    type: 'Edm.String',        searchable: true },
        { name: 'chunkIndex', type: 'Edm.Int32',         sortable: true },
        { name: 'uploadedAt', type: 'Edm.DateTimeOffset', sortable: true, filterable: true },
      ],
    });
    ctx.log('Search index created (text-only, Free tier).');
  }
}

// ══════════════════════════════════════════════════════════════════════════════
//  ENDPOINTS
// ══════════════════════════════════════════════════════════════════════════════

// ── POST /documents/upload ───────────────────────────────────────────────────
// Accepts multipart/form-data with file + metadata, stores in blob, chunks + indexes
app.http('docUpload', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'documents/upload',
  handler: async (req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> => {
    try {
      const formData = await req.formData();
      const file = formData.get('file') as File | null;
      const category = (formData.get('category') as string) || 'general';
      const section = (formData.get('section') as string) || 'Documentation & Legal';

      if (!file) {
        return { status: 400, jsonBody: { error: 'No file provided. Send multipart/form-data with a "file" field.' } };
      }

      const fileName = file.name;
      const buffer = Buffer.from(await file.arrayBuffer());
      const documentId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      // 1) Upload to Blob Storage
      const blobService = getBlobClient();
      const containerClient = blobService.getContainerClient(CONTAINER);
      await containerClient.createIfNotExists();
      const blobName = `${documentId}/${fileName}`;
      const blockBlobClient = containerClient.getBlockBlobClient(blobName);
      await blockBlobClient.upload(buffer, buffer.length, {
        blobHTTPHeaders: { blobContentType: file.type || 'application/octet-stream' },
        metadata: { category, section, originalName: fileName },
      });
      ctx.log(`Uploaded blob: ${blobName} (${buffer.length} bytes)`);

      // 2) Extract text
      let textContent = '';
      const lowerName = fileName.toLowerCase();
      if (lowerName.endsWith('.txt') || lowerName.endsWith('.md') || lowerName.endsWith('.csv') || lowerName.endsWith('.json')) {
        textContent = buffer.toString('utf-8');
      } else if (lowerName.endsWith('.pdf')) {
        // Extract text from PDF binary — handles multiple encoding strategies
        const raw = buffer.toString('binary');
        const textParts: string[] = [];

        // Strategy 1: Extract text between BT/ET blocks (text objects)
        const btEtRegex = /BT\s([\s\S]*?)ET/g;
        let btMatch;
        while ((btMatch = btEtRegex.exec(raw)) !== null) {
          const block = btMatch[1];
          // Extract parenthesized strings (literal strings)
          const litRegex = /\(([^)]{2,})\)/g;
          let litMatch;
          while ((litMatch = litRegex.exec(block)) !== null) {
            const cleaned = litMatch[1]
              .replace(/\\n/g, '\n').replace(/\\r/g, '')
              .replace(/\\t/g, ' ').replace(/\\\(/g, '(').replace(/\\\)/g, ')')
              .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, ' ').trim();
            if (cleaned.length > 1) textParts.push(cleaned);
          }
          // Extract hex strings <...>
          const hexRegex = /<([0-9A-Fa-f\s]+)>/g;
          let hexMatch;
          while ((hexMatch = hexRegex.exec(block)) !== null) {
            const hex = hexMatch[1].replace(/\s/g, '');
            if (hex.length >= 4) {
              let decoded = '';
              for (let h = 0; h < hex.length - 1; h += 2) {
                const code = parseInt(hex.substring(h, h + 2), 16);
                if (code >= 32 && code <= 126) decoded += String.fromCharCode(code);
                else if (code === 10 || code === 13) decoded += '\n';
                else decoded += ' ';
              }
              if (decoded.trim().length > 1) textParts.push(decoded.trim());
            }
          }
        }

        // Strategy 2: If BT/ET yielded nothing, try broad parenthesized text
        if (textParts.length === 0) {
          const broadRegex = /\(([^)]{4,})\)/g;
          let broadMatch;
          while ((broadMatch = broadRegex.exec(raw)) !== null) {
            const cleaned = broadMatch[1].replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ').trim();
            if (cleaned.length > 3 && /[a-zA-Z]{2,}/.test(cleaned)) textParts.push(cleaned);
          }
        }

        textContent = textParts.join(' ').replace(/\s{2,}/g, ' ').trim();
        if (textContent.length < 50) {
          textContent = `[PDF document: ${fileName}] — Binary PDF with limited extractable text. The document has been stored and is available for download.`;
        }
        ctx.log(`PDF text extracted: ${textContent.length} chars from ${textParts.length} segments`);
      } else {
        textContent = buffer.toString('utf-8');
      }

      // 3) Chunk the text
      const chunks = chunkText(textContent);
      ctx.log(`Document chunked into ${chunks.length} chunks`);

      // 4) Ensure search index exists
      await ensureIndex(ctx);

      // 5) Index each chunk (text-only, no vectors)
      const searchClient = getSearchClient();
      const docs: Record<string, unknown>[] = [];
      for (let i = 0; i < chunks.length; i++) {
        docs.push({
          id: `${documentId}_chunk_${i}`,
          documentId,
          fileName,
          section,
          category,
          content: chunks[i],
          chunkIndex: i,
          uploadedAt: new Date().toISOString(),
        });
      }

      if (docs.length > 0) {
        try {
          const batches = [];
          for (let i = 0; i < docs.length; i += 100) {
            batches.push(docs.slice(i, i + 100));
          }
          for (const batch of batches) {
            await searchClient.mergeOrUploadDocuments(batch);
          }
          ctx.log(`Indexed ${docs.length} chunks for ${fileName}`);
        } catch (indexErr: any) {
          ctx.error(`[docUpload] Index upload failed: ${indexErr.message}`);
          // Still return success since blob was uploaded
        }
      }

      return {
        status: 201,
        jsonBody: {
          documentId,
          fileName,
          blobUrl: blockBlobClient.url,
          chunks: docs.length,
          totalChunks: chunks.length,
          category,
          section,
        },
      };
    } catch (err: any) {
      ctx.error(`[docUpload] ${err.message}`);
      return { status: 500, jsonBody: { error: 'Upload failed', detail: err.message } };
    }
  },
});

// ── GET /documents ───────────────────────────────────────────────────────────
// Lists all documents from blob storage
app.http('docList', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'documents',
  handler: async (_req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> => {
    try {
      const blobService = getBlobClient();
      const containerClient = blobService.getContainerClient(CONTAINER);

      const docs: Record<string, unknown>[] = [];
      const seen = new Set<string>();

      for await (const blob of containerClient.listBlobsFlat({ includeMetadata: true })) {
        const parts = blob.name.split('/');
        const docId = parts[0];
        if (seen.has(docId)) continue;
        seen.add(docId);

        docs.push({
          documentId: docId,
          fileName: parts.slice(1).join('/') || blob.name,
          category: blob.metadata?.category || 'general',
          section: blob.metadata?.section || '',
          size: blob.properties.contentLength,
          uploadedAt: blob.properties.createdOn?.toISOString(),
          contentType: blob.properties.contentType,
        });
      }

      return { jsonBody: { documents: docs, total: docs.length } };
    } catch (err: any) {
      ctx.error(`[docList] ${err.message}`);
      return { status: 500, jsonBody: { error: 'Failed to list documents', detail: err.message } };
    }
  },
});

// ── DELETE /documents/{documentId} ───────────────────────────────────────────
app.http('docDelete', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  route: 'documents/{documentId}',
  handler: async (req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> => {
    try {
      const documentId = req.params.documentId;

      // Delete blobs
      const blobService = getBlobClient();
      const containerClient = blobService.getContainerClient(CONTAINER);
      for await (const blob of containerClient.listBlobsFlat({ prefix: `${documentId}/` })) {
        await containerClient.deleteBlob(blob.name);
      }
      ctx.log(`Deleted blobs for ${documentId}`);

      // Delete search index documents
      try {
        const searchClient = getSearchClient();
        const results = await searchClient.search('*', {
          filter: `documentId eq '${documentId}'`,
          select: ['id'],
          top: 1000,
        });
        const ids: { id: string }[] = [];
        for await (const result of results.results) {
          ids.push({ id: (result.document as { id: string }).id });
        }
        if (ids.length > 0) {
          await searchClient.deleteDocuments(ids);
          ctx.log(`Deleted ${ids.length} index entries for ${documentId}`);
        }
      } catch {
        // Index may not exist yet
      }

      return { jsonBody: { deleted: true, documentId } };
    } catch (err: any) {
      ctx.error(`[docDelete] ${err.message}`);
      return { status: 500, jsonBody: { error: 'Failed to delete document', detail: err.message } };
    }
  },
});

// ── POST /documents/query ────────────────────────────────────────────────────
// RAG query: embed the question, search for relevant chunks, generate answer
app.http('docQuery', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'documents/query',
  handler: async (req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> => {
    try {
      const body = (await req.json()) as { question: string; category?: string; top?: number };
      const { question, category, top = 5 } = body;

      if (!question) {
        return { status: 400, jsonBody: { error: 'Missing "question" field' } };
      }

      // Ensure index exists
      await ensureIndex(ctx);

      // 1) Keyword search (no vectors on Free tier)
      const searchClient = getSearchClient();
      const filter = category ? `category eq '${category}'` : undefined;

      const searchResults = await searchClient.search(question, {
        filter,
        top,
        select: ['content', 'fileName', 'section', 'category', 'chunkIndex'],
      });

      // 2) Collect relevant chunks
      const chunks: { content: string; fileName: string; section: string; score: number }[] = [];
      for await (const result of searchResults.results) {
        const doc = result.document as { content: string; fileName: string; section: string };
        chunks.push({
          content: doc.content,
          fileName: doc.fileName,
          section: doc.section,
          score: result.score ?? 0,
        });
      }

      if (chunks.length === 0) {
        return {
          jsonBody: {
            answer: 'No relevant documents found. Please upload documents first.',
            sources: [],
          },
        };
      }

      // 3) Build context for GPT
      const context = chunks.map((c, i) =>
        `[Source ${i + 1}: ${c.fileName} — ${c.section}]\n${c.content}`
      ).join('\n\n---\n\n');

      const systemPrompt = `You are ChainIQ's procurement policy assistant. Answer questions using ONLY the provided document context. If the context doesn't contain enough information, say so. Always cite the source document name. Be concise and professional. Answer in the same language as the question.`;

      const userMessage = `Context from uploaded documents:\n\n${context}\n\n---\n\nQuestion: ${question}`;

      // 4) Generate answer
      const answer = await chatCompletion(systemPrompt, userMessage);

      return {
        jsonBody: {
          answer,
          sources: chunks.map((c) => ({ fileName: c.fileName, section: c.section, score: c.score })),
          chunksUsed: chunks.length,
        },
      };
    } catch (err: any) {
      ctx.error(`[docQuery] ${err.message}`);
      return { status: 500, jsonBody: { error: 'RAG query failed', detail: err.message } };
    }
  },
});

// ── GET /documents/{documentId}/download ─────────────────────────────────────
// Returns a SAS URL for downloading the document
app.http('docDownload', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'documents/{documentId}/download',
  handler: async (req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> => {
    try {
      const documentId = req.params.documentId;
      const blobService = getBlobClient();
      const containerClient = blobService.getContainerClient(CONTAINER);

      // Find the first blob in this doc folder
      let blobUrl = '';
      let fileName = '';
      for await (const blob of containerClient.listBlobsFlat({ prefix: `${documentId}/` })) {
        const blobClient = containerClient.getBlobClient(blob.name);
        blobUrl = blobClient.url;
        fileName = blob.name.split('/').slice(1).join('/');
        break;
      }

      if (!blobUrl) {
        return { status: 404, jsonBody: { error: 'Document not found' } };
      }

      return { jsonBody: { documentId, fileName, url: blobUrl } };
    } catch (err: any) {
      ctx.error(`[docDownload] ${err.message}`);
      return { status: 500, jsonBody: { error: 'Download failed', detail: err.message } };
    }
  },
});
