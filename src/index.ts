import Minotaur from './scripts/Minotaur';
import './styles/index.scss';

document.addEventListener('DOMContentLoaded', () => {
	new Minotaur(document.getElementById('minotaur') as HTMLCanvasElement);
});
