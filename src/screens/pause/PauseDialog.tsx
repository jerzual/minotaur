import { Button, Dialog } from '@minotaur/ui';
import { useGame } from '../../state';
import styles from './PauseDialog.module.css';

/** Opened by Escape or the quick menu during a run. */
export function PauseDialog() {
	const open = useGame((state) => state.dialogs.includes('pause'));
	const resume = useGame((state) => state.resume);
	const openDialog = useGame((state) => state.openDialog);
	const closeDialog = useGame((state) => state.closeDialog);
	const quitToTitle = useGame((state) => state.quitToTitle);

	return (
		<Dialog open={open} onClose={closeDialog} title="Paused">
			<div className={styles.choices}>
				<Button onClick={resume}>Resume</Button>
				<Button onClick={() => openDialog('options')}>Options</Button>
				<Button onClick={() => openDialog('credits')}>Credits</Button>
				<Button onClick={quitToTitle}>Quit to title</Button>
			</div>
		</Dialog>
	);
}
