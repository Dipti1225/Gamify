import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import mongoose from 'mongoose';
import nlp from 'compromise';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

if (process.env.MONGO_URI && process.env.MONGO_URI !== 'YOUR_MONGO_URI_HERE') {
  mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('✅ MongoDB Connected'))
    .catch(err => console.error('MongoDB Error', err));
}

const GameMapSchema = new mongoose.Schema({
  prompt: String,
  gameTheme: Object,
  gameElements: Array,
  createdAt: { type: Date, default: Date.now }
});
const GameMap = mongoose.model('GameMap', GameMapSchema);

const hasApiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'YOUR_API_KEY_HERE';
let ai = hasApiKey ? new GoogleGenAI({}) : null;


// ==========================
// INTELLIGENT ROUTING LOGIC
// ==========================
const executeLocalNLP = (prompt) => {
  const doc = nlp(prompt);
  const contentLower = prompt.toLowerCase();
  
  let theme = { sky: '#1a1a2e', bottom: '#0f0f16', terrainType: 'grid' };
  let elements = [];
  let aiResponse = "";
  
  const nouns = doc.nouns().out('array').map(n => n.toLowerCase());
  const adjs = doc.adjectives().out('array').map(a => a.toLowerCase());
  const verbs = doc.verbs().out('array').map(v => v.toLowerCase());
  const numbers = doc.numbers().out('array');
  
  let spawnCount = numbers.length > 0 ? parseInt(numbers[0]) : (doc.nouns().isPlural().found ? 5 : 1);
  spawnCount = Math.min(spawnCount, 50);

  // Structural Logic Analysis
  const isArranging = verbs.some(v => v.includes('arrang') || v.includes('sort') || v.includes('build') || v.includes('line'));
  const isDifferentSize = adjs.some(a => a.includes('different') || a.includes('various') || a.includes('random'));
  const isLarge = adjs.some(a => a.includes('large') || a.includes('big') || a.includes('giant'));
  const isSmall = adjs.some(a => a.includes('small') || a.includes('tiny'));

  // Check for vague prompts
  if (prompt.split(' ').length < 3 && !contentLower.includes('subway') && !contentLower.includes('surfer')) {
      return {
          type: 'clarification',
          message: 'That prompt is a bit broad. What kind of game are you looking for?',
          options: ['Endless Runner (Subway Surfer)', 'First Person Shooter', 'Treasure Hunter']
      };
  }

  // Terrain Ecosystem Logic
  let environment = 'grid';
  if (nouns.some(n => n.includes('forest') || n.includes('nature') || n.includes('grass'))) {
      theme = { environment: 'forest', sky: '#87CEEB', bottom: '#2d4c1e', terrainType: 'grass' };
  } else if (nouns.some(n => n.includes('city') || n.includes('urban') || n.includes('road'))) {
      theme = { environment: 'city', sky: '#1a1a2e', bottom: '#2b2b2b', terrainType: 'asphalt' };
  } else if (nouns.some(n => n.includes('sand') || n.includes('desert') || n.includes('mountain'))) {
      theme = { environment: 'mountains', sky: '#e27b40', bottom: '#823812', terrainType: 'sand' };
  } else if (contentLower.includes('subway') || contentLower.includes('surfer')) {
      theme = { environment: 'city', sky: '#4287f5', bottom: '#1f1f1f', terrainType: 'asphalt' };
      // Subway Surfer specific props
      for(let i=0; i<4; i++) {
          elements.push({ type: 'box', position: [-2 + i*2, 1.5, -5 - i*4], args: [1, 3, 6], color: '#ff5500' }); // Trains
          elements.push({ type: 'collectible', position: [-2 + i*2, 1.5, -2 - i*4], color: 'gold' }); // Coins
      }
      aiResponse = "Subway Surfer archetype detected. Generating City environment, Train obstacles, and Coin Paths.";
      elements.push({ type: 'player', position: [0, 5, 10] });
      return { type: 'layout', gameTheme: theme, gameElements: elements, aiResponse };
  } else {
      theme = { environment: 'forest', sky: '#1a1a2e', bottom: '#0f0f16', terrainType: 'grid' };
  }

  // Determine Primary Entity Base
  let entityType = 'collectible'; // default to something fun to collect rather than a boring box
  if (nouns.some(n => n.includes('tree') || n.includes('plant'))) entityType = 'tree';
  if (nouns.some(n => n.includes('enemy') || n.includes('zombie') || n.includes('monster'))) entityType = 'enemy';
  if (nouns.some(n => n.includes('house') || n.includes('castle') || n.includes('building'))) entityType = 'building';
  if (nouns.some(n => n.includes('treasure') || n.includes('coin') || n.includes('gem') || n.includes('object') || n.includes('collectible'))) entityType = 'collectible';
  if (nouns.some(n => n.includes('box'))) entityType = 'box';

  // Playability Module - ALWAYS include a player in Gamify
  elements.push({ type: 'player', position: [0, 5, 10] });

  const rScale = () => Math.random() * 3 + 0.5;
  const rPos = () => [(Math.random() * 20) - 10, 1.5, (Math.random() * 20) - 10];

  if (isArranging) {
      if (spawnCount === 1) spawnCount = 8; // default arrange amount
      let currentX = -10;
      for(let i=0; i<spawnCount; i++) {
         let sizeArgs = [1, 1, 1];
         if (isDifferentSize) sizeArgs = [rScale(), rScale(), rScale()];
         
         elements.push({ 
             type: entityType, 
             position: [currentX, 1.5, 0], // Arranged in a strict line mathematically
             args: sizeArgs,
             color: "hotpink"
         });
         currentX += (sizeArgs[0] + 1); // space out based on generated width
      }
      aiResponse = `Algorithmic Alignment sequence complete. Arranged ${spawnCount} ${entityType} entities structurally. Terrain: ${theme.terrainType}`;
  } else {
      for(let i=0; i<Math.max(1, spawnCount); i++) {
         let sizeArgs = [1, 1, 1];
         if (isDifferentSize) sizeArgs = [rScale(), rScale(), rScale()];
         else if (isLarge) sizeArgs = [3, 3, 3];
         else if (isSmall) sizeArgs = [0.3, 0.3, 0.3];
         
         elements.push({ type: entityType, position: rPos(), args: sizeArgs });
      }
      aiResponse = `NLP Layout Engine spawned ${spawnCount} ${isDifferentSize ? 'varied ' : ''}${entityType}(s). Terrain: ${theme.terrainType}`;
  }

  return { type: 'layout', gameTheme: theme, gameElements: elements, aiResponse };
};


app.post('/api/generate', async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ error: 'Prompt is required' });

    let finalData;

    if (hasApiKey) {
      const responseSchema = { 
          type: Type.OBJECT, 
          properties: { 
              type: { type: Type.STRING, enum: ['layout', 'clarification'] },
              message: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              gameTheme: { type: Type.OBJECT, properties: { environment: { type: Type.STRING }, sky: { type: Type.STRING }, bottom: { type: Type.STRING }, terrainType: { type: Type.STRING } } }, 
              gameElements: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { type: { type: Type.STRING, enum: ['tree', 'building', 'enemy', 'player', 'box', 'collectible'] }, position: { type: Type.ARRAY, items: { type: Type.NUMBER } }, args: { type: Type.ARRAY, items: { type: Type.NUMBER } }, color: { type: Type.STRING } } } }, 
              aiResponse: { type: Type.STRING } 
          }, 
          required: ['type'] 
      };
      const systemInstruction = `You are a Professional Conversational Game Director. 
If the user's prompt is vague (e.g. "make a game"), you MUST return type: "clarification", write a 'message' asking what they want, and provide 3 'options' (e.g. 'Subway Surfer Runner', 'Treasure Hunt', etc.). DO NOT return gameElements or gameTheme.
If the prompt asks for a specific archetype (e.g. "make a game like Subway Surfer"), return type: "layout", and implicitly infer the necessary environment (e.g. environment: 'city') AND props (generate huge bounding boxes for trains, multiple collectibles in a line). Spawn ALWAYS player at [0,5,10].`;
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash', contents: prompt, config: { systemInstruction, responseMimeType: 'application/json', responseSchema, temperature: 0.7 }
      });
      finalData = JSON.parse(response.text);
    } else {
      finalData = executeLocalNLP(prompt);
    }

    if (finalData.type === 'layout' && finalData.gameElements) {
        finalData.gameElements = finalData.gameElements.map((el, index) => ({ ...el, id: Date.now() + index }));
    }

    res.json(finalData);
  } catch (error) {
    res.status(500).json({ error: 'Backend Processing Error', message: error.message });
  }
});

const server = app.listen(PORT, () => {
  console.log(`Node.js Engine listening on port ${PORT}`);
  console.log(hasApiKey ? '✅ Google GenAI API Active' : '⚡ Local NLP Semantic Processor Fallback Active');
});
