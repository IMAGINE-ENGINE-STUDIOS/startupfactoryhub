import { useState } from "react";
import { Rocket, Shield, Moon, Circle, LayoutGrid } from "lucide-react";
import SpaceInvadersGame from "./SpaceInvadersGame";
import AsteroidDodgerGame from "./AsteroidDodgerGame";
import SpacePacmanGame from "./SpacePacmanGame";
import LunarLanderGame from "./LunarLanderGame";
import SpaceTetrisGame from "./SpaceTetrisGame";

const GAMES = [
  { id: "invaders", name: "Invaders", icon: Shield, component: SpaceInvadersGame },
  { id: "asteroids", name: "Asteroids", icon: Rocket, component: AsteroidDodgerGame },
  { id: "pacman", name: "Pac-Man", icon: Circle, component: SpacePacmanGame },
  { id: "lander", name: "Lander", icon: Moon, component: LunarLanderGame },
  { id: "tetris", name: "Tetris", icon: LayoutGrid, component: SpaceTetrisGame },
] as const;

const SpaceArcade = () => {
  const [activeGame, setActiveGame] = useState(0);
  const ActiveComponent = GAMES[activeGame].component;

  return (
    <div>
      {/* Game selector tabs */}
      <div className="flex flex-wrap gap-1 mb-3">
        {GAMES.map((game, i) => {
          const Icon = game.icon;
          return (
            <button
              aria-label={game.name}
              key={game.id}
              onClick={() => setActiveGame(i)}
              className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2 whitespace-nowrap rounded-lg text-sm transition-all ${
                i === activeGame
                  ? "bg-primary/20 text-primary border border-primary/40"
                  : "glass-morphism text-muted-foreground hover:text-primary border border-transparent hover:border-primary/20"
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{game.name}</span>
            </button>
          );
        })}
      </div>

      {/* Active game */}
      <ActiveComponent />
    </div>
  );
};

export default SpaceArcade;
