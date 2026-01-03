from flask import Flask, request, jsonify
from flask_cors import CORS
import random
import string
import requests
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import nltk
from nltk.stem import WordNetLemmatizer
import os
from werkzeug.utils import secure_filename
import PyPDF2
import io

# Download NLTK data
try:
    nltk.data.find('tokenizers/punkt')
except LookupError:
    nltk.download('punkt', quiet=True)

try:
    nltk.data.find('corpora/wordnet')
except LookupError:
    nltk.download('wordnet', quiet=True)

try:
    nltk.data.find('corpora/stopwords')
except LookupError:
    nltk.download('stopwords', quiet=True)

app = Flask(__name__)
CORS(app)

# Configuration
UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'txt', 'pdf'}
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size

# Create upload folder if it doesn't exist
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Global variables to store bot state
bot_state = {
    'active': False, # Bot is active after document upload
    'raw_text': '', # Raw text of the document
    'sent_tokens': [], # Sentence tokens
    'word_tokens': [], # Word tokens
    'vectorizer': None, #TF-IDF Vectorizer
    'tfidf_matrix': None
}

# Greeting keywords
GREETING_INPUTS = ("hello", "hi", "greetings", "sup", "what's up", "hey")
GREETING_RESPONSES = ["hi", "hey", "hi there", "hello", "I am glad! You are talking to me"]

# Hospitality keywords
HOSPITALITY_INPUTS = ("how are you", "how you doing", "whats up", "how are you doing")
HOSPITALITY_RESPONSES = ("Im doing fine", "Im great!", "Im good!")

# Thanks keywords
THANK_INPUTS = ("thanks", "thank you", "that's helpful", "thanks a lot!", "thank you so much")
THANK_RESPONSES = ["You are welcome", "No problem", "My pleasure"]

# Bye keywords
BYE_INPUTS = ("bye", "goodbye", "see you", "exit", "quit")
BYE_RESPONSES = ["Goodbye!", "See you later!", "Bye! Have a great day!"]

# Processing
lemmer = WordNetLemmatizer()

def LemTokens(word_tokens):
    return [lemmer.lemmatize(token) for token in word_tokens]

remove_punct_dict = dict((ord(punct), None) for punct in string.punctuation)

def LemNormalize(text):
    return LemTokens(nltk.word_tokenize(text.lower().translate(remove_punct_dict)))


def greeting(sentence):
    """Check for greeting intent"""
    for word in sentence.split():
        if word.lower() in GREETING_INPUTS:
            return random.choice(GREETING_RESPONSES)
    return None


def hospitality(sentence):
    """Check for hospitality intent"""
    sentence_lower = sentence.lower()
    for phrase in HOSPITALITY_INPUTS:
        if phrase in sentence_lower:
            return random.choice(HOSPITALITY_RESPONSES)
    return None


def thanks(sentence):
    """Check for thanks intent"""
    for word in sentence.split():
        if word.lower() in THANK_INPUTS:
            return random.choice(THANK_RESPONSES)
    return None


def bye_check(sentence):
    """Check for bye intent"""
    for word in sentence.split():
        if word.lower() in BYE_INPUTS:
            return random.choice(BYE_RESPONSES)
    return None


def extract_text_from_pdf(file_bytes):
    """Extract text from PDF file"""
    try:
        pdf_reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
        text = ""
        for page in pdf_reader.pages:
            text += page.extract_text() + " "
        return text
    except Exception as e:
        raise Exception(f"Error extracting PDF text: {str(e)}")


def preprocess_document(raw_text):
    """Preprocess document and prepare for querying"""
    global bot_state
    
    # Convert to lowercase
    raw_text_lower = raw_text.lower()
    
    # Tokenize sentences and words
    sent_tokens = nltk.sent_tokenize(raw_text_lower)
    word_tokens = nltk.word_tokenize(raw_text_lower)
    
    # Store in bot state
    bot_state['raw_text'] = raw_text_lower
    bot_state['sent_tokens'] = sent_tokens
    bot_state['word_tokens'] = word_tokens
    bot_state['active'] = True
    
    # Pre-compute TF-IDF vectorization for efficiency
    bot_state['vectorizer'] = TfidfVectorizer(tokenizer=LemNormalize, stop_words='english')
    bot_state['tfidf_matrix'] = bot_state['vectorizer'].fit_transform(sent_tokens)
    
    return True


def generate_response(user_response):
    """Generate response using TF-IDF similarity"""
    global bot_state
    
    if not bot_state['active']:
        return "Bot is not active. Please upload a document first.", 0.0
    
    # Create a copy of sent_tokens and append user response
    sent_tokens_with_user = bot_state['sent_tokens'].copy()
    sent_tokens_with_user.append(user_response)
    
    # Vectorize
    TfidfVec = TfidfVectorizer(tokenizer=LemNormalize, stop_words='english')
    tfidf = TfidfVec.fit_transform(sent_tokens_with_user)
    
    # Calculate cosine similarity
    vals = cosine_similarity(tfidf[-1], tfidf)
    idx = vals.argsort()[0][-2]
    flat = vals.flatten()
    flat.sort()
    req_tfidf = flat[-2]
    
    # Confidence-aware fallback
    if req_tfidf == 0:
        return "I am sorry! I don't understand you", 0.0
    elif req_tfidf < 0.1:  # Low confidence threshold
        return "I'm not very confident about this, but here's what I found: " + bot_state['sent_tokens'][idx], req_tfidf
    else:
        return bot_state['sent_tokens'][idx], req_tfidf


def allowed_file(filename):
    """Check if file extension is allowed"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


# API Routes

@app.route('/api/status', methods=['GET'])
def get_status():
    """Get bot status"""
    if bot_state['active']:
        status = 'ready'
    else:
        status = 'offline'
    return jsonify({'status': status})


@app.route('/api/upload', methods=['POST'])
def upload_file():
    """Handle local file upload"""
    try:
        if 'file' not in request.files:
            return jsonify({'success': False, 'error': 'No file part'}), 400
        
        file = request.files['file']
        
        if file.filename == '':
            return jsonify({'success': False, 'error': 'No selected file'}), 400
        
        if file and allowed_file(file.filename):
            filename = secure_filename(file.filename)
            file_bytes = file.read()
            
            # Extract text based on file type
            if filename.endswith('.pdf'):
                text = extract_text_from_pdf(file_bytes)
            else:  # .txt
                text = file_bytes.decode('utf-8')
            
            # Preprocess document
            preprocess_document(text)
            
            return jsonify({
                'success': True,
                'message': 'Document uploaded and processed successfully',
                'filename': filename,
                'sentences': len(bot_state['sent_tokens']),
                'words': len(bot_state['word_tokens'])
            })
        else:
            return jsonify({'success': False, 'error': 'Invalid file type. Only TXT and PDF allowed'}), 400
            
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/upload-url', methods=['POST'])
def upload_url():
    """Handle URL-based document retrieval"""
    try:
        data = request.get_json()
        url = data.get('url')
        
        if not url:
            return jsonify({'success': False, 'error': 'No URL provided'}), 400
        
        # Download content from URL
        response = requests.get(url, timeout=30)
        
        if response.status_code != 200:
            return jsonify({'success': False, 'error': f'Failed to download: {response.status_code}'}), 400
        
        # Determine content type and extract text
        content_type = response.headers.get('content-type', '').lower()
        
        if 'pdf' in content_type:
            text = extract_text_from_pdf(response.content)
        else:
            text = response.text
        
        # Preprocess document
        preprocess_document(text)
        
        return jsonify({
            'success': True,
            'message': 'Document from URL processed successfully',
            'url': url,
            'sentences': len(bot_state['sent_tokens']),
            'words': len(bot_state['word_tokens'])
        })
        
    except requests.exceptions.RequestException as e:
        return jsonify({'success': False, 'error': f'Network error: {str(e)}'}), 500
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/chat', methods=['POST'])
def chat():
    """Handle chat messages with rule-based intent + TF-IDF similarity"""
    try:
        data = request.get_json()
        message = data.get('message', '').strip()
        
        if not message:
            return jsonify({'error': 'No message provided'}), 400
        
        if not bot_state['active']:
            return jsonify({'error': 'Bot not active. Please upload a document first'}), 400
        
        message_lower = message.lower()
        
        # Rule-based intent handling
        intent = None
        confidence = 0.0
        
        # Check for greeting
        greeting_response = greeting(message_lower)
        if greeting_response:
            return jsonify({
                'response': greeting_response,
                'intent': 'greeting',
                'confidence': 1.0
            })
        
        # Check for hospitality
        hospitality_response = hospitality(message_lower)
        if hospitality_response:
            return jsonify({
                'response': hospitality_response,
                'intent': 'hospitality',
                'confidence': 1.0
            })
        
        # Check for thanks
        thanks_response = thanks(message_lower)
        if thanks_response:
            return jsonify({
                'response': thanks_response,
                'intent': 'thanks',
                'confidence': 1.0
            })
        
        # Check for bye
        bye_response = bye_check(message_lower)
        if bye_response:
            return jsonify({
                'response': bye_response,
                'intent': 'bye',
                'confidence': 1.0
            })
        
        # Generate response using TF-IDF similarity 
        response_text, confidence = generate_response(message_lower)
        intent = 'query'
        
        return jsonify({
            'response': response_text,
            'intent': intent,
            'confidence': float(confidence)
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/reset', methods=['POST'])
def reset_bot():
    """Reset bot state"""
    global bot_state
    bot_state = {
        'active': False,
        'raw_text': '',
        'sent_tokens': [],
        'word_tokens': [],
        'vectorizer': None,
        'tfidf_matrix': None
    }
    return jsonify({'success': True, 'message': 'Chat reset successfully'})


if __name__ == '__main__':
    app.run(debug=True, port=5000)