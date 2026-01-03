'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Send, Upload, Link2, AlertCircle, CheckCircle, Loader, RotateCcw } from 'lucide-react';

export default function InfoBotChat() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [botStatus, setBotStatus] = useState('offline');
  const [uploadMode, setUploadMode] = useState('file');
  const [urlInput, setUrlInput] = useState('');
  const [mounted, setMounted] = useState(false);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const API_BASE = 'http://localhost:5000/api';

  useEffect(() => {
    setMounted(true);
    checkBotStatus();
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const checkBotStatus = async () => {
    try {
      const res = await fetch(`${API_BASE}/status`);
      const data = await res.json();
      setBotStatus(data.status);
    } catch (err) {
      setBotStatus('offline');
    }
  };

  const handleFileUpload = async (file) => {
    const formData = new FormData();
    formData.append('file', file);

    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      
      if (data.success) {
        setBotStatus('ready');
        setMessages([{
          type: 'system',
          content: `Document "${file.name}" uploaded successfully. InfoBot is ready!`,
          id: Date.now()
        }]);
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      setMessages([{
        type: 'error',
        content: `Upload failed: ${err.message}`,
        id: Date.now()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUrlUpload = async () => {
    if (!urlInput.trim()) return;

    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/upload-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlInput }),
      });
      const data = await res.json();
      
      if (data.success) {
        setBotStatus('ready');
        setMessages([{
          type: 'system',
          content: `Document from URL loaded successfully. InfoBot is ready!`,
          id: Date.now()
        }]);
        setUrlInput('');
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      setMessages([{
        type: 'error',
        content: `URL upload failed: ${err.message}`,
        id: Date.now()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || botStatus !== 'ready') return;

    const userMessage = {
      type: 'user',
      content: input,
      id: Date.now()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const res = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: input }),
      });
      const data = await res.json();

      const botMessage = {
        type: 'bot',
        content: data.response,
        confidence: data.confidence,
        intent: data.intent,
        id: Date.now() + 1
      };

      setMessages(prev => [...prev, botMessage]);
    } catch (err) {
      setMessages(prev => [...prev, {
        type: 'error',
        content: 'Failed to get response from InfoBot',
        id: Date.now() + 1
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleReset = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/reset`, {
        method: 'POST',
      });
      const data = await res.json();

      if (data.success) {
        setBotStatus('offline');
        setMessages([]);
        setInput('');
        setUrlInput('');
        setUploadMode('file');
      }
    } catch (err) {
      console.error('Reset failed:', err);
    } finally {
      setIsLoading(false);
    }
  };

  if (!mounted) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-blue-100 to-cyan-200">
        <Loader className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gradient-to-br from-blue-100 to-cyan-200">
      <div className="shadow-md px-6 py-4 border-b-2 border-blue-700" style={{backgroundColor: '#234eba'}}>
        <div className="flex items-center justify-between max-w-6xl mx-auto">
          <div>
            <h1 className="text-3xl font-bold text-cyan-200">InfoBot</h1>
            <p className="text-sm text-blue-200">Conversational Document Retrieval System</p>
          </div>
          <div className="flex items-center gap-2">
            <div className={`px-3 py-1 rounded-full text-sm font-medium ${
              botStatus === 'ready' ? 'bg-green-100 text-green-800' :
              botStatus === 'processing' ? 'bg-yellow-100 text-yellow-800' :
              'bg-gray-100 text-gray-800'
            }`}>
              {botStatus === 'ready' && <CheckCircle className="inline w-4 h-4 mr-1" />}
              {botStatus === 'processing' && <Loader className="inline w-4 h-4 mr-1 animate-spin" />}
              {botStatus === 'offline' && <AlertCircle className="inline w-4 h-4 mr-1" />}
              {botStatus.charAt(0).toUpperCase() + botStatus.slice(1)}
            </div>
            {botStatus === 'ready' && (
              <button
                onClick={handleReset}
                disabled={isLoading}
                className="px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800 hover:bg-red-200 transition disabled:opacity-50 disabled:cursor-not-allowed"
                title="Reset and upload new document"
              >
                <RotateCcw className="inline w-4 h-4 mr-1" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {botStatus !== 'ready' && (
        <div className="border-b shadow-sm" style={{backgroundColor: '#234eba'}}>
          <div className="max-w-6xl mx-auto px-6 py-6">
            <h2 className="text-lg font-semibold text-blue-100 mb-4">Upload Document to Begin</h2>
            
            <div className="flex gap-4 mb-4">
              <button
                onClick={() => setUploadMode('file')}
                className={`px-4 py-2 rounded-lg font-medium transition ${
                  uploadMode === 'file' 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-blue-200 text-blue-900 hover:bg-blue-300'
                }`}
              >
                <Upload className="inline w-4 h-4 mr-2" />
                Upload File
              </button>
              <button
                onClick={() => setUploadMode('url')}
                className={`px-4 py-2 rounded-lg font-medium transition ${
                  uploadMode === 'url' 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-blue-200 text-blue-900 hover:bg-blue-300'
                }`}
              >
                <Link2 className="inline w-4 h-4 mr-2" />
                Load from URL
              </button>
            </div>

            {uploadMode === 'file' ? (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.pdf"
                  onChange={(e) => e.target.files[0] && handleFileUpload(e.target.files[0])}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isLoading}
                  className="w-full px-6 py-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                >
                  {isLoading ? (
                    <><Loader className="inline w-5 h-5 mr-2 animate-spin" />Processing...</>
                  ) : (
                    <><Upload className="inline w-5 h-5 mr-2" />Choose File (TXT or PDF)</>
                  )}
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Enter document URL..."
                  className="flex-1 px-4 py-3 border-2 border-blue-300 rounded-lg focus:outline-none focus:border-blue-500 text-gray-800 placeholder-gray-600 bg-white"
                  onKeyPress={(e) => e.key === 'Enter' && handleUrlUpload()}
                />
                <button
                  onClick={handleUrlUpload}
                  disabled={isLoading || !urlInput.trim()}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                >
                  {isLoading ? <Loader className="w-5 h-5 animate-spin" /> : 'Load'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.length === 0 && botStatus === 'ready' && (
            <div className="text-center py-12">
              <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-700 mb-2">InfoBot is Ready!</h3>
              <p className="text-gray-600">Start asking questions about your document</p>
            </div>
          )}
          
          {messages.map((msg, idx) => (
            <div
              key={msg.id || idx}
              className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-2xl px-5 py-3 rounded-2xl ${
                  msg.type === 'user'
                    ? 'bg-blue-700 text-white'
                    : msg.type === 'bot'
                    ? 'shadow-md border border-blue-300 text-white'
                    : msg.type === 'system'
                    ? 'bg-blue-100 text-blue-900 border border-blue-300'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}
                style={msg.type === 'bot' ? {backgroundColor: '#1e40af'} : {}}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>
                {msg.confidence !== undefined && (
                  <div className="mt-2 pt-2 border-t border-blue-500 text-xs text-blue-200">
                    <span className="font-medium">Confidence:</span> {(msg.confidence * 100).toFixed(1)}%
                    {msg.intent && <span className="ml-3"><span className="font-medium">Intent:</span> {msg.intent}</span>}
                  </div>
                )}
              </div>
            </div>
          ))}
          
          {isLoading && botStatus === 'ready' && (
            <div className="flex justify-start">
              <div className="px-5 py-3 rounded-2xl shadow-md border border-blue-300" style={{backgroundColor: '#1e40af'}}>
                <Loader className="w-5 h-5 text-blue-200 animate-spin" />
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </div>

      {botStatus === 'ready' && (
        <div className="border-t shadow-lg px-6 py-4" style={{backgroundColor: '#234eba'}}>
          <div className="max-w-4xl mx-auto flex gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask a question about your document..."
              disabled={isLoading}
              className="flex-1 px-5 py-3 border-2 border-blue-400 rounded-full focus:outline-none focus:border-blue-300 disabled:opacity-50 text-white placeholder-blue-200 bg-blue-800"
            />
            <button
              onClick={sendMessage}
              disabled={isLoading || !input.trim()}
              className="px-6 py-3 bg-blue-600 text-white rounded-full hover:bg-blue-500 transition disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}