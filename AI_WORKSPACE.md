# MiniCRM AI Workspace

This adds the week 4 features to the existing MiniCRM application. Sign in and open **AI workspace** in the navigation bar.

| Topic | MiniCRM feature |
| --- | --- |
| Structured outputs | Extract customer details from a note into JSON validated by Pydantic. Review, edit, and save the customer. |
| Function calling | Ask the CRM assistant questions. It calls read-only functions to search customers, get a customer, count customers, or search documents. |
| Embeddings and vector storage | Upload PDF, DOCX, TXT, MD, CSV, or JSON files, or paste text. The backend splits documents into overlapping chunks, generates embeddings, and stores the vectors in MySQL. Search ranks chunks by cosine similarity. |
| RAG | Ask a question about your documents. The backend retrieves relevant chunks and generates an answer with source citations. |

Each user can access only their own customers and documents. The backend creates the new `customers`, `documents`, and `document_chunks` tables automatically at startup.

## Setup

```bash
cd /home/vellapandi/Aipython/minicrm/backend
source venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

In another terminal:

```bash
cd /home/vellapandi/Aipython/minicrm/frontend
npm run dev
```

## AI provider

Without an API key, the application runs in a clearly labeled offline demo mode. This mode uses basic rules and keyword-based vectors. It demonstrates the workflow but does not provide true semantic search or generated answers.

To enable OpenAI, add these settings to `backend/.env` and restart the backend:

```ini
AI_PROVIDER=openai
AI_API_KEY=your_api_key
AI_CHAT_MODEL=gpt-4o-mini
AI_EMBEDDING_MODEL=text-embedding-3-small
```

To use a local Ollama server:

```bash
ollama pull llama3.1
ollama pull nomic-embed-text
ollama serve
```

```ini
AI_PROVIDER=ollama
AI_BASE_URL=http://localhost:11434/v1
AI_CHAT_MODEL=llama3.1
AI_EMBEDDING_MODEL=nomic-embed-text
```

After changing the embedding model or switching between demo and live mode, click **Reindex** on existing documents. If a compatible provider does not support JSON Schema responses, set `AI_STRUCTURED_MODE=json_object`.
