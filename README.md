# InfoBot — Conversational Document Retrieval System

InfoBot is a full-stack chatbot that lets you upload any `.txt` or `.pdf` document (or point it at a URL) and immediately start asking questions about it. It uses classical NLP techniques **TF-IDF** and **cosine similarity** to find the most relevant sentence in the document for any query, while handling everyday conversational intents (greetings, thanks, etc.) with rule-based matching.

![Project Screenshot](./images/demo.png)

---

## Features

| Feature | Description |
|---|---|
| File upload | Upload `.txt` or `.pdf` files (up to 16 MB) |
| URL ingestion | Provide a direct link to a `.txt` or `.pdf` on the web |
| Intent detection | Greetings, hospitality, thanks, and farewell handled with 100% confidence |
| Document Q&A | TF-IDF + cosine similarity retrieves the best-matching sentence |
| Confidence scoring | Every query response includes a confidence % so you know how certain the bot is |
| Reset | Clear the loaded document and start fresh with a new one |

---

## Project Structure

```
admin-api/
├── backend/           # Python Flask REST API
│   ├── app.py         # All logic: NLP pipeline, intent matching, API routes
│   └── requirements.txt
└── frontend/          # Next.js 16 / React 19 chat UI
    ├── app/
    │   ├── layout.tsx
    │   └── page.tsx
    └── components/
        └── InfoBotChat.jsx   # Main chat component
```

---

## How It Works

### High-Level Flow

```
User types a message
        │
        ▼
┌───────────────────────┐
│  Intent Classification │  ◄── Rule-based keyword matching
│  (greeting / thanks   │
│   hospitality / bye)  │
└──────────┬────────────┘
           │ No match?
           ▼
┌───────────────────────┐
│   TF-IDF Vectorizer   │  ◄── sklearn TfidfVectorizer
│  Transforms document  │      with NLTK lemmatization
│  sentences + query    │
│  into numeric vectors │
└──────────┬────────────┘
           │
           ▼
┌───────────────────────┐
│   Cosine Similarity   │  ◄── Measures angle between vectors
│  Ranks all sentences  │      (0 = no match, 1 = identical)
│  against the query    │
└──────────┬────────────┘
           │
           ▼
┌───────────────────────┐
│  Best-match sentence  │
│  returned with a      │
│  confidence score     │
└───────────────────────┘
```

### Step-by-Step

**1. Document Ingestion**

When you upload a file or provide a URL, the backend:
- Extracts raw text (using `PyPDF2` for PDFs, plain decode for `.txt`)
- Converts text to lowercase
- Tokenizes into **sentences** (`nltk.sent_tokenize`) and **words** (`nltk.word_tokenize`)
- Pre-computes a TF-IDF matrix across all sentences for fast querying

**2. Intent Classification (Rule-Based)**

Before touching the document, the bot checks for hardcoded conversational intents, for example:

```
"hello" / "hi"       → greeting   (confidence: 100%)
"how are you"        → hospitality (confidence: 100%)
"thanks" / "thank you" → thanks   (confidence: 100%)
"bye" / "goodbye"    → bye        (confidence: 100%)
```

The chatbot replies to these user intent queries accordingly without using document text 

**3. Document Retrieval (TF-IDF + Cosine Similarity)**

For any other query:

1. The user's message is appended to the list of document sentences
2. Everything is re-vectorized using TF-IDF with lemmatization (`WordNetLemmatizer`)
3. Cosine similarity is computed between the query vector and every sentence vector
4. The sentence with the highest similarity score (excluding the query itself) is returned

**Confidence thresholds:**
- `0.0` → "I don't understand you"
- `< 0.1` → Low-confidence answer with a disclaimer
- `≥ 0.1` → Direct answer

### What is TF-IDF?

**TF-IDF** (Term Frequency–Inverse Document Frequency) is a way to measure how *important* a word is to a particular sentence relative to the whole document.

```
TF  = how often a word appears in a sentence
IDF = log(total sentences / sentences containing the word)

TF-IDF = TF × IDF
```

Common words like "the" or "is" appear everywhere, so they get a low IDF score and are down-weighted. Rare, specific words get a high score — making them the signal that drives matching.

### What is Cosine Similarity?

After TF-IDF turns sentences into vectors of numbers, **cosine similarity** measures the angle between two vectors:

```
similarity = cos(θ) = (A · B) / (|A| × |B|)
```

- `1.0` means the vectors point in exactly the same direction (identical content)
- `0.0` means they share no common terms
- The sentence closest in direction to the query is the answer

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/status` | Returns `offline` or `ready` |
| `POST` | `/api/upload` | Upload a local `.txt` or `.pdf` file |
| `POST` | `/api/upload-url` | Load document from a URL |
| `POST` | `/api/chat` | Send a message, receive a response |
| `POST` | `/api/reset` | Clear the loaded document and bot state |

---

## Running the Project

### Prerequisites

- **Python 3.10+**
- **Node.js 18+** and **npm**

---

### 1. Start the Backend

```powershell
cd backend

# Activate the virtual environment
.\venv\Scripts\Activate.ps1

# Install dependencies (first time only)
pip install -r requirements.txt

# Start the Flask server
python app.py
```

The API will be available at **`http://localhost:5000`**.

---

### 2. Start the Frontend

Open a **second terminal**:

```powershell
cd frontend

# Install dependencies (first time only)
npm install

# Start the Next.js dev server
npm run dev
```

The UI will be available at **`http://localhost:3000`**.

> Both services must be running simultaneously. The frontend is hardcoded to call `http://localhost:5000/api`.

---

### 3. Using the App

1. Go to **`http://localhost:3000`** in your browser
2. Choose **Upload File** (`.txt` or `.pdf`) or **Load from URL**
3. Wait for the status badge to show **Ready**
4. Type questions in the chat input and press Enter
5. Each bot response shows a **Confidence %** and **Intent** label
6. Click **Reset** to unload the document and start over with a new one

---

## Dependencies

**Backend (`requirements.txt`)**
```
flask
flask-cors
requests
numpy
scikit-learn
nltk
PyPDF2
werkzeug
```

**Frontend** — see `frontend/package.json`