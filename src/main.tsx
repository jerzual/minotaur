import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './scripts/App';
import './styles/index.css';

createRoot(document.getElementById('root') as HTMLElement).render(
	<StrictMode>
		<App />
	</StrictMode>,
);
