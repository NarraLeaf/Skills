import { useState } from "react";
import {
  Game,
  GameProviders,
  Player,
  useLiveGame,
  type SavedGame,
} from "narraleaf-react";
import { GameDialog } from "./GameDialog";
import { GameMenu } from "./GameMenu";
import { story } from "./story";

const SAVE_KEY = "narraleaf-react-starter:save";

function isSavedGame(value: unknown): value is SavedGame {
  if (!value || typeof value !== "object") return false;
  const save = value as Partial<SavedGame>;
  return typeof save.name === "string"
    && typeof save.meta?.updated === "number"
    && typeof save.meta?.storyHash === "string"
    && typeof save.game === "object";
}

function SaveControls() {
  const liveGame = useLiveGame();
  const [message, setMessage] = useState("");

  function save() {
    try {
      const data = liveGame.serialize();
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      setMessage("Saved");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save");
    }
  }

  function load() {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) {
      setMessage("No save yet");
      return;
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isSavedGame(parsed)) throw new Error("Invalid save data");
      liveGame.deserialize(parsed, { requireMatchingStory: true });
      setMessage("Loaded");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load");
    }
  }

  return (
    <div className="nlr-controls" aria-label="Save controls">
      <button type="button" onClick={save}>Save</button>
      <button type="button" onClick={load}>Load</button>
      <span className="nlr-status" role="status" aria-live="polite">{message}</span>
    </div>
  );
}

function GameScreen() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="nlr-shell">
      <Player
        className="nlr-player"
        story={story}
        width="100%"
        height="100%"
        onReady={({ liveGame }) => liveGame.newGame()}
        onFirstSceneReady={() => setLoading(false)}
        onError={(playerError) => {
          setError(playerError.message);
          setLoading(false);
        }}
      />
      <SaveControls />
      {loading && (
        <div className="nlr-overlay" role="status" aria-live="polite">
          <div className="nlr-loader" />
          <span>Preparing the lantern room…</span>
        </div>
      )}
      {error && (
        <div className="nlr-overlay nlr-error" role="alert">
          <strong>The player could not start.</strong>
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [game] = useState(() => {
    const instance = new Game({
      width: 1280,
      height: 720,
      aspectRatio: 16 / 9,
      minWidth: 320,
      minHeight: 180,
      ratioUpdateInterval: 0,
      dialog: GameDialog,
      menu: GameMenu,
    });
    instance.preference.setPreference("cps", 35);
    return instance;
  });

  return (
    <GameProviders game={game}>
      <GameScreen />
    </GameProviders>
  );
}
