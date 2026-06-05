import json, random, re, time, os
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from .models import GameMap
from google import genai
from google.genai import types
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.environ.get("GOOGLE_API_KEY")
ai_client = None
if GEMINI_API_KEY and GEMINI_API_KEY != 'YOUR_GEMINI_API_KEY_HERE':
    ai_client = genai.Client(api_key=GEMINI_API_KEY)

# ══════════════════════════════════════════════════════════════════════════╗
#  SEMANTIC KNOWLEDGE BASE — understands virtually any game description
# ══════════════════════════════════════════════════════════════════════════╝

ENV_THEMES = {
    'forest':    {'sky': '#87CEEB', 'bottom': '#2a5018', 'terrainType': 'grass',   'environment': 'forest'},
    'night':     {'sky': '#050a18', 'bottom': '#0a0f0a', 'terrainType': 'grass',   'environment': 'night'},
    'city':      {'sky': '#0a0a1a', 'bottom': '#1c1c1e', 'terrainType': 'asphalt', 'environment': 'city'},
    'cyberpunk': {'sky': '#050520', 'bottom': '#0a0a1e', 'terrainType': 'asphalt', 'environment': 'cyberpunk'},
    'desert':    {'sky': '#e07030', 'bottom': '#b89040', 'terrainType': 'sand',    'environment': 'desert'},
    'ocean':     {'sky': '#006994', 'bottom': '#012840', 'terrainType': 'sand',    'environment': 'ocean'},
    'space':     {'sky': '#000000', 'bottom': '#050510', 'terrainType': 'grid',    'environment': 'space'},
    'volcanic':  {'sky': '#3a0a00', 'bottom': '#1a0000', 'terrainType': 'lava',    'environment': 'volcanic'},
    'snow':      {'sky': '#b0d4e8', 'bottom': '#c8dce8', 'terrainType': 'snow',    'environment': 'snow'},
    'cave':      {'sky': '#050508', 'bottom': '#1a1210', 'terrainType': 'stone',   'environment': 'cave'},
    'castle':    {'sky': '#2c3e50', 'bottom': '#3a2c1e', 'terrainType': 'stone',   'environment': 'castle'},
    'swamp':     {'sky': '#1a2e18', 'bottom': '#1e3018', 'terrainType': 'dirt',    'environment': 'swamp'},
    'ruins':     {'sky': '#d4a860', 'bottom': '#9a7030', 'terrainType': 'sand',    'environment': 'ruins'},
    'sky':       {'sky': '#1e90ff', 'bottom': '#4069c0', 'terrainType': 'cloud',   'environment': 'sky'},
    'arena':     {'sky': '#1a1a2e', 'bottom': '#0f0f20', 'terrainType': 'grid',    'environment': 'arena'},
}

# keyword → environment name
ENV_KEYWORD_MAP = {
    # Forest / Nature
    'forest': 'forest', 'jungle': 'forest', 'woods': 'forest', 'woodland': 'forest',
    'meadow': 'forest', 'grove': 'forest', 'glade': 'forest', 'garden': 'forest',
    # Night / Dark
    'night': 'night', 'midnight': 'night', 'dusk': 'night', 'darkness': 'night',
    # City
    'city': 'city', 'urban': 'city', 'street': 'city', 'metropolis': 'city',
    'downtown': 'city', 'town': 'city', 'road': 'city', 'alley': 'city',
    # Cyberpunk
    'neon': 'cyberpunk', 'cyberpunk': 'cyberpunk', 'futuristic': 'cyberpunk',
    'cyber': 'cyberpunk', 'hologram': 'cyberpunk', 'android': 'cyberpunk',
    # Desert
    'desert': 'desert', 'sand': 'desert', 'dunes': 'desert', 'arid': 'desert',
    'cactus': 'desert', 'savanna': 'desert', 'wasteland': 'desert', 'badlands': 'desert',
    # Ocean
    'ocean': 'ocean', 'sea': 'ocean', 'underwater': 'ocean', 'aquatic': 'ocean',
    'marine': 'ocean', 'beach': 'ocean', 'island': 'ocean', 'coral': 'ocean',
    'pirate': 'ocean', 'mermaid': 'ocean', 'submarine': 'ocean', 'lake': 'ocean',
    # Space
    'space': 'space', 'galaxy': 'space', 'cosmos': 'space', 'stars': 'space',
    'asteroid': 'space', 'nebula': 'space', 'planet': 'space', 'universe': 'space',
    'spaceship': 'space', 'void': 'space', 'cosmic': 'space', 'orbital': 'space',
    # Volcanic
    'volcano': 'volcanic', 'lava': 'volcanic', 'magma': 'volcanic', 'fire': 'volcanic',
    'inferno': 'volcanic', 'hell': 'volcanic', 'flame': 'volcanic', 'volcanic': 'volcanic',
    'molten': 'volcanic', 'eruption': 'volcanic', 'fiery': 'volcanic',
    # Snow / Ice
    'snow': 'snow', 'ice': 'snow', 'frozen': 'snow', 'arctic': 'snow',
    'tundra': 'snow', 'winter': 'snow', 'blizzard': 'snow', 'glacier': 'snow',
    'freezing': 'snow', 'frost': 'snow',
    # Cave / Underground
    'cave': 'cave', 'dungeon': 'cave', 'underground': 'cave', 'cavern': 'cave',
    'mine': 'cave', 'tunnel': 'cave', 'crypt': 'cave', 'labyrinth': 'cave',
    # Castle / Medieval
    'castle': 'castle', 'medieval': 'castle', 'kingdom': 'castle', 'fortress': 'castle',
    'throne': 'castle', 'battlements': 'castle', 'moat': 'castle', 'tower': 'castle',
    # Swamp
    'swamp': 'swamp', 'marsh': 'swamp', 'bog': 'swamp', 'murky': 'swamp', 'fog': 'swamp',
    # Ruins
    'temple': 'ruins', 'ruins': 'ruins', 'ancient': 'ruins', 'pyramid': 'ruins',
    'ruin': 'ruins', 'crumbling': 'ruins', 'archaeological': 'ruins',
    # Sky / Air
    'sky': 'sky', 'clouds': 'sky', 'heaven': 'sky', 'floating': 'sky',
    'aerial': 'sky', 'flying': 'sky', 'airship': 'sky',
}

# enemy word → (color, label)
ENEMY_DEFS = {
    'dragon': ('#ff4400', 'dragon'), 'zombie': ('#557700', 'zombie'),
    'skeleton': ('#e0d8c0', 'skeleton'), 'vampire': ('#6600aa', 'vampire'),
    'werewolf': ('#664422', 'werewolf'), 'goblin': ('#44aa00', 'goblin'),
    'orc': ('#228844', 'orc'), 'demon': ('#cc0044', 'demon'),
    'ghost': ('#9999ff', 'ghost'), 'troll': ('#556640', 'troll'),
    'robot': ('#4488cc', 'robot'), 'alien': ('#00ff88', 'alien'),
    'cyborg': ('#0088ff', 'cyborg'), 'wolf': ('#886644', 'wolf'),
    'bear': ('#774422', 'bear'), 'shark': ('#446688', 'shark'),
    'lion': ('#cc8822', 'lion'), 'spider': ('#443322', 'spider'),
    'snake': ('#338822', 'snake'), 'dinosaur': ('#667733', 'dinosaur'),
    'knight': ('#8888aa', 'knight'), 'soldier': ('#4a5a3a', 'soldier'),
    'guard': ('#556677', 'guard'), 'ninja': ('#222233', 'ninja'),
    'pirate': ('#553322', 'pirate'), 'bandit': ('#663322', 'bandit'),
    'warrior': ('#aa4422', 'warrior'), 'assassin': ('#221133', 'assassin'),
    'witch': ('#442266', 'witch'), 'warlock': ('#330066', 'warlock'),
    'hunter': ('#886633', 'hunter'), 'monster': ('#aa2244', 'monster'),
    'creature': ('#553344', 'creature'), 'enemy': ('#ff3355', 'enemy'),
    'beast': ('#774433', 'beast'), 'titan': ('#cc6600', 'titan'),
    'golem': ('#778866', 'golem'), 'specter': ('#7788ff', 'specter'),
    'revenant': ('#886699', 'revenant'), 'cultist': ('#553366', 'cultist'),
    'guard': ('#446688', 'guard'), 'siren': ('#0088aa', 'siren'),
    'kraken': ('#004466', 'kraken'), 'yeti': ('#cce0f0', 'yeti'),
    'phoenix': ('#ff8800', 'phoenix'), 'heretic': ('#aa3300', 'heretic'),
    'shadowling': ('#222233', 'shadowling'), 'warlord': ('#882200', 'warlord'),
    'necromancer': ('#446600', 'necromancer'), 'sorcerer': ('#0044cc', 'sorcerer'),
}

COLLECTIBLE_DEFS = {
    'treasure': '#ffd700', 'gem': '#ff44ee', 'crystal': '#44ffff',
    'coin': '#ffd700', 'gold': '#ffd700', 'jewel': '#ff88ff',
    'diamond': '#aaddff', 'ruby': '#ff2244', 'emerald': '#00cc55',
    'sapphire': '#2244ff', 'pearl': '#f0f0ff', 'amethyst': '#aa44ff',
    'orb': '#44aaff', 'artifact': '#ffaa44', 'relic': '#cc8833',
    'potion': '#ff44aa', 'elixir': '#44ff88', 'key': '#ffdd88',
    'star': '#ffff44', 'energy': '#00ffff', 'soul': '#8888ff',
    'heart': '#ff4466', 'power': '#ff8800', 'mushroom': '#ff6644',
    'flower': '#ff88bb', 'fruit': '#ff5522', 'herb': '#55cc44',
    'ring': '#ffdd00', 'amulet': '#aa44ff', 'scroll': '#ddcc88',
    'loot': '#ffaa44', 'trophy': '#ffcc00', 'shard': '#88ccff',
    'rune': '#aa88ff', 'essence': '#4488ff', 'core': '#ff8844',
    'feather': '#eeccff', 'scale': '#44cc88', 'fang': '#ddcc99',
    'seed': '#aaff44', 'sigil': '#ffaa00', 'tome': '#ccaa66',
}

COLOR_MAP = {
    'red': '#ff2200', 'crimson': '#dc143c', 'scarlet': '#ff2050', 'maroon': '#800000',
    'blue': '#0066ff', 'azure': '#0088ff', 'cobalt': '#0047ab', 'navy': '#003366', 'indigo': '#4b0082',
    'green': '#00cc44', 'emerald': '#00c060', 'lime': '#80ff00', 'jade': '#00a86b', 'olive': '#808000',
    'purple': '#9900ff', 'violet': '#8b00ff', 'magenta': '#ff00cc', 'lavender': '#9966ff', 'mauve': '#884488',
    'gold': '#ffd700', 'golden': '#ffd700', 'yellow': '#ffee00', 'amber': '#ffbf00', 'saffron': '#ff9900',
    'orange': '#ff6600', 'bronze': '#cd7f32', 'copper': '#b87333',
    'pink': '#ff69b4', 'rose': '#ff007f', 'coral': '#ff6b6b', 'salmon': '#fa8072',
    'cyan': '#00f0ff', 'teal': '#008080', 'turquoise': '#00ced1', 'aqua': '#00ffff',
    'white': '#f0f0f0', 'silver': '#c0c0c0', 'grey': '#888888', 'gray': '#888888', 'platinum': '#e8e8e8',
    'black': '#121212', 'obsidian': '#1a1a2e', 'onyx': '#0e0e0e',
    'neon': '#00ff88', 'glowing': '#00ffaa', 'luminous': '#ffff44',
    'ivory': '#fffff0', 'cream': '#fffdd0',
}

QUANTITY_WORDS = {
    'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6,
    'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10, 'dozen': 12,
    'few': 3, 'couple': 2, 'several': 5, 'many': 8, 'lots': 10,
    'bunch': 6, 'horde': 12, 'army': 15, 'swarm': 12, 'pack': 7,
}

ENEMY_WORDS   = set(ENEMY_DEFS.keys())
COLLECT_WORDS_SET = set(COLLECTIBLE_DEFS.keys())
BUILDING_WORDS = {'castle', 'tower', 'temple', 'fortress', 'building', 'house',
                  'ruin', 'palace', 'arch', 'pillar', 'wall', 'spire', 'cathedral'}
TREE_WORDS     = {'tree', 'trees', 'forest', 'plant', 'bush', 'bamboo', 'palm', 'pine', 'oak'}

COMBAT_TRIGGERS  = {'fight','battle','defeat','kill','destroy','shoot','attack','slay',
                    'war','combat','survive','defend','eliminate','hunt','vanquish','conquer'}
COLLECT_TRIGGERS = {'collect','gather','find','search','hunt','explore','discover',
                    'grab','loot','retrieve','seek','uncover','recover'}
PEACEFUL_SET     = {'peaceful','calm','serene','relax','wander','stroll','meditate','explore'}

VAGUE_CHECK = {'game', 'make', 'create', 'build', 'generate', 'play'}

# ══════════════════════════════════════════════════════════════════════════╗
#  CORE PARSER
# ══════════════════════════════════════════════════════════════════════════╝

def smart_universal_nlp(prompt):
    prompt_lower = prompt.lower()
    words = set(re.findall(r'\b\w+\b', prompt_lower))

    # ── Check for truly vague prompt ──────────────────────────────────────
    meaningful = words - VAGUE_CHECK - {'a', 'an', 'the', 'in', 'with', 'of', 'and', 'or',
                                         'is', 'are', 'on', 'at', 'to', 'by', 'up', 'me', 'i',
                                         'my', 'for', 'it', 'do', 'can', 'like', 'want', 'some'}
    if len(meaningful) < 2:
        return {
            'type': 'clarification',
            'message': 'I can create almost any game you imagine! Describe your world.',
            'options': [
                'Vampires in a dark gothic castle dungeon',
                'Space battle with alien robots in the galaxy',
                'Forest treasure hunt with enchanted gems',
            ]
        }

    # ── Quantity extraction ────────────────────────────────────────────────
    nums = re.findall(r'\d+', prompt)
    spawn_count = int(nums[0]) if nums else None
    if spawn_count is None:
        for w, n in QUANTITY_WORDS.items():
            if w in words:
                spawn_count = n
                break
    spawn_count = max(3, min(spawn_count or 5, 18))

    # ── Environment detection (score each env) ────────────────────────────
    env_scores = {}
    for kw, env in ENV_KEYWORD_MAP.items():
        if kw in words:
            env_scores[env] = env_scores.get(env, 0) + 1
    env_name = max(env_scores, key=env_scores.get) if env_scores else 'arena'
    theme_cfg = ENV_THEMES.get(env_name, ENV_THEMES['arena'])

    # ── Color extraction ──────────────────────────────────────────────────
    colors = [COLOR_MAP[w] for w in COLOR_MAP if w in words]

    # ── Entity detection ──────────────────────────────────────────────────
    found_enemies      = [e for e in ENEMY_WORDS        if e in words or (e + 's') in words]
    found_collectibles = [c for c in COLLECT_WORDS_SET  if c in words or (c + 's') in words]
    has_buildings      = bool(words & BUILDING_WORDS) or env_name in ('city', 'cyberpunk', 'castle', 'ruins')
    has_trees          = bool(words & TREE_WORDS)      or env_name in ('forest', 'night', 'swamp')

    # ── Game mode ─────────────────────────────────────────────────────────
    is_combat   = bool(words & COMBAT_TRIGGERS)  or bool(found_enemies)
    is_collect  = bool(words & COLLECT_TRIGGERS) or bool(found_collectibles)
    is_peaceful = bool(words & PEACEFUL_SET) and not is_combat

    if not is_combat and not is_collect:
        is_combat = True
        is_collect = True
    if is_peaceful:
        is_combat = False

    # ── Theme ─────────────────────────────────────────────────────────────
    theme = {
        'environment': env_name,
        'sky':         theme_cfg['sky'],
        'bottom':      theme_cfg['bottom'],
        'terrainType': theme_cfg['terrainType'],
    }

    # ── Helpers ───────────────────────────────────────────────────────────
    elements = [{'type': 'player', 'position': [0, 2, 8]}]

    def rp(xr=13, zr=22, y=1.5):
        return [round(random.uniform(-xr, xr), 2), y, round(random.uniform(-zr, zr), 2)]

    enemy_color = colors[0] if colors else None
    gem_color   = colors[1] if len(colors) > 1 else (colors[0] if colors else None)

    # ── Spawn enemies ─────────────────────────────────────────────────────
    if is_combat:
        for i in range(spawn_count):
            etype  = found_enemies[i % len(found_enemies)] if found_enemies else 'enemy'
            edef   = ENEMY_DEFS.get(etype, ('#ff3355', 'enemy'))
            ecolor = enemy_color or edef[0]
            elements.append({'type': 'enemy', 'position': rp(), 'color': ecolor})

    # ── Spawn collectibles ────────────────────────────────────────────────
    if is_collect:
        n_gems = spawn_count if not is_combat else max(3, spawn_count // 2)
        for i in range(n_gems):
            ctype  = found_collectibles[i % len(found_collectibles)] if found_collectibles else 'treasure'
            ccolor = gem_color or COLLECTIBLE_DEFS.get(ctype, '#ffd700')
            elements.append({'type': 'collectible', 'position': rp(), 'color': ccolor})

    # ── Spawn buildings ───────────────────────────────────────────────────
    if has_buildings:
        nb = random.randint(4, 9)
        bcolor = '#334455' if env_name in ('city', 'cyberpunk') else '#5a4a3a'
        for i in range(nb):
            h = random.uniform(4, 14)
            elements.append({
                'type': 'building',
                'position': rp(22, 30, 0),
                'args': [round(random.uniform(2, 5), 1), round(h, 1), round(random.uniform(2, 5), 1)],
                'color': bcolor,
            })

    # ── Spawn trees / nature ──────────────────────────────────────────────
    if has_trees:
        for i in range(random.randint(6, 14)):
            elements.append({'type': 'tree', 'position': rp(22, 30, 0)})

    # ── Build description ─────────────────────────────────────────────────
    parts = []
    if is_combat:
        ename = (found_enemies[0] + 's') if found_enemies else 'enemies'
        parts.append(f"{spawn_count} {ename}")
    if is_collect:
        n = max(3, spawn_count // 2)
        cname = (found_collectibles[0] + 's') if found_collectibles else 'gems'
        parts.append(f"{n} {cname}")

    env_label   = env_name.replace('_', ' ')
    entity_desc = ' + '.join(parts) or 'your custom world'
    ai_response = f"🎮 Generated: {entity_desc} in a {env_label} setting!  WASD · SPACE · Click to shoot."

    return {'type': 'layout', 'gameTheme': theme, 'gameElements': elements, 'aiResponse': ai_response}


# ══════════════════════════════════════════════════════════════════════════╗
#  SPECIAL ARCHETYPE LAYOUTS  (where spatial arrangement matters)
# ══════════════════════════════════════════════════════════════════════════╝

def build_runner_layout(prompt_lower):
    """Subway / endless runner — handled entirely by the frontend SubwayRunner component."""
    theme = {
        'environment': 'city',
        'sky':         '#030618',
        'bottom':      '#1c1c1c',
        'terrainType': 'asphalt',
        'gameType':    'runner',   # ← tells GamePreview to use SubwayRunner
    }
    return {
        'type':         'layout',
        'gameTheme':    theme,
        'gameElements': [],        # SubwayRunner generates its own scene
        'aiResponse':   '🚂 Subway Runner — 3 lanes, trains incoming. Use A / D to dodge. Collect coins!',
    }


# ══════════════════════════════════════════════════════════════════════════╗
#  MAIN API VIEW
# ══════════════════════════════════════════════════════════════════════════╝

class GenerateGameAPIView(APIView):
    def post(self, request):
        prompt = request.data.get('prompt', '').strip()
        if not prompt:
            return Response({"error": "Prompt is required"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            pl = prompt.lower()

            # ── Route to special layouts first ────────────────────────────
            if any(k in pl for k in ['subway', 'surfer', 'endless runner', 'endless', 'runner',
                                      'subway surfer', 'train dodge', 'dodge train']):
                final_data = build_runner_layout(pl)

            # ── Gemini AI path ─────────────────────────────────────────────
            elif ai_client:
                response_schema = {
                    "type": "OBJECT",
                    "properties": {
                        "type": {"type": "STRING", "enum": ["layout", "clarification"]},
                        "message": {"type": "STRING"},
                        "options": {"type": "ARRAY", "items": {"type": "STRING"}},
                        "gameTheme": {"type": "OBJECT", "properties": {
                            "environment": {"type": "STRING"},
                            "sky":         {"type": "STRING"},
                            "bottom":      {"type": "STRING"},
                            "terrainType": {"type": "STRING"},
                        }},
                        "gameElements": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {
                            "type":     {"type": "STRING", "enum": ["tree", "building", "enemy", "player", "box", "collectible"]},
                            "position": {"type": "ARRAY", "items": {"type": "NUMBER"}},
                            "args":     {"type": "ARRAY", "items": {"type": "NUMBER"}},
                            "color":    {"type": "STRING"},
                        }}},
                        "aiResponse": {"type": "STRING"},
                    },
                    "required": ["type"],
                }
                system_instruction = (
                    "You are a professional 3D game world builder. "
                    "Given any description — however creative — return a full game layout as JSON. "
                    "Choose appropriate environment colors, spawn relevant entities. "
                    "ALWAYS include a player at [0,2,8]. "
                    "Spawn 5-15 enemies and/or collectibles spread across [-15,15] on X and [-25,5] on Z. "
                    "Use environment: one of [forest, city, cyberpunk, desert, ocean, space, volcanic, snow, cave, castle, swamp, ruins, sky, arena]. "
                    "Match sky/bottom hex colors to the environment mood. "
                    "If prompt is too vague (≤2 meaningful words), return type:'clarification'."
                )
                response = ai_client.models.generate_content(
                    model='gemini-2.0-flash',
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        response_mime_type='application/json',
                        response_schema=response_schema,
                        temperature=0.8,
                    )
                )
                final_data = json.loads(response.text)

            # ── Local universal NLP ────────────────────────────────────────
            else:
                final_data = smart_universal_nlp(prompt)

            # ── Stamp IDs + persist ────────────────────────────────────────
            if final_data.get('type') == 'layout' and final_data.get('gameElements'):
                for idx, el in enumerate(final_data['gameElements']):
                    el['id'] = int(time.time() * 1000) + idx
                GameMap.objects.create(
                    prompt=prompt,
                    game_theme=final_data.get('gameTheme', {}),
                    game_elements=final_data['gameElements'],
                )

            return Response(final_data)

        except Exception as exc:
            return Response(
                {"error": "Backend Processing Error", "message": str(exc)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
