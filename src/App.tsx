import { lazy, Suspense, useReducer } from 'react';
import type { FieldSettings } from './hooks/useSpringField';
import './App.css';

const FieldCanvas = lazy(async () => {
  const module = await import('./components/FieldCanvas');

  return {
    default: module.FieldCanvas
  };
});

type SettingsAction =
  | {
      type: 'set';
      key: keyof FieldSettings;
      value: number;
    }
  | {
      type: 'reset';
    };

const defaultSettings: FieldSettings = {
  meshTension: 1.08,
  rebound: 1.04,
  drift: 0.22
};

const controls = [
  {
    key: 'meshTension' as const,
    label: 'Mesh tension',
    hint: 'How tightly the web holds shape under drag.',
    min: 0.6,
    max: 1.8,
    step: 0.01
  },
  {
    key: 'rebound' as const,
    label: 'Snap back',
    hint: 'How decisively nodes return to their resting grid.',
    min: 0.55,
    max: 1.75,
    step: 0.01
  },
  {
    key: 'drift' as const,
    label: 'Ambient drift',
    hint: 'A slow current that keeps the field breathing between touches.',
    min: 0,
    max: 0.9,
    step: 0.01
  }
];

function settingsReducer(state: FieldSettings, action: SettingsAction): FieldSettings {
  if (action.type === 'reset') {
    return defaultSettings;
  }

  return {
    ...state,
    [action.key]: action.value
  };
}

export default function App() {
  const [settings, dispatch] = useReducer(settingsReducer, defaultSettings);

  return (
    <div className="app-shell">
      <div className="ambient ambient--one" />
      <div className="ambient ambient--two" />
      <div className="ambient ambient--three" />

      <div className="app-frame">
        <header className="panel intro-panel">
          <p className="eyebrow">Resonant Field / v0.1 visual prototype</p>
          <div className="intro-panel__content">
            <div>
              <h1>Drag the lattice and let it ring!</h1>
              <p className="lede">
                Uses React, <code> react-konva </code> for the lattice. Reducer-driven controls.
                Spring simulation on
                <code> requestAnimationFrame</code>. Audio with Faust.
              </p>
            </div>

            <div className="intro-panel__notes">
              <div className="stat-card">
                <span className="stat-card__label">Surface</span>
                <strong>8 × 8 lattice</strong>
              </div>
              <div className="stat-card">
                <span className="stat-card__label">Interaction</span>
                <strong>Mouse pull + snap back</strong>
              </div>
              <div className="stat-card">
                <span className="stat-card__label">Next layer</span>
                <strong>Faust / Web Audio voices</strong>
              </div>
            </div>
          </div>
        </header>

        <main className="app-grid">
          <section className="field-panel">
            <div className="field-panel__header">
              <div>
                <p className="eyebrow">Interactive field</p>
                <h2>Touchable spring lattice</h2>
              </div>
              <p className="field-panel__hint">
                Click or drag directly on the nodes. Neighbor strands will stretch, glow, and then
                relax back into place.
              </p>
            </div>

            <div className="field-panel__canvas">
              <Suspense
                fallback={<div className="field-panel__loading">Reticulating splines...</div>}
              >
                <FieldCanvas settings={settings} />
              </Suspense>
            </div>
          </section>

          <aside className="sidebar">
            <section className="panel control-panel">
              <div className="panel__heading">
                <div>
                  <p className="eyebrow">Controls</p>
                  <h3>Shape the response</h3>
                </div>
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => dispatch({ type: 'reset' })}
                >
                  Reset
                </button>
              </div>

              <div className="control-list">
                {controls.map((control) => (
                  <label className="control" key={control.key}>
                    <div className="control__meta">
                      <span>{control.label}</span>
                      <strong>{settings[control.key].toFixed(2)}</strong>
                    </div>
                    <input
                      aria-label={control.label}
                      type="range"
                      min={control.min}
                      max={control.max}
                      step={control.step}
                      value={settings[control.key]}
                      onChange={(event) =>
                        dispatch({
                          type: 'set',
                          key: control.key,
                          value: Number(event.target.value)
                        })
                      }
                    />
                    <span className="control__hint">{control.hint}</span>
                  </label>
                ))}
              </div>
            </section>

            <section className="panel roadmap-panel">
              <p className="eyebrow">Architecture</p>
              <h3>Why this shape works for v1</h3>
              <ul className="roadmap-list">
                <li>Structured as a Vite static client build for easy Vercel deployment.</li>
                <li>
                  The spring model is isolated from the view layer, so could swap in WebGL later.
                </li>
                <li>Each node intended as resonator, for clean Faust mapping.</li>
              </ul>
            </section>
          </aside>
        </main>
      </div>
    </div>
  );
}
