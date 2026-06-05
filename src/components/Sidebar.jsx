import React from 'react';

const Sidebar = ({ onExport }) => {
  return (
    <div className="sidebar-container glass-panel">
      <div className="logo-container">
        <div className="logo-icon">G</div>
        <div className="logo-text">Gamify AI</div>
      </div>
      
      <div className="nav-menu">
        <h3 style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '0.5rem', marginTop: '1rem' }}>Projects</h3>
        <div className="nav-item active">
          <span>🎮 Cyberpunk City VR</span>
        </div>
        <div className="nav-item">
          <span>🏎️ Desert Racer 3D</span>
        </div>
        <div className="nav-item">
          <span>🏰 AR Castle Defense</span>
        </div>
        
        <h3 style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '0.5rem', marginTop: '1.5rem' }}>Options</h3>
        <div className="nav-item">
          <span>⚙️ Engine Settings</span>
        </div>
        <div className="nav-item">
          <span>📚 Asset Library</span>
        </div>
        <div className="nav-item" onClick={onExport} style={{ cursor: 'pointer', background: 'rgba(0,255,100,0.1)', color: 'var(--accent-cyan)' }}>
          <span>⬇️ Compile & Download Game</span>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
