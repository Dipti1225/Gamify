# 🎮 Gamify — AI Game Generator

> **A learning project to develop an AI which can generate games.**

Gamify is a prototype AI-powered platform that takes natural language prompts and generates interactive, playable games in real time. This project explores the intersection of **Artificial Intelligence**, **procedural generation**, and **interactive game design**.

---

## 🚀 What is Gamify?

Gamify is an experimental AI system that can:
- Accept text-based prompts describing a game idea
- Generate playable game experiences on the fly
- Support various game genres (endless runners, platformers, and more)
- Render 3D environments using Three.js and React Three Fiber

This is a **prototype / learning project** — the goal is to iteratively build and improve an AI capable of understanding game design concepts and generating real, functional games from simple descriptions.

---

## 🧠 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite |
| 3D Rendering | Three.js, React Three Fiber, Drei |
| Physics | Rapier (via @react-three/rapier) |
| XR / Immersive | @react-three/xr |
| Backend (WIP) | Django (Python) |

---

## 🎯 Features (Prototype)

- 🤖 **AI Prompt Interpreter** — Describe your game in plain text
- 🎲 **Game Generator** — Procedurally generates game logic and levels
- 🏃 **Subway Runner** — Built-in 3D endless runner demo
- 🎨 **Game Preview** — Live preview panel for generated games
- 📱 **Sidebar Controls** — Intuitive UI for prompt input and game management

---

## 📁 Project Structure

```
Gamify/
├── src/
│   ├── components/
│   │   ├── SubwayRunner.jsx      # 3D endless runner game
│   │   ├── GamePreview.jsx       # Live game preview component
│   │   ├── Sidebar.jsx           # Prompt input & controls
│   │   └── PlayerController.jsx  # Player input handling
│   └── ...
├── django_backend/               # Python/Django API (WIP)
│   └── core/
│       └── urls.py
├── public/
├── index.html
├── package.json
└── vite.config.js
```

---

## 🛠️ Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn
- Python 3.10+ (for backend)

### Installation

```bash
# Clone the repository
git clone https://github.com/<your-username>/Gamify.git
cd Gamify

# Install frontend dependencies
npm install

# Start the development server
npm run dev
```

The app will be available at `http://localhost:5173`.

### Backend (Django - Optional)

```bash
cd django_backend
pip install -r requirements.txt
python manage.py runserver
```

---

## 🌱 Learning Goals

This project is built as a **learning journey** to understand:
- How AI can interpret creative prompts
- Procedural content and level generation techniques
- Real-time 3D game rendering in the browser
- Full-stack integration of AI models with game engines

---

## 🗺️ Roadmap

- [x] Basic game engine prototype
- [x] 3D endless runner (Subway Runner)
- [x] Prompt-based game generation UI
- [ ] Improved AI model for game logic generation
- [ ] More game genres (RPG, puzzle, strategy)
- [ ] LLM integration for smarter prompt understanding
- [ ] Multiplayer support
- [ ] Export generated games as standalone files

---

## 🤝 Contributing

This is a learning project and contributions are welcome! Feel free to:
- Open issues for bugs or feature ideas
- Submit pull requests
- Share feedback and suggestions

---

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).

---

<p align="center">
  Built with ❤️ as a learning prototype to explore AI-driven game generation.
</p>
