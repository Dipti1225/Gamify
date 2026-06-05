import React, { useState, useRef, useEffect } from 'react';

const ChatPanel = ({ messages, onSendMessage, isGenerating }) => {
  const [input, setInput] = useState('');
  const bottomRef = useRef(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (input.trim() && !isGenerating) {
      onSendMessage(input.trim());
      setInput('');
    }
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  return (
    <div className="chat-panel-container glass-panel">
      <div className="chat-history">
        {messages.map((msg, idx) => (
          <div key={idx} className={`chat-msg ${msg.role}`}>
            {msg.content}
          </div>
        ))}
        {isGenerating && (
          <div className="chat-msg system" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span className="animate-pulse">AI is generating assets...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      
      <form className="prompt-bar" onSubmit={handleSubmit}>
        <input 
          type="text" 
          className="prompt-input" 
          placeholder="e.g. 'Add neon lights to the buildings' or 'Switch to VR'" 
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isGenerating}
        />
        <button type="submit" className="send-btn" disabled={isGenerating}>
          {isGenerating ? '⏳' : '🚀'}
        </button>
      </form>
    </div>
  );
};

export default ChatPanel;
