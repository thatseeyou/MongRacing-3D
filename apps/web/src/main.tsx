import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './styles/base.css';
import './styles/panels.css';
import './styles/hud.css';
import './styles/guide.css';

createRoot(document.getElementById('root')!).render(<App />);
